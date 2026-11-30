// GERBANG FASE 5a: absensi dengan kode berganti, koreksi guru beraudit, dan notifikasi tanpa duplikat.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, freshDatabase } from './harness';

const U = {
  adminA: { id: '00000000-0000-0000-0000-0000000000a0' },
  guruA1: { id: '00000000-0000-0000-0000-0000000000a1' },
  guruA2: { id: '00000000-0000-0000-0000-0000000000a2' },
  siswaA1: { id: '00000000-0000-0000-0000-0000000000b1' },
  siswaA2: { id: '00000000-0000-0000-0000-0000000000b2' },
  siswaA3: { id: '00000000-0000-0000-0000-0000000000b3' }, // kelas 8B
  waliA1: { id: '00000000-0000-0000-0000-0000000000c1' },
};
const K7A = '30000000-0000-0000-0000-0000000000a1';

let pool: pg.Pool;
beforeAll(async () => {
  pool = await freshDatabase('rupa_absensi_test');
  await pool.query(readFileSync(join(__dirname, 'fixtures.sql'), 'utf8'));
}, 60_000);
afterAll(async () => { await pool?.end(); });

type C = pg.PoolClient;
const sw = (c: C, u: { id: string }) => c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: u.id, role: 'authenticated' })]);
async function attempt(c: C, sql: string, params: unknown[] = []) {
  await c.query('savepoint s');
  try { const r = await c.query(sql, params); await c.query('release savepoint s'); return r.rows; } catch (e) { await c.query('rollback to savepoint s'); return (e as Error).message; }
}

describe('Absensi', () => {
  it('guru membuka sesi; siswa hadir dengan kode yang sedang tampil; kode salah ditolak', async () => {
    const r = await as(pool, U.guruA1, async (c) => {
      const sid = (await c.query(`select public.open_attendance($1, 'Pekan 1', 15) as id`, [K7A])).rows[0].id;
      const code = (await c.query('select code from public.attendance_current_code($1)', [sid])).rows[0].code as string;
      await sw(c, U.siswaA1);
      const secret = await attempt(c, 'select secret from public.attendance_sessions where id = $1', [sid]);
      const peek = await attempt(c, 'select * from public.attendance_current_code($1)', [sid]);
      const wrong = await attempt(c, 'select public.check_in($1, $2)', [sid, code === '000000' ? '111111' : '000000']);
      const ok = (await c.query('select public.check_in($1, $2) as s', [sid, code])).rows[0].s;
      await sw(c, U.siswaA3);
      const other = await attempt(c, 'select public.check_in($1, $2)', [sid, code]);
      return { code, secret, peek, wrong, ok, other };
    });
    expect(r.code).toMatch(/^\d{6}$/);
    expect(String(r.secret)).toMatch(/permission denied/);
    expect(String(r.peek)).toMatch(/Tidak berwenang/);
    expect(String(r.wrong)).toMatch(/Kode salah/);
    expect(r.ok).toBe('hadir');
    expect(String(r.other)).toMatch(/tidak ditemukan/);
  });

  it('kode dari jendela lama (lebih dari 30–60 detik) tidak berlaku; datang lewat batas = terlambat', async () => {
    const r = await as(pool, U.guruA1, async (c) => {
      const sid = (await c.query(`select public.open_attendance($1, 'Pekan 2', 10) as id`, [K7A])).rows[0].id;
      const sec = (await pool.query('select secret from public.attendance_sessions where id = $1', [sid])).rows;
      void sec;
      await c.query(`reset role`);
      const old = (await c.query(`select public.attendance_code_at(secret, floor(extract(epoch from now()) / 30)::bigint - 3) as k from public.attendance_sessions where id = $1`, [sid])).rows[0].k;
      await c.query(`update public.attendance_sessions set starts_at = now() - interval '20 minutes' where id = $1`, [sid]);
      await c.query('set local role authenticated');
      const now = (await c.query('select code from public.attendance_current_code($1)', [sid])).rows[0].code;
      await sw(c, U.siswaA2);
      const stale = await attempt(c, 'select public.check_in($1, $2)', [sid, old]);
      const late = (await c.query('select public.check_in($1, $2) as s', [sid, now])).rows[0].s;
      return { stale, late };
    });
    expect(String(r.stale)).toMatch(/Kode salah/);
    expect(r.late).toBe('terlambat');
  });

  it('koreksi guru tercatat di audit dan tidak ditimpa check-in siswa; sisa siswa ditandai alpa saat ditutup', async () => {
    const r = await as(pool, U.guruA1, async (c) => {
      const sid = (await c.query(`select public.open_attendance($1) as id`, [K7A])).rows[0].id;
      await c.query(`select public.set_attendance($1, $2, 'sakit', 'Surat dokter')`, [sid, U.siswaA1.id]);
      const code = (await c.query('select code from public.attendance_current_code($1)', [sid])).rows[0].code;
      await sw(c, U.siswaA1);
      const after = (await c.query('select public.check_in($1, $2) as s', [sid, code])).rows[0].s;
      await sw(c, U.guruA2);
      const lain = await attempt(c, `select public.set_attendance($1, $2, 'hadir')`, [sid, U.siswaA1.id]);
      await sw(c, U.guruA1);
      const alpa = (await c.query('select public.close_attendance($1, true) as n', [sid])).rows[0].n;
      await sw(c, U.siswaA2);
      const closed = await attempt(c, 'select public.check_in($1, $2)', [sid, code]);
      await sw(c, U.adminA);
      const audit = (await c.query(`select meta from public.audit_logs where action = 'attendance.set' order by id desc limit 1`)).rows[0].meta;
      return { after, lain, alpa, closed, audit };
    });
    expect(r.after).toBe('sakit');
    expect(String(r.lain)).toMatch(/Tidak berwenang/);
    expect(r.alpa).toBe(1);
    expect(String(r.closed)).toMatch(/ditutup/);
    expect(r.audit).toEqual({ dari: null, menjadi: 'sakit' });
  });

  it('siswa melihat catatannya sendiri, wali melihat anaknya, teman tidak; tulis langsung ditolak', async () => {
    const r = await as(pool, U.guruA1, async (c) => {
      const sid = (await c.query(`select public.open_attendance($1) as id`, [K7A])).rows[0].id;
      await c.query(`select public.set_attendance($1, $2, 'izin')`, [sid, U.siswaA1.id]);
      await c.query(`select public.set_attendance($1, $2, 'hadir')`, [sid, U.siswaA2.id]);
      const count = async (u: { id: string }) => { await sw(c, u); return (await c.query('select student_id from public.attendance_records where session_id = $1', [sid])).rows.length; };
      const out = { guru: await count(U.guruA1), siswa: await count(U.siswaA2), wali: await count(U.waliA1), guruLain: await count(U.guruA2) };
      await sw(c, U.siswaA2);
      const forge = await attempt(c, `insert into public.attendance_records (session_id, class_id, student_id, status, method) values ($1, $2, $3, 'hadir', 'kode')`, [sid, K7A, U.siswaA2.id]);
      return { ...out, forge };
    });
    expect(r).toMatchObject({ guru: 2, siswa: 1, wali: 1, guruLain: 0 });
    expect(String(r.forge)).toMatch(/permission denied/);
  });
});

