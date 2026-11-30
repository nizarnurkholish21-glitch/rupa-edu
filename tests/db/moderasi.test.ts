// Tahap B: laporan Galeri (keselamatan anak didahulukan), peninjauan, dan tantangan kreatif.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, freshDatabase } from './harness';

const U = { adminA: { id: '00000000-0000-0000-0000-0000000000a0' }, guruA1: { id: '00000000-0000-0000-0000-0000000000a1' }, guruA2: { id: '00000000-0000-0000-0000-0000000000a2' },
  siswaA1: { id: '00000000-0000-0000-0000-0000000000b1' }, siswaA3: { id: '00000000-0000-0000-0000-0000000000b3' }, waliA1: { id: '00000000-0000-0000-0000-0000000000c1' }, siswaB1: { id: '00000000-0000-0000-0000-0000000000d2' } };
const SCHOOL_A = '10000000-0000-0000-0000-00000000000a';
let pool: pg.Pool;
beforeAll(async () => { pool = await freshDatabase('rupa_moderasi_test'); await pool.query(readFileSync(join(__dirname, 'fixtures.sql'), 'utf8')); }, 60_000);
afterAll(async () => { await pool?.end(); });
type C = pg.PoolClient;
const sw = (c: C, u: { id: string } | null) => u ? c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: u.id, role: 'authenticated' })]).then(() => c.query('set local role authenticated'))
  : c.query(`select set_config('request.jwt.claims', '{}', true)`).then(() => c.query('set local role anon'));
async function attempt(c: C, sql: string, p: unknown[] = []) { await c.query('savepoint s'); try { const r = await c.query(sql, p); await c.query('release savepoint s'); return r.rows; } catch (e) { await c.query('rollback to savepoint s'); return (e as Error).message; } }
async function published(c: C) {
  await sw(c, U.siswaA1);
  const id = (await c.query(`insert into public.artworks (title, visibility, public_credit) values ('Daun', 'publik', 'Kreator A') returning id`)).rows[0].id as string;
  await sw(c, U.guruA1); await c.query('select public.curate_artwork($1, true)', [id]);
  await sw(c, U.waliA1); await c.query('select public.guardian_artwork($1, true)', [id]);
  return id;
}
const isPublic = async (c: C, id: string) => (await c.query('select public.artwork_is_public($1) as p', [id])).rows[0].p as boolean;

