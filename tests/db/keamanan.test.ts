// Tahap A: audit hak akses menyeluruh + 2FA untuk pengelola.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, freshDatabase } from './harness';

const U = { adminA: { id: '00000000-0000-0000-0000-0000000000a0' }, guruA1: { id: '00000000-0000-0000-0000-0000000000a1' } };
const SCHOOL_A = '10000000-0000-0000-0000-00000000000a';
let pool: pg.Pool;
beforeAll(async () => { pool = await freshDatabase('rupa_keamanan_test'); await pool.query(readFileSync(join(__dirname, 'fixtures.sql'), 'utf8')); }, 60_000);
afterAll(async () => { await pool?.end(); });

describe('Audit hak akses menyeluruh', () => {
  it('SEMUA tabel di skema public memakai RLS', async () => {
    const r = await pool.query(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`);
    expect(r.rows.map((x) => x.relname)).toEqual([]);
  });
  it('pengunjung tanpa login (anon) tidak punya hak tulis di tabel mana pun', async () => {
    const r = await pool.query(`select distinct table_name, privilege_type from information_schema.role_table_grants where grantee = 'anon' and table_schema = 'public' and privilege_type <> 'SELECT'`);
    expect(r.rows).toEqual([]);
  });
  it('anon hanya boleh membaca tabel konten publik yang terdaftar', async () => {
    const r = await pool.query(`select distinct table_name from information_schema.role_table_grants where grantee = 'anon' and table_schema = 'public' order by 1`);
    const allowed = new Set(['content_items', 'content_sources', 'topics', 'content_topics', 'books', 'book_chapters', 'book_pages', 'book_chunks', 'schools', 'public_items']);
    expect(r.rows.map((x) => x.table_name).filter((t: string) => !allowed.has(t))).toEqual([]);
  });
  it('setiap fungsi security definer memakai search_path kosong (anti pembajakan)', async () => {
    const r = await pool.query(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef and (p.proconfig is null or not exists (select 1 from unnest(p.proconfig) c where c in ('search_path=""', 'search_path=')))`);
    expect(r.rows.map((x) => x.proname)).toEqual([]);
  });
});

describe('Verifikasi dua langkah (2FA) pengelola', () => {
  it('tanpa 2FA terdaftar, kewenangan berjalan seperti biasa', async () => {
    const r = await as(pool, U.adminA, async (c) => (await c.query(`select public.has_school_role($1, array['school_admin']::public.app_role[]) as ok`, [SCHOOL_A])).rows[0].ok);
    expect(r).toBe(true);
  });
  it('setelah 2FA aktif: sesi kata sandi saja (aal1) kehilangan kewenangan admin; sesi aal2 mendapatkannya; peran guru tidak terpengaruh', async () => {
    await pool.query(`insert into auth.mfa_factors (user_id, status) values ($1, 'verified'), ($2, 'verified')`, [U.adminA.id, U.guruA1.id]);
    const run = (u: { id: string }, aal: string, sql: string) => as(pool, null, async (c) => {
      await c.query('set local role authenticated');
      await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: u.id, role: 'authenticated', aal })]);
      return (await c.query(sql, [SCHOOL_A])).rows[0];
    });
    expect((await run(U.adminA, 'aal1', `select public.has_school_role($1, array['school_admin']::public.app_role[]) as ok`)).ok).toBe(false);
    expect((await run(U.adminA, 'aal2', `select public.has_school_role($1, array['school_admin']::public.app_role[]) as ok`)).ok).toBe(true);
    expect((await run(U.guruA1, 'aal1', `select public.has_school_role($1, array['teacher']::public.app_role[]) as ok`)).ok).toBe(true);
    expect((await run(U.adminA, 'aal1', `select public.my_security() as s, $1::text as x`)).s).toMatchObject({ mfa: true, aal: 'aal1', manager: true });
  });
});