describe('Notifikasi', () => {
  it('tugas terbit → siswa kelas (sekali saja); nilai → siswa dan walinya; pengumuman → siswa dan wali', async () => {
    const r = await as(pool, U.guruA1, async (c) => {
      const aid = (await c.query(`insert into public.assignments (class_id, title, published, created_by) values ($1, 'Sketsa pohon', false, $2) returning id`, [K7A, U.guruA1.id])).rows[0].id;
      await c.query('update public.assignments set published = true where id = $1', [aid]);
      await c.query('update public.assignments set published = false where id = $1', [aid]);
      await c.query('update public.assignments set published = true where id = $1', [aid]);
      await c.query(`insert into public.announcements (class_id, title, body, created_by) values ($1, 'Bawa krayon', 'Besok', $2)`, [K7A, U.guruA1.id]);
      await sw(c, U.siswaA1);
      const sub = (await c.query(`insert into public.submissions (assignment_id, class_id, student_id, body) values ($1, $2, $3, 'ok') returning id`, [aid, K7A, U.siswaA1.id])).rows[0].id;
      await sw(c, U.guruA1);
      await c.query(`insert into public.grades (submission_id, score) values ($1, 88)`, [sub]);
      const mine = async (u: { id: string }) => { await sw(c, u); return (await c.query('select kind, title from public.notifications order by id')).rows.map((x) => x.kind); };
      return { s1: await mine(U.siswaA1), s3: await mine(U.siswaA3), wali: await mine(U.waliA1), guru: await mine(U.guruA1) };
    });
    expect(r.s1).toEqual(['tugas', 'pengumuman', 'nilai']);
    expect(r.s3).toEqual([]);
    expect(r.wali).toEqual(['pengumuman', 'nilai']);
    expect(r.guru).toEqual([]);
  });

  it('pengguna hanya membaca dan menandai notifikasinya sendiri; tidak bisa membuat notifikasi', async () => {
    const r = await as(pool, U.siswaA1, async (c) => {
      const forge = await attempt(c, `insert into public.notifications (user_id, kind, ref_id, title, link) values ($1, 'tugas', gen_random_uuid(), 'x', '/')`, [U.siswaA2.id]);
      const upd = await attempt(c, `update public.notifications set title = 'x'`);
      return { forge, upd };
    });
    expect(String(r.forge)).toMatch(/permission denied/);
    expect(String(r.upd)).toMatch(/permission denied/);
  });

  it('pengingat: tugas terbit bertenggat dekat yang belum dikumpulkan', async () => {
    const r = await as(pool, U.guruA1, async (c) => {
      await c.query(`insert into public.assignments (class_id, title, published, due_at, created_by) values ($1, 'Tenggat besok', true, now() + interval '1 day', $2), ($1, 'Tenggat bulan depan', true, now() + interval '30 days', $2)`, [K7A, U.guruA1.id]);
      await sw(c, U.siswaA2);
      return (await c.query('select title from public.my_reminders()')).rows.map((x) => x.title);
    });
    expect(r).toEqual(['Tenggat besok']);
  });
});
