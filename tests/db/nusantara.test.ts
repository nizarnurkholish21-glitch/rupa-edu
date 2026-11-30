// Tahap D: Warna Nusantara bersumber; pencarian Galeri hanya karya tayang publik.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, freshDatabase } from './harness';

let pool: pg.Pool;
beforeAll(async () => { pool = await freshDatabase('rupa_nusantara_test'); await pool.query(readFileSync(join(__dirname, 'fixtures.sql'), 'utf8')); }, 60_000);
afterAll(async () => { await pool?.end(); });

describe('Warna Nusantara', () => {
  it('entri awal terbit, bersumber https, dan bisa dicari pengunjung', async () => {
    const r = await as(pool, null, async (c) => ({
      list: (await c.query(`select slug, source_url from public.public_items where culture_category is not null order by slug`)).rows,
      hit: (await c.query(`select slug from public.search_public_items('batik')`)).rows.map((x) => x.slug),
    }));
    expect(r.list.map((x: { slug: string }) => x.slug)).toEqual(['batik-indonesia', 'keris-indonesia', 'wayang']);
    expect(r.list.every((x: { source_url: string }) => x.source_url.startsWith('https://ich.unesco.org/'))).toBe(true);
    expect(r.hit).toContain('batik-indonesia');
  });
  it('siswa tidak bisa menulis entri; kategori tidak dikenal ditolak', async () => {
    const r = await as(pool, { id: '00000000-0000-0000-0000-0000000000b1' }, async (c) => c.query(`insert into public.public_items (slug, title, summary, kind, source_name, license) values ('x-y', 'X Y', 'ringkasan panjang', 'karya', 's', 'l')`).then(() => 'ok', (e: Error) => e.message));
    expect(r).toMatch(/row-level security|permission/);
    await expect(pool.query(`update public.public_items set culture_category = 'ngawur' where slug = 'wayang'`)).rejects.toThrow(/check/);
  });
  it('pencarian Galeri tidak membocorkan karya yang belum tayang', async () => {
    const r = await as(pool, { id: '00000000-0000-0000-0000-0000000000b1' }, async (c) => {
      await c.query(`insert into public.artworks (title, visibility) values ('Batik Rahasia', 'publik')`);
      await c.query('set local role anon'); await c.query(`select set_config('request.jwt.claims', '{}', true)`);
      return (await c.query(`select * from public.gallery_search('batik')`)).rows;
    });
    expect(r).toEqual([]);
  });
});
