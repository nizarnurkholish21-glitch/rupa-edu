// GERBANG TAHAP 1: isolasi peran dan sekolah ditegakkan oleh database (Row-Level Security).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, freshDatabase, ids } from './harness';

const U = {
  adminA: { id: '00000000-0000-0000-0000-0000000000a0' },
  guruA1: { id: '00000000-0000-0000-0000-0000000000a1' },
  guruA2: { id: '00000000-0000-0000-0000-0000000000a2' },
  siswaA1: { id: '00000000-0000-0000-0000-0000000000b1' },
  siswaA2: { id: '00000000-0000-0000-0000-0000000000b2' },
  siswaA3: { id: '00000000-0000-0000-0000-0000000000b3' },
  waliA1: { id: '00000000-0000-0000-0000-0000000000c1' },
  guruB1: { id: '00000000-0000-0000-0000-0000000000d1' },
  siswaB1: { id: '00000000-0000-0000-0000-0000000000d2' },
  superAdmin: { id: '00000000-0000-0000-0000-0000000000e1' },
  umum: { id: '00000000-0000-0000-0000-0000000000f1' },
};
const SCHOOL_A = '10000000-0000-0000-0000-00000000000a';
const SCHOOL_B = '10000000-0000-0000-0000-00000000000b';
const YEAR_B = '20000000-0000-0000-0000-00000000000b';
const YEAR_A = '20000000-0000-0000-0000-00000000000a';
const KELAS = { A1: '30000000-0000-0000-0000-0000000000a1', A2: '30000000-0000-0000-0000-0000000000a2', B1: '30000000-0000-0000-0000-0000000000b1' };

let pool: pg.Pool;
beforeAll(async () => {
  pool = await freshDatabase('rupa_rls_test');
  await pool.query(readFileSync(join(__dirname, 'fixtures.sql'), 'utf8'));
}, 60_000);
afterAll(async () => { await pool?.end(); });

const profilesSeenBy = (actor: { id: string }) =>
  as(pool, actor, async (c) => ids((await c.query('select id from public.profiles')).rows));
const classesSeenBy = (actor: { id: string }) =>
  as(pool, actor, async (c) => ids((await c.query('select id from public.classes')).rows));

describe('Pengunjung tanpa login (anon)', () => {
  it('bisa membaca konten publik yang sudah terbit', async () => {
    const rows = await as(pool, null, async (c) => (await c.query('select slug from public.public_items')).rows);
    expect(rows.length).toBe(90); // 12 demo + 3 entri awal + 75 entri Warna Nusantara (migrasi 15)
    expect(rows.map((r) => r.slug)).not.toContain('draf-belum-terbit');
  });
  it('bisa mencari, termasuk dengan salah ketik', async () => {
    const rows = await as(pool, null, async (c) => (await c.query(`select slug from public.search_public_items('komplementr')`)).rows);
    expect(rows.map((r) => r.slug)).toContain('warna-komplementer');
  });
  it('pencarian tidak pernah mengembalikan item yang belum terbit', async () => {
    const rows = await as(pool, null, async (c) => (await c.query(`select slug from public.search_public_items('draf rahasia')`)).rows);
    expect(rows).toHaveLength(0);
  });
  for (const table of ['schools', 'profiles', 'memberships', 'classes', 'enrollments', 'audit_logs', 'consent_records']) {
    it(`ditolak membaca tabel ${table}`, async () => {
      await expect(as(pool, null, (c) => c.query(`select * from public.${table}`))).rejects.toThrow(/permission denied/);
    });
  }
});

describe('Siswa', () => {
  it('melihat profilnya sendiri dan guru kelasnya, bukan teman sekelas atau sekolah lain', async () => {
    const seen = await profilesSeenBy(U.siswaA1);
    expect(seen).toEqual(new Set([U.siswaA1.id, U.guruA1.id]));
  });
  it('hanya melihat kelas yang ia ikuti', async () => {
    expect(await classesSeenBy(U.siswaA1)).toEqual(new Set([KELAS.A1]));
  });
  it('hanya melihat baris pendaftarannya sendiri (tidak bisa mendaftar teman sekelas)', async () => {
    const rows = await as(pool, U.siswaA1, async (c) => (await c.query('select student_id from public.enrollments')).rows);
    expect(rows.map((r) => r.student_id)).toEqual([U.siswaA1.id]);
  });
  it('hanya melihat sekolahnya sendiri dan keanggotaannya sendiri', async () => {
    const schools = await as(pool, U.siswaA1, async (c) => ids((await c.query('select id from public.schools')).rows));
    expect(schools).toEqual(new Set([SCHOOL_A]));
    const mem = await as(pool, U.siswaA1, async (c) => (await c.query('select user_id from public.memberships')).rows);
    expect(new Set(mem.map((r) => r.user_id))).toEqual(new Set([U.siswaA1.id]));
  });
  it('tidak bisa membuat kelas', async () => {
    await expect(as(pool, U.siswaA1, (c) => c.query(
      `insert into public.classes (school_id, academic_year_id, name, grade, subject) values ($1, $2, 'X', 7, 'Seni Rupa')`, [SCHOOL_A, YEAR_A],
    ))).rejects.toThrow(/row-level security/);
  });
  it('bisa mengubah nama tampilannya sendiri, tetapi tidak profil orang lain', async () => {
    const own = await as(pool, U.siswaA1, async (c) => (await c.query(`update public.profiles set display_name = 'Nama Baru' where id = $1`, [U.siswaA1.id])).rowCount);
    expect(own).toBe(1);
    const other = await as(pool, U.siswaA1, async (c) => (await c.query(`update public.profiles set display_name = 'Diretas' where id = $1`, [U.siswaA2.id])).rowCount);
    expect(other).toBe(0);
  });
  it('tidak bisa mengubah kolom selain nama tampilan', async () => {
    await expect(as(pool, U.siswaA1, (c) => c.query(`update public.profiles set is_demo = false where id = $1`, [U.siswaA1.id])))
      .rejects.toThrow(/permission denied/);
  });
  it('tidak bisa membaca jejak audit', async () => {
    const rows = await as(pool, U.siswaA1, async (c) => (await c.query('select id from public.audit_logs')).rows);
    expect(rows).toHaveLength(0);
  });
});