describe('Laporan Galeri', () => {
  it('laporan "data pribadi anak" dari pengunjung tanpa login langsung menurunkan karya; guru menerima notifikasi', async () => {
    const r = await as(pool, null, async (c) => {
      const id = await published(c);
      await sw(c, null);
      const res = (await c.query(`select public.report_artwork($1, 'data_pribadi', 'Ada wajah dan nama lengkap') as r`, [id])).rows[0].r;
      const pub = await isPublic(c, id);
      await sw(c, U.guruA1);
      const notif = (await c.query(`select kind from public.notifications where kind = 'moderasi'`)).rows.length;
      const queue = (await c.query('select reports, hidden from public.moderation_queue()')).rows;
      return { res, pub, notif, queue };
    });
    expect(r.res).toBe('terkirim'); expect(r.pub).toBe(false); expect(r.notif).toBe(1);
    expect(r.queue).toEqual([{ reports: '1', hidden: true }]);
  });
  it('alasan lain menurunkan karya setelah 3 laporan; pelapor yang sama tidak dihitung dua kali', async () => {
    const r = await as(pool, null, async (c) => {
      const id = await published(c);
      await sw(c, U.siswaA3); await c.query(`select public.report_artwork($1, 'tidak_pantas')`, [id]);
      const dup = (await c.query(`select public.report_artwork($1, 'tidak_pantas') as r`, [id])).rows[0].r;
      const after1 = await isPublic(c, id);
      await sw(c, null); await c.query(`select public.report_artwork($1, 'hak_cipta')`, [id]); await c.query(`select public.report_artwork($1, 'lainnya')`, [id]);
      return { dup, after1, after3: await isPublic(c, id) };
    });
    expect(r).toEqual({ dup: 'sudah_dilaporkan', after1: true, after3: false });
  });
  it('peninjau bisa menayangkan kembali; penurunan memberi tahu pemilik; guru kelas lain dan siswa tidak berwenang', async () => {
    const r = await as(pool, null, async (c) => {
      const id = await published(c);
      await sw(c, null); await c.query(`select public.report_artwork($1, 'data_pribadi')`, [id]);
      await sw(c, U.guruA2); const lain = await attempt(c, 'select public.resolve_reports($1, true)', [id]);
      await sw(c, U.siswaA3); const siswa = await attempt(c, 'select public.resolve_reports($1, true)', [id]);
      const readReports = await attempt(c, 'select * from public.artwork_reports');
      await sw(c, U.guruA1); await c.query(`select public.resolve_reports($1, true, 'Tidak ada data pribadi')`, [id]);
      const shown = await isPublic(c, id);
      await sw(c, U.adminA); await c.query(`select public.report_artwork($1, 'tidak_pantas')`, [id]); await c.query(`select public.resolve_reports($1, false, 'Melanggar aturan')`, [id]);
      const down = await isPublic(c, id);
      await sw(c, U.siswaA1); const owner = (await c.query(`select title, body from public.notifications where kind = 'moderasi'`)).rows;
      return { lain, siswa, readReports, shown, down, owner };
    });
    expect(String(r.lain)).toMatch(/Tidak berwenang/); expect(String(r.siswa)).toMatch(/Tidak berwenang/);
    expect(r.readReports).toEqual([]); expect(r.shown).toBe(true); expect(r.down).toBe(false);
    expect(r.owner[0].body).toBe('Melanggar aturan');
  });
  it('karya yang tidak tayang tidak bisa dilaporkan (mencegah menebak id)', async () => {
    const r = await as(pool, U.siswaA1, async (c) => {
      const id = (await c.query(`insert into public.artworks (title) values ('Pribadi') returning id`)).rows[0].id;
      await sw(c, null); return attempt(c, `select public.report_artwork($1, 'lainnya')`, [id]);
    });
    expect(String(r)).toMatch(/tidak ditemukan/);
  });
});

describe('Tantangan kreatif', () => {
  it('guru membuat tantangan sekolah; siswa sekolah itu diberi tahu dan bisa ikut dengan karya non-pribadi; sekolah lain tidak', async () => {
    const r = await as(pool, U.guruA1, async (c) => {
      const ch = (await c.query(`insert into public.challenges (school_id, title, brief, ends_on, published) values ($1, 'Tantangan Flora', 'Gambar tanaman di rumahmu', current_date + 7, true) returning id`, [SCHOOL_A])).rows[0].id;
      await sw(c, U.siswaA1);
      const notif = (await c.query(`select 1 from public.notifications where kind = 'tantangan'`)).rows.length;
      const priv = (await c.query(`insert into public.artworks (title) values ('P') returning id`)).rows[0].id;
      const shared = (await c.query(`insert into public.artworks (title, visibility) values ('S', 'sekolah') returning id`)).rows[0].id;
      const e1 = await attempt(c, 'insert into public.challenge_entries (challenge_id, artwork_id) values ($1, $2)', [ch, priv]);
      const e2 = await attempt(c, 'insert into public.challenge_entries (challenge_id, artwork_id) values ($1, $2)', [ch, shared]);
      await sw(c, U.siswaA3); const notMine = await attempt(c, 'insert into public.challenge_entries (challenge_id, artwork_id) values ($1, $2)', [ch, shared]);
      const seen = (await c.query('select 1 from public.challenge_entries where challenge_id = $1', [ch])).rows.length;
      await sw(c, U.siswaB1); const other = (await c.query('select 1 from public.challenges where id = $1', [ch])).rows.length;
      const create = await attempt(c, `insert into public.challenges (school_id, title, ends_on) values ($1, 'X X X', current_date)`, [SCHOOL_A]);
      return { notif, e1, e2, notMine, seen, other, create };
    });
    expect(r.notif).toBe(1); expect(String(r.e1)).toMatch(/visibilitas/i); expect(r.e2).toEqual([]);
    expect(String(r.notMine)).toMatch(/pemilik/); expect(r.seen).toBe(1); expect(r.other).toBe(0);
    expect(String(r.create)).toMatch(/row-level security/);
  });
});
