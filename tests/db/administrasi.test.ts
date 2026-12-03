// Administrasi Guru (gelombang Perencanaan): fitur dibuka super admin per sekolah; kop/kalender diatur admin sekolah;
// CP resmi hanya ditulis super admin; Data Kelas Saya milik guru (admin sekolahnya boleh membaca untuk supervisi).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, freshDatabase } from './harness';

const U = { super: { id: '00000000-0000-0000-0000-0000000000e1' }, adminA: { id: '00000000-0000-0000-0000-0000000000a0' }, guruA1: { id: '00000000-0000-0000-0000-0000000000a1' },
  guruA2: { id: '00000000-0000-0000-0000-0000000000a2' }, siswaA1: { id: '00000000-0000-0000-0000-0000000000b1' }, waliA1: { id: '00000000-0000-0000-0000-0000000000c1' },
  guruB1: { id: '00000000-0000-0000-0000-0000000000d1' } };
const A = '10000000-0000-0000-0000-00000000000a', B = '10000000-0000-0000-0000-00000000000b';
let pool: pg.Pool;
beforeAll(async () => { pool = await freshDatabase('rupa_administrasi_test'); await pool.query(readFileSync(join(__dirname, 'fixtures.sql'), 'utf8')); }, 60_000);
afterAll(async () => { await pool?.end(); });
const sw = (c: pg.PoolClient, u: { id: string } | null) => (u
  ? c.query(`select set_config('request.jwt.claims', $1, true), set_config('role', 'authenticated', true)`, [JSON.stringify({ sub: u.id, role: 'authenticated' })])
  : c.query(`select set_config('request.jwt.claims', '', true), set_config('role', 'anon', true)`));
async function attempt(c: pg.PoolClient, sql: string, p: unknown[] = []) { await c.query('savepoint s'); try { const r = await c.query(sql, p); await c.query('release savepoint s'); return r.rowCount; } catch (e) { await c.query('rollback to savepoint s'); return (e as Error).message; } }
const ROLES = { adminA: U.adminA, guruA1: U.guruA1, guruA2: U.guruA2, siswa: U.siswaA1, wali: U.waliA1, guruB: U.guruB1 };
const kelas = (school = A, extra = '') => `insert into public.teaching_assignments (school_id, tahun_ajaran, fase, tingkat, rombel, jp_per_minggu, guru_nama${extra ? ', perencanaan' : ''}) values ('${school}', '2026/2027', 'E', 'X', array['X-1','X-2'], 2, 'Guru A1'${extra ? `, '${extra}'` : ''})`;