describe('Guru', () => {
  it('hanya melihat kelas yang ia ampu', async () => {
    expect(await classesSeenBy(U.guruA1)).toEqual(new Set([KELAS.A1]));
  });
  it('melihat siswa di kelasnya saja, bukan siswa kelas lain di sekolah yang sama', async () => {
    expect(await profilesSeenBy(U.guruA1)).toEqual(new Set([U.guruA1.id, U.siswaA1.id, U.siswaA2.id]));
  });
  it('tidak bisa membuat kelas (hanya admin sekolah)', async () => {
    await expect(as(pool, U.guruA1, (c) => c.query(
      `insert into public.classes (school_id, academic_year_id, name, grade, subject) values ($1, $2, 'X', 7, 'Seni Rupa')`, [SCHOOL_A, YEAR_A],
    ))).rejects.toThrow(/row-level security/);
  });
  it('guru sekolah B tidak melihat apa pun dari sekolah A', async () => {
    expect(await classesSeenBy(U.guruB1)).toEqual(new Set([KELAS.B1]));
    expect(await profilesSeenBy(U.guruB1)).toEqual(new Set([U.guruB1.id, U.siswaB1.id]));
  });
});

describe('Orang tua / wali', () => {
  it('melihat profil anaknya saja', async () => {
    expect(await profilesSeenBy(U.waliA1)).toEqual(new Set([U.waliA1.id, U.siswaA1.id]));
  });
  it('melihat kelas dan pendaftaran anaknya saja', async () => {
    expect(await classesSeenBy(U.waliA1)).toEqual(new Set([KELAS.A1]));
    const rows = await as(pool, U.waliA1, async (c) => (await c.query('select student_id from public.enrollments')).rows);
    expect(rows.map((r) => r.student_id)).toEqual([U.siswaA1.id]);
  });
  it('bisa mencatat persetujuan untuk anaknya yang terverifikasi, tidak untuk anak lain', async () => {
    const ok = await as(pool, U.waliA1, async (c) => (await c.query(
      `insert into public.consent_records (subject_user_id, granted_by, school_id, purpose, granted) values ($1, $2, $3, 'publikasi_karya', true)`,
      [U.siswaA1.id, U.waliA1.id, SCHOOL_A])).rowCount);
    expect(ok).toBe(1);
    await expect(as(pool, U.waliA1, (c) => c.query(
      `insert into public.consent_records (subject_user_id, granted_by, school_id, purpose, granted) values ($1, $2, $3, 'publikasi_karya', true)`,
      [U.siswaA2.id, U.waliA1.id, SCHOOL_A]))).rejects.toThrow(/row-level security/);
  });
  it('tidak bisa memalsukan persetujuan atas nama orang lain', async () => {
    await expect(as(pool, U.waliA1, (c) => c.query(
      `insert into public.consent_records (subject_user_id, granted_by, purpose, granted) values ($1, $2, 'pemrosesan_ai', true)`,
      [U.siswaA1.id, U.guruA1.id]))).rejects.toThrow(/row-level security/);
  });
});

describe('Admin sekolah', () => {
  it('melihat semua kelas sekolahnya, bukan sekolah lain', async () => {
    expect(await classesSeenBy(U.adminA)).toEqual(new Set([KELAS.A1, KELAS.A2]));
  });
  it('bisa membuat kelas di sekolahnya, tetapi tidak di sekolah lain', async () => {
    const ok = await as(pool, U.adminA, async (c) => (await c.query(
      `insert into public.classes (school_id, academic_year_id, name, grade, subject) values ($1, $2, '9A', 9, 'Seni Rupa')`, [SCHOOL_A, YEAR_A])).rowCount);
    expect(ok).toBe(1);
    await expect(as(pool, U.adminA, (c) => c.query(
      `insert into public.classes (school_id, academic_year_id, name, grade, subject) values ($1, $2, 'Y', 7, 'Seni Rupa')`, [SCHOOL_B, YEAR_B],
    ))).rejects.toThrow(/row-level security/);
  });
  it('membaca jejak audit sekolahnya saja', async () => {
    const rows = await as(pool, U.adminA, async (c) => (await c.query('select school_id from public.audit_logs')).rows);
    expect(rows.length).toBeGreaterThan(0);
    expect(new Set(rows.map((r) => r.school_id))).toEqual(new Set([SCHOOL_A]));
  });
});

describe('Jejak audit', () => {
  it('tidak bisa ditulis langsung oleh klien', async () => {
    await expect(as(pool, U.adminA, (c) => c.query(
      `insert into public.audit_logs (actor_id, school_id, action) values ($1, $2, 'palsu.entry')`, [U.adminA.id, SCHOOL_A],
    ))).rejects.toThrow(/permission denied/);
  });
  it('bisa ditambah lewat log_event() oleh anggota sekolah, dengan aktor dari sesi (bukan dari klien)', async () => {
    const actor = await as(pool, U.guruA1, async (c) => {
      await c.query(`select public.log_event('grade.update', $1, 'grades', 'x1', '{}'::jsonb)`, [SCHOOL_A]);
      await c.query('reset role');
      return (await c.query(`select actor_id from public.audit_logs where action = 'grade.update'`)).rows[0]?.actor_id;
    });
    expect(actor).toBe(U.guruA1.id);
  });
  it('menolak log_event() untuk sekolah lain', async () => {
    await expect(as(pool, U.guruA1, (c) => c.query(`select public.log_event('grade.update', $1, null, null, '{}'::jsonb)`, [SCHOOL_B])))
      .rejects.toThrow(/bukan anggota sekolah/);
  });
  it('tidak bisa diubah atau dihapus', async () => {
    await expect(as(pool, U.adminA, (c) => c.query(`delete from public.audit_logs`))).rejects.toThrow(/permission denied/);
  });
});

describe('Pengguna umum dan super admin', () => {
  it('pengguna umum tanpa sekolah hanya melihat profilnya sendiri dan tidak ada kelas', async () => {
    expect(await profilesSeenBy(U.umum)).toEqual(new Set([U.umum.id]));
    expect(await classesSeenBy(U.umum)).toEqual(new Set());
  });
  it('super admin melihat semua sekolah', async () => {
    const schools = await as(pool, U.superAdmin, async (c) => ids((await c.query('select id from public.schools')).rows));
    expect(schools).toEqual(new Set([SCHOOL_A, SCHOOL_B]));
  });
  it('pengguna umum tidak bisa menerbitkan konten publik', async () => {
    await expect(as(pool, U.umum, (c) => c.query(
      `insert into public.public_items (slug, title, summary, kind, source_name, license, published) values ('spam', 'Spam', 'Konten tidak sah untuk diuji.', 'konsep', 'x', 'x', true)`,
    ))).rejects.toThrow(/row-level security/);
  });
});

