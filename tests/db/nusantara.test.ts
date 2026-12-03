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
    const slugs = r.list.map((x: { slug: string }) => x.slug);
    expect(slugs).toEqual(expect.arrayContaining(['batik-indonesia', 'keris-indonesia', 'wayang', 'ulos-batak', 'noken', 'tongkonan-passura']));
    expect(r.list.length).toBeGreaterThanOrEqual(75);
    expect(r.list.every((x: { source_url: string }) => x.source_url.startsWith('https://'))).toBe(true);
    expect(r.hit).toContain('batik-indonesia');
  });
  it('isi mencakup 38 provinsi dan 8 kategori; setiap entri punya ringkasan, isi, dan lisensi', async () => {
    const PROV = ['Aceh', 'Sumatera Utara', 'Sumatera Barat', 'Riau', 'Kepulauan Riau', 'Jambi', 'Sumatera Selatan', 'Kepulauan Bangka Belitung', 'Bengkulu', 'Lampung', 'DKI Jakarta', 'Jawa Barat', 'Banten', 'Jawa Tengah', 'DI Yogyakarta', 'Jawa Timur', 'Bali', 'Nusa Tenggara Barat', 'Nusa Tenggara Timur', 'Kalimantan Barat', 'Kalimantan Tengah', 'Kalimantan Selatan', 'Kalimantan Timur', 'Kalimantan Utara', 'Sulawesi Utara', 'Gorontalo', 'Sulawesi Tengah', 'Sulawesi Barat', 'Sulawesi Selatan', 'Sulawesi Tenggara', 'Maluku', 'Maluku Utara', 'Papua', 'Papua Barat', 'Papua Barat Daya', 'Papua Tengah', 'Papua Pegunungan', 'Papua Selatan'];
    const r = await as(pool, null, async (c) => (await c.query(`select region, culture_category, length(body) as b, license, is_demo from public.public_items where culture_category is not null`)).rows);
    const regions = new Set(r.map((x: { region: string }) => x.region));
    expect(PROV.filter((p) => !regions.has(p))).toEqual([]);
    expect([...regions].filter((x) => !PROV.includes(x as string) && x !== 'Nasional')).toEqual([]);
    expect(new Set(r.map((x: { culture_category: string }) => x.culture_category)).size).toBe(8);
    expect(r.every((x: { b: number; license: string; is_demo: boolean }) => x.b > 80 && x.license.length > 10 && x.is_demo === false)).toBe(true);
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
  it('foto: hanya dari Wikimedia Commons dan wajib lengkap (halaman, pembuat, lisensi, teks alternatif)', async () => {
    const u = (set: string) => pool.query(`update public.public_items set ${set} where slug = 'wayang'`).then(() => 'ok', (e: Error) => e.message);
    const url = `image_url = 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Contoh.jpg'`;
    expect(await u(url)).toMatch(/image_lengkap/);
    expect(await u(`image_url = 'https://contoh.com/a.jpg', image_page = 'https://commons.wikimedia.org/wiki/File:A.jpg', image_author = 'X', image_license = 'CC BY-SA 4.0', image_alt = 'Wayang kulit'`)).toMatch(/check/);
    expect(await u(`${url}, image_page = 'https://commons.wikimedia.org/wiki/File:A.jpg', image_author = 'X', image_license = 'Hak cipta', image_alt = 'Wayang kulit'`)).toMatch(/check/);
    expect(await u(`${url}, image_page = 'https://commons.wikimedia.org/wiki/File:A.jpg', image_author = 'X', image_license = 'CC BY-SA 4.0', image_alt = 'Wayang kulit'`)).toBe('ok');
    await pool.query(`update public.public_items set image_url = null, image_page = null, image_author = null, image_license = null, image_alt = null where slug = 'wayang'`);
  });
});