describe('Administrasi Guru', () => {
  it('fitur per sekolah hanya dibuka super admin; guru tanpa fitur ditolak dengan pesan jelas', async () => {
    const r = await as(pool, U.guruA1, async (c) => {
      const out: Record<string, unknown> = { sebelum: await attempt(c, kelas()) };
      for (const [k, u] of Object.entries(ROLES)) { await sw(c, u); out[`buka_${k}`] = await attempt(c, `insert into public.school_features (school_id, feature) values ($1, 'administrasi_guru')`, [A]); }
      await sw(c, U.super); out.bukaSuper = await attempt(c, `insert into public.school_features (school_id, feature) values ($1, 'administrasi_guru')`, [A]);
      await sw(c, U.guruA1); out.sesudah = await attempt(c, kelas());
      await sw(c, U.guruB1); out.sekolahB = await attempt(c, kelas(B));
      out.lihatFiturB = (await c.query('select 1 from public.school_features')).rowCount;
      return out;
    });
    expect(String(r.sebelum)).toMatch(/belum dibuka untuk sekolah ini/);
    for (const k of Object.keys(ROLES)) expect(String(r[`buka_${k}`])).toMatch(/row-level security/);
    expect(r).toMatchObject({ bukaSuper: 1, sesudah: 1, lihatFiturB: 0 });
    expect(String(r.sekolahB)).toMatch(/belum dibuka/);
  });

  it('Data Kelas Saya: milik guru; admin sekolahnya membaca; siswa/wali/guru lain/sekolah lain tidak; fase cocok dengan tingkat', async () => {
    const r = await as(pool, U.super, async (c) => {
      await c.query(`insert into public.school_features (school_id, feature) values ($1, 'administrasi_guru')`, [A]);
      await sw(c, U.guruA1);
      const id = (await c.query(`${kelas(A, '{"tp":[]}')} returning id`)).rows[0].id;
      const out: Record<string, unknown> = {};
      for (const [k, u] of Object.entries(ROLES)) {
        await sw(c, u);
        out[k] = (await c.query('select perencanaan from public.teaching_assignments where id = $1', [id])).rowCount;
        out[`${k}Ubah`] = await attempt(c, `update public.teaching_assignments set jp_per_minggu = 9 where id = $1`, [id]);
      }
      await sw(c, U.siswaA1); out.siswaBuat = await attempt(c, kelas());
      await sw(c, U.guruA1);
      out.faseSalah = await attempt(c, `update public.teaching_assignments set fase = 'F' where id = $1`, [id]);
      out.pindahPemilik = await attempt(c, `update public.teaching_assignments set owner_id = $2 where id = $1`, [id, U.guruA2.id]);
      out.ganda = await attempt(c, kelas());
      return out;
    });
    expect(r).toMatchObject({ adminA: 1, guruA1: 1, guruA2: 0, siswa: 0, wali: 0, guruB: 0, guruA1Ubah: 1, adminAUbah: 0, guruA2Ubah: 0, siswaUbah: 0, waliUbah: 0, guruBUbah: 0 });
    expect(String(r.siswaBuat)).toMatch(/Bukan sekolah Anda/);
    expect(String(r.faseSalah)).toMatch(/Fase E untuk kelas X/);
    expect(String(r.pindahPemilik)).toMatch(/permission denied/);
    expect(String(r.ganda)).toMatch(/duplicate key/);
  });

  it('kop sekolah & kalender: admin sekolah menulis, guru membaca, siswa/wali/sekolah lain tidak', async () => {
    const r = await as(pool, U.adminA, async (c) => {
      const out: Record<string, unknown> = {
        kop: await attempt(c, `insert into public.school_profiles (school_id, nama_resmi, kepala_nama) values ($1, 'SMA Uji', 'Kepala Uji')`, [A]),
        kal: await attempt(c, `insert into public.academic_calendars (school_id, tahun_ajaran, data) values ($1, '2026/2027', '{"semester":[]}')`, [A]),
      };
      for (const [k, u] of Object.entries(ROLES)) {
        await sw(c, u);
        out[`${k}Baca`] = (await c.query('select 1 from public.school_profiles union all select 1 from public.academic_calendars')).rowCount;
        if (k !== 'adminA') out[`${k}Tulis`] = await attempt(c, `update public.school_profiles set kepala_nama = 'curang' where school_id = $1`, [A]);
        if (k !== 'adminA') out[`${k}Kal`] = await attempt(c, `update public.academic_calendars set dikonfirmasi = true where school_id = $1`, [A]);
      }
      await sw(c, U.guruB1); out.kopB = await attempt(c, `insert into public.school_profiles (school_id, nama_resmi) values ($1, 'SMA B')`, [B]);
      await sw(c, null); out.anon = await attempt(c, 'select 1 from public.school_profiles');
      return out;
    });
    expect(r).toMatchObject({ kop: 1, kal: 1, adminABaca: 2, guruA1Baca: 2, guruA2Baca: 2, siswaBaca: 0, waliBaca: 0, guruBBaca: 0,
      guruA1Tulis: 0, guruA2Tulis: 0, siswaTulis: 0, waliTulis: 0, guruBTulis: 0, guruA1Kal: 0, siswaKal: 0, guruBKal: 0 });
    expect(String(r.kopB)).toMatch(/row-level security/);
    expect(String(r.anon)).toMatch(/permission denied/);
  });

  it('CP resmi: hanya super admin menulis; semua pengguna login membaca; sumber wajib', async () => {
    const r = await as(pool, U.super, async (c) => {
      const ins = (s: string) => attempt(c, `insert into public.cp_reference (mapel, fase, kelas, capaian_umum, elemen, sumber) values ('seni_rupa', 'D', 'VII–IX', 'Pada akhir fase D murid mampu ...', '[]', $1)`, [s]);
      const out: Record<string, unknown> = { tanpaSumber: await ins('x'), ok: await ins('Keputusan Kepala BSKAP 046/H/KR/2025, Lampiran II') };
      for (const [k, u] of Object.entries(ROLES)) {
        await sw(c, u);
        out[`${k}Baca`] = (await c.query('select 1 from public.cp_reference')).rowCount;
        out[`${k}Ubah`] = await attempt(c, `update public.cp_reference set capaian_umum = 'curang curang curang'`);
      }
      return out;
    });
    expect(String(r.tanpaSumber)).toMatch(/check constraint/);
    expect(r).toMatchObject({ ok: 1, adminABaca: 3, guruA1Baca: 3, siswaBaca: 3, adminAUbah: 0, guruA1Ubah: 0, siswaUbah: 0, waliUbah: 0, guruBUbah: 0 });
  });

  it('CP Fase F dari Panduan Guru XII Edisi Revisi 2025 (046/H/KR/2025); Fase E dari dokumen sekolah; keduanya belum diperiksa', async () => {
    const q = `select fase, diperiksa, sumber, halaman, jsonb_array_length(elemen) n, elemen->4->>'nama' e5, elemen->0->>'deskripsi' d1 from public.cp_reference where fase in ('E','F') order by fase`;
    const [e, f] = await as(pool, U.guruA1, async (c) => (await c.query(q)).rows);
    expect(f).toMatchObject({ diperiksa: false, n: 5, e5: 'Berdampak (Impacting)', halaman: '9–10' });
    expect(f.sumber).toMatch(/046\/H\/KR\/2025/);
    expect(f.d1).toMatch(/mengembangkan unsur rupa dan prinsip desain/);
    expect(e).toMatchObject({ diperiksa: false, n: 5, e5: 'Berdampak (Impacting)' });
    expect(e.sumber).toMatch(/32 Tahun 2024.*046\/H\/KR\/2025/);
  });

  it('kop: warna & akreditasi tersimpan; cap waktu diperbarui oleh database', async () => {
    const r = await as(pool, U.adminA, async (c) => {
      await c.query(`insert into public.school_profiles (school_id, nama_resmi) values ($1, 'SMA Uji') on conflict (school_id) do nothing`, [A]);
      const before = (await c.query('select updated_at from public.school_profiles where school_id = $1', [A])).rows[0].updated_at;
      await c.query(`select pg_sleep(0.01)`);
      const bad = await attempt(c, `update public.school_profiles set warna_kop = 'biru' where school_id = $1`, [A]);
      await c.query(`update public.school_profiles set warna_kop = '0B2A4A', akreditasi = 'Terakreditasi "A"' where school_id = $1`, [A]);
      const after = (await c.query('select updated_at, updated_by, warna_kop from public.school_profiles where school_id = $1', [A])).rows[0];
      return { bad, lebihBaru: after.updated_at > before, oleh: after.updated_by, warna: after.warna_kop };
    });
    expect(String(r.bad)).toMatch(/check constraint/);
    expect(r).toMatchObject({ lebihBaru: true, oleh: U.adminA.id, warna: '0B2A4A' });
  });

  it('berkas administrasi: jalur per sekolah; admin sekolah menulis; guru membaca; lainnya tidak', async () => {
    const r = await as(pool, U.adminA, async (c) => {
      const f = (s: string, w: boolean) => c.query('select public.administrasi_path_ok($1, $2) as ok', [s, w]).then((x) => x.rows[0].ok);
      const out: Record<string, unknown> = { adminTulis: await f(`${A}/logo/logo.png`, true), jalurAneh: await f(`${A}/rahasia/x.pdf`, true), kurang: await f(`${A}/logo.png`, true) };
      await sw(c, U.guruA1); out.guruBaca = await f(`${A}/kalender/k.pdf`, false); out.guruTulis = await f(`${A}/kalender/k.pdf`, true);
      await sw(c, U.siswaA1); out.siswaBaca = await f(`${A}/logo/logo.png`, false);
      await sw(c, U.guruB1); out.guruBBaca = await f(`${A}/format/f.docx`, false);
      return out;
    });
    expect(r).toEqual({ adminTulis: true, jalurAneh: false, kurang: false, guruBaca: true, guruTulis: false, siswaBaca: false, guruBBaca: false });
  });

  it('bank soal, nilai Canvas, tautan kelas: hanya pemilik menulis; admin sekolah membaca; lainnya tidak; bentuk dicek', async () => {
    const r = await as(pool, U.super, async (c) => {
      await c.query(`insert into public.school_features (school_id, feature) values ($1, 'administrasi_guru') on conflict do nothing`, [A]);
      await sw(c, U.guruA1);
      const id = (await c.query(`insert into public.teaching_assignments (school_id, tahun_ajaran, fase, tingkat, rombel, jp_per_minggu, guru_nama) values ($1, '2028/2029', 'E', 'X', array['X-1'], 2, 'Guru A1') returning id, asesmen, nilai_canvas, kelas_lms`, [A])).rows[0];
      const out: Record<string, unknown> = { bawaan: [id.asesmen, id.nilai_canvas, id.kelas_lms] };
      for (const [k, u] of Object.entries(ROLES)) {
        await sw(c, u);
        out[`${k}Tulis`] = await attempt(c, `update public.teaching_assignments set asesmen = '[{"id":"x","soal":[]}]', nilai_canvas = '[]', kelas_lms = '{"X-1":"abc"}' where id = $1`, [id.id]);
        out[`${k}Baca`] = (await c.query('select asesmen from public.teaching_assignments where id = $1', [id.id])).rowCount;
      }
      await sw(c, U.guruA1);
      out.bukanArray = await attempt(c, `update public.teaching_assignments set asesmen = '{"a":1}' where id = $1`, [id.id]);
      out.bukanObjek = await attempt(c, `update public.teaching_assignments set kelas_lms = '[]' where id = $1`, [id.id]);
      return out;
    });
    expect(r.bawaan).toEqual([[], [], {}]);
    expect(r).toMatchObject({ guruA1Tulis: 1, guruA1Baca: 1, adminATulis: 0, adminABaca: 1, guruA2Tulis: 0, guruA2Baca: 0, siswaTulis: 0, siswaBaca: 0, waliTulis: 0, waliBaca: 0, guruBTulis: 0, guruBBaca: 0 });
    expect(String(r.bukanArray)).toMatch(/check constraint/);
    expect(String(r.bukanObjek)).toMatch(/check constraint/);
  });
});