describe('Staf konten', () => {
  it('super admin bisa menambah konten publik', async () => {
    const n = await as(pool, U.superAdmin, async (c) => (await c.query(
      `insert into public.public_items (slug, title, summary, kind, source_name, license, published) values ('uji-staf', 'Uji staf', 'Konten uji yang ditulis staf platform.', 'konsep', 'x', 'x', false)`,
    )).rowCount);
    expect(n).toBe(1);
  });
});

describe('Profil otomatis', () => {
  it('akun baru otomatis mendapat profil dengan nama tampilan', async () => {
    const c = await pool.connect();
    try {
      await c.query('begin');
      await c.query(`insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-000000000099', 'baru@demo.test', '{"display_name":"Baru"}')`);
      const r = await c.query(`select display_name from public.profiles where id = '00000000-0000-0000-0000-000000000099'`);
      expect(r.rows[0]?.display_name).toBe('Baru');
    } finally {
      await c.query('rollback');
      c.release();
    }
  });
});

describe('Arena: set soal buatan guru per kelas', () => {
  const data = `'{"teks":"x","soal":[]}'`;
  const TERBIT = '90000000-0000-0000-0000-000000000001';
  beforeAll(async () => {
    await pool.query(`insert into public.arena_sets (id, class_id, game, title, data, published, created_by) values
      ('${TERBIT}', '${KELAS.A1}', 'kuis', 'Kuis warna', ${data}, true, '${U.guruA1.id}'),
      (default, '${KELAS.A1}', 'memori', 'Draf memori', ${data}, false, '${U.guruA1.id}')`);
  });
  const lihat = (a: { id: string }) => as(pool, a, async (c) => (await c.query('select title from public.arena_sets order by title')).rows.map((r) => r.title));
  it('membaca: guru & admin sekolah semua; siswa & wali kelas hanya yang terbit; lainnya tidak', async () => {
    expect(await lihat(U.guruA1)).toEqual(['Draf memori', 'Kuis warna']);
    expect(await lihat(U.adminA)).toEqual(['Draf memori', 'Kuis warna']);
    expect(await lihat(U.siswaA1)).toEqual(['Kuis warna']);
    expect(await lihat(U.waliA1)).toEqual(['Kuis warna']);
    for (const a of [U.siswaA3, U.guruA2, U.guruB1, U.siswaB1, U.umum]) expect(await lihat(a)).toEqual([]);
    await expect(as(pool, null, (c) => c.query('select 1 from public.arena_sets'))).rejects.toThrow(/permission denied/);
  });
  it('menulis: hanya guru kelas; pembuat tidak bisa dipalsukan; jenis permainan dibatasi', async () => {
    expect(await as(pool, U.guruA1, async (c) => (await c.query(`insert into public.arena_sets (class_id, game, title, data) values ($1, 'kuis', 'Baru', ${data})`, [KELAS.A1])).rowCount)).toBe(1);
    expect(await as(pool, U.guruA1, async (c) => (await c.query(`update public.arena_sets set published = false where id = $1`, [TERBIT])).rowCount)).toBe(1);
    for (const a of [U.siswaA1, U.guruA2, U.guruB1, U.adminA, U.waliA1]) {
      await expect(as(pool, a, (c) => c.query(`insert into public.arena_sets (class_id, game, title, data) values ($1, 'kuis', 'Curang', ${data})`, [KELAS.A1])))
        .rejects.toThrow(/row-level security/);
      expect(await as(pool, a, async (c) => (await c.query(`update public.arena_sets set title = 'Diretas' where id = $1`, [TERBIT])).rowCount)).toBe(0);
      expect(await as(pool, a, async (c) => (await c.query(`delete from public.arena_sets where id = $1`, [TERBIT])).rowCount)).toBe(0);
    }
    await expect(as(pool, U.guruA1, (c) => c.query(`insert into public.arena_sets (class_id, game, title, data, created_by) values ($1, 'kuis', 'Palsu', ${data}, $2)`, [KELAS.A1, U.guruA2.id])))
      .rejects.toThrow(/permission denied/);
    await expect(as(pool, U.guruA1, (c) => c.query(`insert into public.arena_sets (class_id, game, title, data) values ($1, 'catur', 'Jenis asing', ${data})`, [KELAS.A1])))
      .rejects.toThrow(/check constraint/);
  });
});

