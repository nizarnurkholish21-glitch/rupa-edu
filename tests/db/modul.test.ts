// Modul ajar milik guru penyusun: siswa/wali tidak bisa membuat atau membaca; admin sekolah bisa membaca (supervisi).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, freshDatabase } from './harness';

const U = { adminA: { id: '00000000-0000-0000-0000-0000000000a0' }, guruA1: { id: '00000000-0000-0000-0000-0000000000a1' }, guruA2: { id: '00000000-0000-0000-0000-0000000000a2' },
  siswaA1: { id: '00000000-0000-0000-0000-0000000000b1' }, waliA1: { id: '00000000-0000-0000-0000-0000000000c1' }, guruB1: { id: '00000000-0000-0000-0000-0000000000d1' } };
const K7A = '30000000-0000-0000-0000-0000000000a1', K8B = '30000000-0000-0000-0000-0000000000a2';
let pool: pg.Pool;
beforeAll(async () => { pool = await freshDatabase('rupa_modul_test'); await pool.query(readFileSync(join(__dirname, 'fixtures.sql'), 'utf8')); }, 60_000);
afterAll(async () => { await pool?.end(); });
const sw = (c: pg.PoolClient, u: { id: string }) => c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: u.id, role: 'authenticated' })]);
async function attempt(c: pg.PoolClient, sql: string, p: unknown[] = []) { await c.query('savepoint s'); try { const r = await c.query(sql, p); await c.query('release savepoint s'); return r.rowCount; } catch (e) { await c.query('rollback to savepoint s'); return (e as Error).message; } }

describe('Modul ajar', () => {
  it('guru menyusun; hanya pemilik dan admin sekolahnya yang membaca; siswa tidak bisa membuat', async () => {
    const r = await as(pool, U.guruA1, async (c) => {
      const id = (await c.query(`insert into public.lesson_plans (title, data) values ('Bab 1', '{"versi":1}') returning id, owner_id, school_id`)).rows[0];
      const seen: Record<string, unknown> = {};
      for (const [k, u] of Object.entries({ admin: U.adminA, guruLain: U.guruA2, guruB: U.guruB1, siswa: U.siswaA1, wali: U.waliA1 })) { await sw(c, u); seen[k] = (await c.query('select 1 from public.lesson_plans where id = $1', [id.id])).rowCount; }
      await sw(c, U.siswaA1); seen.siswaBuat = await attempt(c, `insert into public.lesson_plans (title, data) values ('X', '{}')`);
      await sw(c, U.guruB1); seen.sekolahLain = await attempt(c, `insert into public.lesson_plans (title, data, school_id) values ('Y', '{}', '10000000-0000-0000-0000-00000000000a')`);
      await sw(c, U.guruA2); seen.guruLainUbah = await attempt(c, `update public.lesson_plans set title = 'curang' where id = $1`, [id.id]);
      return { id, seen };
    });
    expect(r.id.owner_id).toBe(U.guruA1.id);
    expect(r.id.school_id).toBe('10000000-0000-0000-0000-00000000000a');
    expect(r.seen).toMatchObject({ admin: 1, guruLain: 0, guruB: 0, siswa: 0, wali: 0, guruLainUbah: 0 });
    expect(String(r.seen.siswaBuat)).toMatch(/Hanya guru/);
    expect(String(r.seen.sekolahLain)).toMatch(/Bukan sekolah/);
  });
  it('modul hanya bisa dikirim ke kelas yang diampu', async () => {
    const r = await as(pool, U.guruA1, async (c) => {
      const id = (await c.query(`insert into public.lesson_plans (title, data) values ('Bab 2', '{}') returning id`)).rows[0].id;
      return { mine: await attempt(c, 'update public.lesson_plans set sent_class_id = $2 where id = $1', [id, K7A]), other: await attempt(c, 'update public.lesson_plans set sent_class_id = $2 where id = $1', [id, K8B]) };
    });
    expect(r.mine).toBe(1);
    expect(String(r.other)).toMatch(/Bukan kelas Anda/);
  });
  it('paket Claude (berisi kunci jawaban) hanya ditulis pemilik dan tak terbaca siswa/wali/guru lain', async () => {
    const r = await as(pool, U.guruA1, async (c) => {
      const id = (await c.query(`insert into public.lesson_plans (title, data) values ('Bab 3', '{}') returning id`)).rows[0].id;
      const paket = JSON.stringify({ rupa_paket: 1, pertemuan: [{ ke: 1, judul: 'P1', pretest: [{ jenis: 'benar_salah', soal: 'Garis itu unsur rupa', kunci: 'benar' }] }] });
      const own = await attempt(c, 'update public.lesson_plans set paket = $2::jsonb, applied = $3::jsonb where id = $1', [id, paket, '{"class_id":null}']);
      const seen: Record<string, unknown> = { own };
      for (const [k, u] of Object.entries({ admin: U.adminA, guruLain: U.guruA2, guruB: U.guruB1, siswa: U.siswaA1, wali: U.waliA1 })) {
        await sw(c, u);
        seen[k] = (await c.query(`select paket->'pertemuan'->0->'pretest'->0->>'kunci' as k from public.lesson_plans where id = $1`, [id])).rows[0]?.k ?? null;
        seen[`${k}Ubah`] = await attempt(c, `update public.lesson_plans set paket = '{"rupa_paket":1,"pertemuan":[]}' where id = $1`, [id]);
      }
      await sw(c, U.guruA1);
      seen.bukanObjek = await attempt(c, `update public.lesson_plans set paket = '[1,2]' where id = $1`, [id]);
      seen.tetap = (await c.query(`select paket->'pertemuan'->0->>'judul' as j from public.lesson_plans where id = $1`, [id])).rows[0].j;
      return seen;
    });
    expect(r).toMatchObject({ own: 1, admin: 'benar', guruLain: null, guruB: null, siswa: null, wali: null, guruLainUbah: 0, guruBUbah: 0, siswaUbah: 0, waliUbah: 0, tetap: 'P1' });
    expect(String(r.adminUbah)).toBe('0');
    expect(String(r.bukanObjek)).toMatch(/check constraint/);
  });
});