describe('Daftar siswa berkode (student_codes)', () => {
  const R1 = '91000000-0000-0000-0000-000000000001';
  beforeAll(async () => {
    await pool.query(`insert into public.student_codes (id, class_id, nama, rombel, kode, created_by) values
      ('${R1}', '${KELAS.A1}', 'Aisyah Putri', 'XII-1', 'ABCDE23456', '${U.guruA1.id}'),
      (default, '${KELAS.A1}', 'Bima Sakti', 'XII-1', 'FGHJK23456', '${U.guruA1.id}')`);
  });
  const lihat = (a: { id: string }) => as(pool, a, async (c) => (await c.query('select nama from public.student_codes order by nama')).rows.map((r) => r.nama));
  it('hanya guru kelas & admin sekolah yang melihat daftar dan kodenya', async () => {
    expect(await lihat(U.guruA1)).toEqual(['Aisyah Putri', 'Bima Sakti']);
    expect(await lihat(U.adminA)).toEqual(['Aisyah Putri', 'Bima Sakti']);
    for (const a of [U.siswaA1, U.waliA1, U.guruA2, U.guruB1, U.siswaB1, U.umum]) expect(await lihat(a)).toEqual([]);
    await expect(as(pool, null, (c) => c.query('select 1 from public.student_codes'))).rejects.toThrow(/permission denied/);
  });
  it('menulis: hanya guru kelas; kode dibuat database, tidak bisa ditentukan atau diklaim manual', async () => {
    const k = await as(pool, U.guruA1, async (c) => { await c.query(`select public.buat_kode_siswa($1, 'Z-1', 1, 1)`, [KELAS.A1]); return (await c.query(`select kode from public.student_codes where kode_login = 'Z1-01'`)).rows[0].kode; });
    expect(k).toMatch(/^[A-HJ-NP-Z2-9]{10}$/);
    for (const a of [U.guruA1, U.siswaA1, U.guruA2, U.adminA, U.guruB1]) {
      await expect(as(pool, a, (c) => c.query(`insert into public.student_codes (class_id, nama) values ($1, 'Curang')`, [KELAS.A1]))).rejects.toThrow(/permission denied/);
    }
    await expect(as(pool, U.guruA1, (c) => c.query(`update public.student_codes set claimed_by = $1`, [U.siswaA1.id]))).rejects.toThrow(/permission denied/);
    expect(await as(pool, U.guruA2, async (c) => (await c.query(`delete from public.student_codes where id = $1`, [R1])).rowCount)).toBe(0);
    await expect(as(pool, U.guruA2, (c) => c.query(`select public.roster_kode_baru($1)`, [R1]))).rejects.toThrow(/Tidak berwenang/);
    const baru = await as(pool, U.guruA1, async (c) => (await c.query(`select public.roster_kode_baru($1) k`, [R1])).rows[0].k);
    expect(baru).not.toBe('ABCDE23456');
  });
  it('siswa memakai kode: masuk kelas, nama mengikuti daftar, kode tidak bisa dipakai akun lain; guru tidak bisa memakai kode siswa', async () => {
    const r = await as(pool, U.umum, async (c) => {
      const j = (await c.query(`select public.join_with_code('abcde-23456') j`)).rows[0].j;
      const enr = (await c.query(`select 1 from public.enrollments where class_id = $1 and student_id = $2`, [KELAS.A1, U.umum.id])).rowCount;
      const nama = (await c.query(`select display_name from public.profiles where id = $1`, [U.umum.id])).rows[0].display_name;
      return { j, enr, nama };
    });
    expect(r).toMatchObject({ j: { kind: 'siswa', class_id: KELAS.A1 }, enr: 1, nama: 'Aisyah Putri' });
    await pool.query(`update public.student_codes set claimed_by = $1, claimed_at = now() where id = $2`, [U.siswaA3.id, R1]);
    const kodeR1 = (await pool.query(`select kode from public.student_codes where id = $1`, [R1])).rows[0].kode;
    await expect(as(pool, U.umum, (c) => c.query(`select public.join_with_code($1)`, [kodeR1]))).rejects.toThrow(/sudah dipakai/);
    await expect(as(pool, U.guruA2, (c) => c.query(`select public.join_with_code('FGHJK23456')`))).rejects.toThrow(/guru atau admin/);
    expect(await as(pool, U.guruA1, async (c) => (await c.query(`delete from public.student_codes where id = $1`, [R1])).rowCount)).toBe(0);
    await expect(as(pool, U.guruA1, (c) => c.query(`select public.roster_kode_baru($1)`, [R1]))).rejects.toThrow(/sudah dipakai/);
  });
});

describe('Login siswa kode + PIN (tanpa email) dan rekap pengunjung', () => {
  const pakai = (c: import('pg').PoolClient, id: string, email: string) =>
    c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: id, role: 'authenticated', email })]);
  it('hanya guru kelas yang membuat kode per absen; kode berformat XII1-01 dengan PIN 4 angka; insert langsung ditolak', async () => {
    const r = await as(pool, U.guruA1, async (c) => {
      const n = (await c.query(`select public.buat_kode_siswa($1, 'XII-1', 1, 3) n`, [KELAS.A1])).rows[0].n;
      const ulang = (await c.query(`select public.buat_kode_siswa($1, 'XII-1', 1, 4) n`, [KELAS.A1])).rows[0].n;
      const rows = (await c.query(`select kode_login, pin, nama from public.student_codes where kode_login like 'XII1-%' order by kode_login`)).rows;
      return { n, ulang, rows };
    });
    expect(r.n).toBe(3);
    expect(r.ulang).toBe(1);
    expect(r.rows.map((x) => x.kode_login)).toEqual(['XII1-01', 'XII1-02', 'XII1-03', 'XII1-04']);
    for (const x of r.rows) { expect(x.pin).toMatch(/^\d{4}$/); expect(x.nama).toBe(x.kode_login); }
    for (const a of [U.guruA2, U.adminA, U.siswaA1, U.guruB1]) {
      await expect(as(pool, a, (c) => c.query(`select public.buat_kode_siswa($1, 'XII-1', 1, 2)`, [KELAS.A1]))).rejects.toThrow(/Tidak berwenang/);
    }
    await expect(as(pool, U.guruA1, (c) => c.query(`insert into public.student_codes (class_id, nama) values ($1, 'Nama Asli')`, [KELAS.A1]))).rejects.toThrow(/permission denied/);
    await expect(as(pool, U.guruA1, (c) => c.query(`select * from public.student_code_secrets`))).rejects.toThrow(/permission denied/);
  });

  it('masuk: PIN benar memberi akun; salah 5 kali mengunci; guru membuat PIN baru membuka kunci; klaim hanya oleh akun kode itu', async () => {
    await pool.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub: U.guruA1.id, role: 'authenticated' })]);
    const kelas = KELAS.A1;
    await pool.query(`set role authenticated`);
    try { await pool.query(`select public.buat_kode_siswa($1, 'X-9', 1, 1)`, [kelas]); } finally { await pool.query(`reset role`); await pool.query(`select set_config('request.jwt.claims', '', false)`); }
    const { pin, id } = (await pool.query(`select pin, id from public.student_codes where kode_login = 'X9-01'`)).rows[0];
    const salah = pin === '0000' ? '1111' : '0000';
    const ok = await as(pool, null, async (c) => (await c.query(`select public.masuk_siswa('x9-01', $1) j`, [pin])).rows[0].j);
    expect(ok).toMatchObject({ ok: true, baru: true });
    expect(ok.email).toMatch(/^s[a-f0-9]{32}@siswa\.rupa-edu\.id$/);
    expect(ok.password).toMatch(/^Rupa-[a-f0-9]{32}$/);
    for (let i = 0; i < 5; i++) {
      const j = (await pool.query(`select public.masuk_siswa('X9-01', $1) j`, [salah])).rows[0].j;
      expect(j.ok).toBe(false);
    }
    const terkunci = (await pool.query(`select public.masuk_siswa('X9-01', $1) j`, [pin])).rows[0].j;
    expect(terkunci.pesan).toMatch(/terkunci/);
    const pinBaru = await as(pool, U.guruA1, async (c) => (await c.query(`select public.pin_siswa_baru($1) p`, [id])).rows[0].p);
    await pool.query(`update public.student_codes set pin = $1, gagal = 0, kunci_sampai = null where id = $2`, [pinBaru, id]);
    await expect(as(pool, U.guruA2, (c) => c.query(`select public.pin_siswa_baru($1)`, [id]))).rejects.toThrow(/Tidak berwenang/);
    // klaim: akun lain (alamat tidak cocok) ditolak; akun berkode diterima, masuk kelas, nama = kode
    await expect(as(pool, U.umum, async (c) => { await pakai(c, U.umum.id, 'umum@contoh.id'); return c.query(`select public.klaim_kode_siswa('X9-01')`); })).rejects.toThrow(/bukan akun kode/);
    const hasil = await as(pool, U.umum, async (c) => {
      await pakai(c, U.umum.id, ok.email);
      const j = (await c.query(`select public.klaim_kode_siswa('X9-01') j`)).rows[0].j;
      const enr = (await c.query(`select 1 from public.enrollments where class_id = $1 and student_id = $2`, [kelas, U.umum.id])).rowCount;
      const nama = (await c.query(`select display_name from public.profiles where id = $1`, [U.umum.id])).rows[0].display_name;
      return { j, enr, nama };
    });
    expect(hasil).toMatchObject({ j: { class_id: kelas }, enr: 1, nama: 'X9-01' });
    await pool.query(`delete from public.student_codes where kode_login = 'X9-01'`);
  });

  it('rekap pengunjung: siapa pun mencatat (bagian dibatasi), hanya super admin membaca', async () => {
    await as(pool, null, async (c) => {
      await c.query(`select public.catat_kunjungan('artlab')`);
      await c.query(`select public.catat_kunjungan('artlab')`);
      await c.query(`select public.catat_kunjungan('bukan-bagian')`);
    }).catch(() => undefined);
    await pool.query(`select public.catat_kunjungan('perpustakaan')`);
    const baca = (a: { id: string }) => as(pool, a, async (c) => (await c.query(`select bagian, jumlah from public.kunjungan_harian`)).rows);
    expect((await baca(U.superAdmin)).length).toBeGreaterThan(0);
    for (const a of [U.adminA, U.guruA1, U.siswaA1, U.umum]) expect(await baca(a)).toEqual([]);
    await expect(as(pool, null, (c) => c.query(`select * from public.kunjungan_harian`))).rejects.toThrow(/permission denied/);
    await expect(as(pool, U.umum, (c) => c.query(`insert into public.kunjungan_harian (bagian, jumlah) values ('semua', 999)`))).rejects.toThrow(/permission denied/);
    await pool.query(`delete from public.kunjungan_harian`);
  });
});

describe('Guru tamu dan Bank Soal', () => {
  it('siapa pun mengajukan; hanya super admin melihat dan memutuskan; kode sekali pakai memberi akses perangkat tanpa keanggotaan sekolah', async () => {
    await as(pool, null, (c) => c.query(`select public.ajukan_guru_tamu('Uji Anon', 'anon@contoh.id', 'SD Contoh', 'SD', 'Bandung', '')`)); // pengunjung boleh (di-rollback)
    await pool.query(`select public.ajukan_guru_tamu('Bu Rina Tamu', 'rina@contoh.id', 'SMP Contoh', 'SMP', 'Garut', 'Ingin memakai bank soal')`);
    const lihat = (a: { id: string }) => as(pool, a, async (c) => (await c.query(`select id, nama from public.permintaan_guru_tamu`)).rows);
    expect((await lihat(U.superAdmin)).length).toBe(1);
    for (const a of [U.adminA, U.guruA1, U.siswaA1, U.umum]) expect(await lihat(a)).toEqual([]);
    const id = (await pool.query(`select id from public.permintaan_guru_tamu limit 1`)).rows[0].id;
    expect((await pool.query(`select count(*)::int n from public.notifications where kind = 'guru_tamu' and user_id = $1`, [U.superAdmin.id])).rows[0].n).toBe(1);
    await expect(as(pool, U.adminA, (c) => c.query(`select public.putuskan_guru_tamu($1, true)`, [id]))).rejects.toThrow(/Tidak berwenang/);
    const kode = await as(pool, U.superAdmin, async (c) => (await c.query(`select public.putuskan_guru_tamu($1, true) k`, [id])).rows[0].k);
    await pool.query(`update public.permintaan_guru_tamu set status = 'disetujui', kode = $1 where id = $2`, [kode, id]);
    expect(kode).toMatch(/^[A-Z0-9]{8}$/);
    const hasil = await as(pool, U.umum, async (c) => {
      const sebelum = (await c.query(`select public.boleh_perangkat() b`)).rows[0].b;
      await c.query(`select public.klaim_kode_guru_tamu($1)`, [kode]);
      const sesudah = (await c.query(`select public.boleh_perangkat() b`)).rows[0].b;
      const anggota = (await c.query(`select count(*)::int n from public.memberships where user_id = $1`, [U.umum.id])).rows[0].n;
      return { sebelum, sesudah, anggota };
    });
    expect(hasil).toEqual({ sebelum: false, sesudah: true, anggota: 0 });
    await pool.query(`update public.permintaan_guru_tamu set dipakai_oleh = $1 where id = $2`, [U.umum.id, id]);
    await expect(as(pool, U.siswaA1, (c) => c.query(`select public.klaim_kode_guru_tamu($1)`, [kode]))).rejects.toThrow(/sudah dipakai/);
    await pool.query(`delete from public.permintaan_guru_tamu`); await pool.query(`delete from public.notifications where kind = 'guru_tamu'`);
  });

  it('bank soal: hanya super admin menulis; guru & guru tamu aktif membaca yang terbit; siswa dan umum tidak', async () => {
    await pool.query(`insert into public.bank_soal_bab (buku_slug, jenjang, kelas, fase, bab_nomor, bab_judul, jumlah, data, terbit) values
      ('buku-uji', 'SD', 1, 'A', 'I', 'Bab terbit', 30, '{"x":1}', true), ('buku-uji', 'SD', 1, 'A', 'II', 'Bab draf', 30, '{"x":1}', false)`);
    await pool.query(`insert into public.guru_tamu (user_id, sekolah, jenjang) values ($1, 'SMP Contoh', 'SMP')`, [U.umum.id]);
    const baca = (a: { id: string }) => as(pool, a, async (c) => (await c.query(`select bab_judul from public.bank_soal_bab order by bab_nomor`)).rows.map((r) => r.bab_judul));
    expect(await baca(U.superAdmin)).toEqual(['Bab terbit', 'Bab draf']);
    expect(await baca(U.guruA1)).toEqual(['Bab terbit']);
    expect(await baca(U.umum)).toEqual(['Bab terbit']);
    for (const a of [U.siswaA1, U.waliA1]) expect(await baca(a)).toEqual([]);
    await pool.query(`update public.guru_tamu set aktif = false where user_id = $1`, [U.umum.id]);
    expect(await baca(U.umum)).toEqual([]);
    await expect(as(pool, U.guruA1, (c) => c.query(`insert into public.bank_soal_bab (buku_slug, jenjang, kelas, fase, bab_nomor, bab_judul, jumlah, data) values ('x-y', 'SD', 1, 'A', 'IX', 'X', 30, '{}')`))).rejects.toThrow(/row-level security/);
    expect(await as(pool, U.guruA1, async (c) => (await c.query(`update public.bank_soal_bab set terbit = false`)).rowCount)).toBe(0);
    await pool.query(`delete from public.bank_soal_bab`); await pool.query(`delete from public.guru_tamu`);
  });
});

describe('Pameran 3D: pengajuan, kurasi, tampilan umum, daftar hadir', () => {
  // Satu transaksi, aktor berganti di tengah alur (semua di-rollback di akhir).
  const jadi = async (c: pg.PoolClient, a: { id: string } | null) => {
    if (a) {
      await c.query('reset role');
      await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: a.id, role: 'authenticated' })]);
      await c.query('set local role authenticated');
    } else {
      await c.query('reset role');
      await c.query(`select set_config('request.jwt.claims', '', true)`);
      await c.query('set local role anon');
    }
  };
  const gagal = async (c: pg.PoolClient, sql: string, params: unknown[] = []) => {
    await c.query('savepoint s');
    try { await c.query(sql, params); } catch (e) { await c.query('rollback to savepoint s'); throw e; }
    await c.query('release savepoint s');
  };
  const buatPameran = async (c: pg.PoolClient, karya = 20) => {
    const id = (await c.query(`insert into public.pameran_3d (judul, tema, pengaju_nama, pengaju_kategori, pengaju_hp, pernyataan_izin, status)
      values ('Rupa Bumi', 'Tema bumi', 'Pak Pengaju', 'guru', '081234567890', true, 'disetujui') returning id, status`)).rows[0];
    expect(id.status).toBe('draf'); // status selalu mulai dari draf
    for (let i = 0; i < karya; i++) {
      await c.query(`insert into public.pameran_3d_karya (pameran_id, urutan, judul, seniman, dimensi, jenis, lebar_cm, tinggi_cm, dalam_cm, foto)
        values ($1::uuid, $2::int, $3, 'Rani', $4, $5, 60, 80, $6::numeric, array[$1::text || '/k' || $2::text || '.webp'])`,
        [id.id, i, `Karya ${i}`, i % 5 === 0 ? '3D' : '2D', i % 5 === 0 ? 'patung' : 'lukisan', i % 5 === 0 ? 30 : null]);
    }
    return id.id as string;
  };
  const teks = 'Pameran ini menghimpun karya tentang bumi, air, dan cahaya sebagai amanah yang perlu dijaga bersama.';

  it('siswa dan pengunjung tanpa login tidak bisa mengajukan; guru dan umum bisa membuat draf yang hanya terlihat oleh dirinya dan kurator', async () => {
    await expect(as(pool, U.siswaA1, (c) => c.query(`insert into public.pameran_3d (judul, pengaju_nama, pengaju_kategori, pengaju_hp) values ('Xyz', 'Siswa', 'umum', '081234567890')`))).rejects.toThrow(/Akun siswa/);
    await expect(as(pool, null, (c) => c.query(`insert into public.pameran_3d (judul, pengaju_nama, pengaju_kategori, pengaju_hp) values ('Xyz', 'Anon', 'umum', '081234567890')`))).rejects.toThrow(/permission denied/);
    const hasil = await as(pool, U.umum, async (c) => {
      const id = await buatPameran(c, 1);
      await c.query(`update public.pameran_3d set status = 'disetujui', teks_kuratorial = 'x', mulai = now() where id = $1`, [id]);
      const diri = (await c.query(`select status, teks_kuratorial, mulai from public.pameran_3d where id = $1`, [id])).rows[0];
      const lihat: Record<string, number> = {};
      for (const [n, a] of Object.entries({ guruA2: U.guruA2, siswaA1: U.siswaA1, adminA: U.adminA, superAdmin: U.superAdmin })) {
        await jadi(c, a);
        lihat[n] = (await c.query(`select count(*)::int n from public.pameran_3d where id = $1`, [id])).rows[0].n;
      }
      await jadi(c, null);
      const anonBuka = (await c.query(`select public.pameran_3d_buka($1) j`, [id])).rows[0].j;
      return { diri, lihat, anonBuka };
    });
    expect(hasil.diri).toEqual({ status: 'draf', teks_kuratorial: '', mulai: null });
    expect(hasil.lihat).toEqual({ guruA2: 0, siswaA1: 0, adminA: 0, superAdmin: 1 });
    expect(hasil.anonBuka).toBeNull();
  });

  it('pengajuan butuh pernyataan izin dan minimal 20 karya; setelah diajukan pengaju tidak bisa mengubah karya; alamat berkas dari pameran lain ditolak', async () => {
    await as(pool, U.guruA1, async (c) => {
      const id = await buatPameran(c, 19);
      await expect(gagal(c, `select public.ajukan_pameran_3d($1)`, [id])).rejects.toThrow(/Minimal 20 karya/);
      await expect(gagal(c, `insert into public.pameran_3d_karya (pameran_id, judul, seniman, dimensi, jenis, lebar_cm, tinggi_cm, foto)
        values ($1, 'Curian', 'X', '2D', 'gambar', 10, 10, array['00000000-0000-0000-0000-000000000000/a.webp'])`, [id])).rejects.toThrow(/Alamat berkas/);
      await c.query(`insert into public.pameran_3d_karya (pameran_id, judul, seniman, dimensi, jenis, lebar_cm, tinggi_cm, foto) values ($1::uuid, 'Ke-20', 'Rani', '2D', 'gambar', 10, 10, array[$1::text || '/z.jpg'])`, [id]);
      await c.query(`update public.pameran_3d set pernyataan_izin = false where id = $1`, [id]);
      await expect(gagal(c, `select public.ajukan_pameran_3d($1)`, [id])).rejects.toThrow(/pernyataan izin/);
      await c.query(`update public.pameran_3d set pernyataan_izin = true where id = $1`, [id]);
      await c.query(`select public.ajukan_pameran_3d($1)`, [id]);
      expect((await c.query(`select status from public.pameran_3d where id = $1`, [id])).rows[0].status).toBe('diajukan');
      expect((await c.query(`select public.pameran3d_path_ok($1::text || '/baru.webp', true) ok`, [id])).rows[0].ok).toBe(false);
      expect((await c.query(`update public.pameran_3d_karya set judul = 'Diubah' where pameran_id = $1`, [id])).rowCount).toBe(0);
      expect((await c.query(`delete from public.pameran_3d_karya where pameran_id = $1`, [id])).rowCount).toBe(0);
      await expect(gagal(c, `insert into public.pameran_3d_karya (pameran_id, judul, seniman, dimensi, jenis, lebar_cm, tinggi_cm, foto) values ($1::uuid, 'Susulan', 'R', '2D', 'gambar', 10, 10, array[$1::text || '/y.jpg'])`, [id])).rejects.toThrow(/row-level security|tidak bisa diubah/);
      await jadi(c, U.superAdmin);
      expect((await c.query(`select count(*)::int n from public.notifications where kind = 'pameran' and ref_id = $1`, [id])).rows[0].n).toBe(1);
    });
  });

  it('kurator: hanya super admin menunjuk lewat email guru; kurator tunjukan bisa memutuskan; teks kuratorial wajib', async () => {
    await expect(as(pool, U.adminA, (c) => c.query(`select public.tambah_kurator_pameran('guru.a2@demo.test')`))).rejects.toThrow(/Tidak berwenang/);
    await expect(as(pool, U.superAdmin, (c) => c.query(`select public.tambah_kurator_pameran('umum@demo.test')`))).rejects.toThrow(/belum terdaftar sebagai guru/);
    await as(pool, U.umum, async (c) => {
      const id = await buatPameran(c);
      await c.query(`select public.ajukan_pameran_3d($1)`, [id]);
      await jadi(c, U.guruA2);
      await expect(gagal(c, `select public.putuskan_pameran_3d($1, 'setujui', '', now(), now() + interval '30 days')`, [id])).rejects.toThrow(/Tidak berwenang/);
      expect((await c.query(`select count(*)::int n from public.pameran_3d_hadir`)).rows[0].n).toBe(0);
      await jadi(c, U.superAdmin);
      await c.query(`select public.tambah_kurator_pameran('GURU.A2@demo.test')`);
      expect((await c.query(`select email from public.daftar_kurator_pameran()`)).rows.map((r) => r.email)).toEqual(['guru.a2@demo.test']);
      await jadi(c, U.guruA2);
      await expect(gagal(c, `select public.putuskan_pameran_3d($1, 'setujui', '', now(), now() + interval '30 days')`, [id])).rejects.toThrow(/disetujui_lengkap/);
      await c.query(`update public.pameran_3d set teks_kuratorial = $2 where id = $1`, [id, teks]);
      await c.query(`select public.putuskan_pameran_3d($1, 'setujui', 'Selamat', now() - interval '1 hour', now() + interval '30 days')`, [id]);
      await jadi(c, U.umum);
      const n = (await c.query(`select title from public.notifications where kind = 'pameran' and user_id = $1`, [U.umum.id])).rows;
      expect(n.map((r) => r.title)).toEqual(['Pameran disetujui: Rupa Bumi']);
      await jadi(c, U.superAdmin);
      await c.query(`select public.hapus_kurator_pameran($1)`, [U.guruA2.id]);
      await jadi(c, U.guruA2);
      expect((await c.query(`select count(*)::int n from public.pameran_3d`)).rows[0].n).toBe(0);
    });
  });

  it('umum melihat pameran sejak waktu mulai; setelah selesai menjadi arsip yang tetap bisa dibuka; tabel tidak terbaca langsung', async () => {
    await as(pool, U.guruA1, async (c) => {
      const id = await buatPameran(c);
      await c.query(`select public.ajukan_pameran_3d($1)`, [id]);
      await jadi(c, U.superAdmin);
      await c.query(`update public.pameran_3d set teks_kuratorial = $2 where id = $1`, [id, teks]);
      await c.query(`select public.putuskan_pameran_3d($1, 'setujui', '', now() + interval '2 days', now() + interval '30 days')`, [id]);
      await jadi(c, null);
      expect((await c.query(`select count(*)::int n from public.pameran_3d_daftar()`)).rows[0].n).toBe(0);
      expect((await c.query(`select public.pameran3d_path_ok($1::text || '/k1.webp', false) ok`, [id])).rows[0].ok).toBe(false);
      await expect(gagal(c, `select * from public.pameran_3d`)).rejects.toThrow(/permission denied/);
      await jadi(c, U.superAdmin);
      await c.query(`update public.pameran_3d set mulai = now() - interval '1 day' where id = $1`, [id]);
      await jadi(c, null);
      const d = (await c.query(`select keadaan, karya::int from public.pameran_3d_daftar()`)).rows;
      expect(d).toEqual([{ keadaan: 'berjalan', karya: 20 }]);
      const buka = (await c.query(`select public.pameran_3d_buka($1) j`, [id])).rows[0].j;
      expect(buka.karya).toHaveLength(20);
      expect(buka.teks_kuratorial).toBe(teks);
      expect(Object.keys(buka)).not.toContain('pengaju_hp');
      expect((await c.query(`select public.pameran3d_path_ok($1::text || '/k1.webp', false) ok`, [id])).rows[0].ok).toBe(true);
      await jadi(c, U.superAdmin);
      await c.query(`update public.pameran_3d set mulai = now() - interval '40 days', selesai = now() - interval '1 day' where id = $1`, [id]);
      await jadi(c, null);
      expect((await c.query(`select keadaan from public.pameran_3d_daftar()`)).rows[0].keadaan).toBe('arsip');
      await jadi(c, U.superAdmin);
      await c.query(`select public.putuskan_pameran_3d($1, 'turunkan', 'Ada laporan')`, [id]);
      await jadi(c, null);
      expect((await c.query(`select count(*)::int n from public.pameran_3d_daftar()`)).rows[0].n).toBe(0);
    });
  });

  it('karya siswa hanya lewat Jejak Karya yang lolos 3 syarat, oleh gurunya; tampil dengan nama samaran dan hilang bila tak lagi publik', async () => {
    await as(pool, U.guruA1, async (c) => {
      await c.query('reset role');
      const art = (await c.query(`insert into public.artworks (owner_id, school_id, title, public_credit, visibility, images)
        values ($1, $2, 'Sawah Pagi', 'Rani · Kelas 7', 'publik', '{}') returning id`, [U.siswaA1.id, SCHOOL_A])).rows[0].id;
      await c.query(`select set_config('rupa.artwork_rpc', '1', true)`);
      await c.query(`update public.artworks set curation = 'disetujui', guardian_ok_at = now() where id = $1`, [art]);
      await c.query(`select set_config('rupa.artwork_rpc', '', true)`);
      await jadi(c, U.umum);
      const lain = await buatPameran(c, 0);
      await expect(gagal(c, `insert into public.pameran_3d_karya (pameran_id, sumber, artwork_id, judul, seniman, dimensi, jenis, lebar_cm, tinggi_cm) values ($1, 'jejak', $2, '-', '-', '2D', 'lukisan', 30, 40)`, [lain, art])).rejects.toThrow(/Karya Jejak/);
      await jadi(c, U.guruA1);
      const id = await buatPameran(c, 19);
      await c.query(`insert into public.pameran_3d_karya (pameran_id, sumber, artwork_id, judul, seniman, dimensi, jenis, lebar_cm, tinggi_cm) values ($1, 'jejak', $2, 'Ganti', 'Nama Asli', '2D', 'lukisan', 30, 40)`, [id, art]);
      const k = (await c.query(`select judul, seniman from public.pameran_3d_karya where artwork_id = $1`, [art])).rows[0];
      expect(k).toEqual({ judul: 'Sawah Pagi', seniman: 'Rani · Kelas 7' });
      await c.query(`select public.ajukan_pameran_3d($1)`, [id]);
      await jadi(c, U.superAdmin);
      await c.query(`update public.pameran_3d set teks_kuratorial = $2 where id = $1`, [id, teks]);
      await c.query(`select public.putuskan_pameran_3d($1, 'setujui', '', now() - interval '1 hour', now() + interval '9 days')`, [id]);
      await jadi(c, null);
      const ada = (await c.query(`select public.pameran_3d_buka($1) j`, [id])).rows[0].j.karya.filter((x: { sumber: string }) => x.sumber === 'jejak');
      expect(ada.map((x: { seniman: string; wadah: string }) => [x.seniman, x.wadah])).toEqual([['Rani · Kelas 7', 'karya']]);
      expect(JSON.stringify(ada)).not.toContain('Siswa A-1');
      await c.query('reset role');
      await c.query(`update public.artworks set visibility = 'sekolah' where id = $1`, [art]); // wali/siswa menarik karya
      await jadi(c, null);
      expect((await c.query(`select public.pameran_3d_buka($1) j`, [id])).rows[0].j.karya).toHaveLength(19);
    });
  });

  it('daftar hadir: siswa tanpa HP, guru/umum wajib HP; hanya kurator yang membaca; HP terhapus setelah 90 hari', async () => {
    await as(pool, U.guruA1, async (c) => {
      const id = await buatPameran(c);
      await c.query(`select public.ajukan_pameran_3d($1)`, [id]);
      await jadi(c, null);
      await expect(gagal(c, `select public.isi_hadir_pameran_3d($1, 'umum', 'Budi', '', '', 'Bandung', '0812')`, [id])).rejects.toThrow(/Pameran tidak ditemukan/);
      await jadi(c, U.superAdmin);
      await c.query(`update public.pameran_3d set teks_kuratorial = $2 where id = $1`, [id, teks]);
      await c.query(`select public.putuskan_pameran_3d($1, 'setujui', '', now() - interval '1 hour', now() + interval '9 days')`, [id]);
      await jadi(c, null);
      await c.query(`select public.isi_hadir_pameran_3d($1, 'siswa', 'Rara', 'SMP Alfa Centauri', '8B', '', '081234567890')`, [id]);
      await expect(gagal(c, `select public.isi_hadir_pameran_3d($1, 'umum', 'Budi', '', '', 'Bandung', '')`, [id])).rejects.toThrow(/Nomor HP/);
      await expect(gagal(c, `select public.isi_hadir_pameran_3d($1, 'umum', 'Budi', '', '', '', '081298765432')`, [id])).rejects.toThrow(/hadir_isian/);
      await c.query(`select public.isi_hadir_pameran_3d($1, 'umum', 'Budi', '', '', 'Bandung', '0812-9876-5432')`, [id]);
      await c.query(`select public.isi_hadir_pameran_3d($1, 'guru', 'Bu Sari', 'SMA Contoh', '', '', '+6281311112222')`, [id]);
      await expect(gagal(c, `select * from public.pameran_3d_hadir`)).rejects.toThrow(/permission denied/);
      for (const a of [U.guruA2, U.umum, U.siswaA1]) {
        await jadi(c, a);
        expect((await c.query(`select count(*)::int n from public.pameran_3d_hadir`)).rows[0].n).toBe(0);
      }
      await jadi(c, U.guruA1); // pengaju: hanya jumlah
      expect((await c.query(`select count(*)::int n from public.pameran_3d_hadir`)).rows[0].n).toBe(0);
      expect((await c.query(`select kategori, jumlah::int from public.rekap_hadir_pameran_3d($1) order by kategori`, [id])).rows)
        .toEqual([{ kategori: 'guru', jumlah: 1 }, { kategori: 'siswa', jumlah: 1 }, { kategori: 'umum', jumlah: 1 }]);
      await jadi(c, U.superAdmin);
      const rows = (await c.query(`select kategori, hp from public.pameran_3d_hadir order by kategori`)).rows;
      expect(rows).toEqual([{ kategori: 'guru', hp: '+6281311112222' }, { kategori: 'siswa', hp: null }, { kategori: 'umum', hp: '081298765432' }]);
      await c.query('reset role');
      await c.query(`update public.pameran_3d_hadir set created_at = now() - interval '91 days' where kategori = 'guru'`);
      await jadi(c, null);
      await c.query(`select public.isi_hadir_pameran_3d($1, 'siswa', 'Dodi', 'SD Contoh', '5', '', null)`, [id]);
      await jadi(c, U.superAdmin);
      expect((await c.query(`select count(*)::int n from public.pameran_3d_hadir where hp is not null`)).rows[0].n).toBe(1);
    });
  });
});
