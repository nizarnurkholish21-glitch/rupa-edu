// GERBANG FASE 4b: JEJAK KARYA. Karya siswa pribadi secara bawaan; tayang publik hanya bila
// siswa memilih publik + guru mengkurasi + wali terverifikasi menyetujui. Publik tak pernah melihat identitas siswa.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, freshDatabase } from './harness';

const U = {
  adminA: { id: '00000000-0000-0000-0000-0000000000a0' },
  guruA1: { id: '00000000-0000-0000-0000-0000000000a1' }, // mengampu 7A (siswa A1, A2)
  guruA2: { id: '00000000-0000-0000-0000-0000000000a2' }, // mengampu 8B (siswa A3)
  siswaA1: { id: '00000000-0000-0000-0000-0000000000b1' }, // punya wali
  siswaA2: { id: '00000000-0000-0000-0000-0000000000b2' }, // tanpa wali
  siswaA3: { id: '00000000-0000-0000-0000-0000000000b3' },
  waliA1: { id: '00000000-0000-0000-0000-0000000000c1' },
  guruB1: { id: '00000000-0000-0000-0000-0000000000d1' },
  siswaB1: { id: '00000000-0000-0000-0000-0000000000d2' },
  umum: { id: '00000000-0000-0000-0000-0000000000f1' },
};
const SCHOOL_A = '10000000-0000-0000-0000-00000000000a';
const K7A = '30000000-0000-0000-0000-0000000000a1';

let pool: pg.Pool;
beforeAll(async () => {
  pool = await freshDatabase('rupa_jejak_test');
  await pool.query(readFileSync(join(__dirname, 'fixtures.sql'), 'utf8'));
  await pool.query(`insert into storage.buckets (id, name) values ('karya', 'karya') on conflict do nothing`);
}, 60_000);
afterAll(async () => { await pool?.end(); });

const q = (actor: { id: string } | null, sql: string, params: unknown[] = []) => as(pool, actor, async (c) => (await c.query(sql, params)).rows);

/** Siswa A1 membuat karya, mengajukan publik, guru A1 mengkurasi, wali menyetujui — dalam satu transaksi uji. */
async function publish(c: pg.PoolClient, opts: { curate?: boolean; guardian?: boolean } = {}) {
  const sw = async (id: string) => { await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: id, role: 'authenticated' })]); };
  await sw(U.siswaA1.id);
  await c.query(`insert into public.artworks (title, description, visibility, public_credit) values ('Daun', 'Arsiran pensil 2B', 'publik', 'Kreator Muda A')`);
  const id = (await c.query(`select id from public.artworks where title = 'Daun'`)).rows[0].id as string;
  await c.query(`update public.artworks set images = array['jejak/' || $1 || '/a.jpg'] where id = $1`, [id]);
  if (opts.curate !== false) { await sw(U.guruA1.id); await c.query(`select public.curate_artwork($1, true, 'Bagus')`, [id]); }
  if (opts.guardian !== false) { await sw(U.waliA1.id); await c.query(`select public.guardian_artwork($1, true)`, [id]); }
  return { id, sw };
}

describe('Membuat karya', () => {
  it('karya baru pribadi, milik pembuatnya, sekolah diisi otomatis; kurasi tidak bisa dipalsukan', async () => {
    const r = await as(pool, U.siswaA1, async (c) => {
      const row = (await c.query(`insert into public.artworks (title) values ('Sketsa') returning *`)).rows[0];
      const forged = await c.query(`update public.artworks set curation = 'disetujui' where id = $1`, [row.id]).catch((e: Error) => e.message);
      return { row, forged };
    });
    expect(r.row.owner_id).toBe(U.siswaA1.id);
    expect(r.row.school_id).toBe(SCHOOL_A);
    expect(r.row.visibility).toBe('pribadi');
    expect(String(r.forged)).toMatch(/permission denied/);
  });

  it('tidak bisa membuat karya atas nama orang lain atau memasang foto dari folder lain', async () => {
    await expect(q(U.siswaA1, `insert into public.artworks (title, owner_id) values ('X', $1)`, [U.siswaA2.id])).rejects.toThrow(/permission denied/);
    await expect(as(pool, U.siswaA1, async (c) => {
      const id = (await c.query(`insert into public.artworks (title) values ('Y') returning id`)).rows[0].id;
      await c.query(`update public.artworks set images = array['jejak/90000000-0000-0000-0000-000000000001/curi.jpg'] where id = $1`, [id]);
    })).rejects.toThrow(/Alamat foto/);
  });

  it('tidak bisa menautkan pengumpulan tugas milik siswa lain', async () => {
    const sub = (await pool.query(`
      insert into public.assignments (id, class_id, title, published) values ('60000000-0000-0000-0000-0000000000f1', '${K7A}', 'Tugas uji', true) on conflict do nothing;
      insert into public.submissions (assignment_id, class_id, student_id, body) values ('60000000-0000-0000-0000-0000000000f1', '${K7A}', '${U.siswaA2.id}', 'x') returning id`) as unknown as { rows: { id: string }[] }[])[1]!.rows[0]!.id;
    await expect(q(U.siswaA1, `insert into public.artworks (title, submission_id) values ('Z', $1)`, [sub])).rejects.toThrow(/bukan milik/);
    const ok = await q(U.siswaA2, `insert into public.artworks (title, submission_id) values ('Z', $1) returning id`, [sub]);
    expect(ok).toHaveLength(1);
  });
});

describe('Siapa melihat karya pribadi', () => {
  it('pemilik, wali, guru kelasnya, dan admin sekolah melihat; teman, guru lain, sekolah lain, dan publik tidak', async () => {
    const seen = await as(pool, U.siswaA1, async (c) => {
      const id = (await c.query(`insert into public.artworks (title) values ('Pribadi') returning id`)).rows[0].id as string;
      const out: Record<string, number> = {};
      for (const [k, u] of Object.entries({ owner: U.siswaA1, wali: U.waliA1, guru: U.guruA1, admin: U.adminA, teman: U.siswaA2, guruLain: U.guruA2, guruB: U.guruB1, umum: U.umum })) {
        await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: u.id, role: 'authenticated' })]);
        out[k] = (await c.query('select 1 from public.artworks where id = $1', [id])).rowCount ?? 0;
      }
      await c.query(`set local role anon`); await c.query(`select set_config('request.jwt.claims', '{}', true)`);
      out.anon = (await c.query('select * from public.gallery_item($1)', [id])).rowCount ?? 0;
      return out;
    });
    expect(seen).toEqual({ owner: 1, wali: 1, guru: 1, admin: 1, teman: 0, guruLain: 0, guruB: 0, umum: 0, anon: 0 });
  });

  it('karya "sekolah" terlihat sesama anggota sekolah, tidak oleh sekolah lain', async () => {
    const r = await as(pool, U.siswaA1, async (c) => {
      const id = (await c.query(`insert into public.artworks (title, visibility) values ('Pameran kelas', 'sekolah') returning id`)).rows[0].id as string;
      const see = async (u: { id: string }) => { await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: u.id, role: 'authenticated' })]); return (await c.query('select 1 from public.artworks where id = $1', [id])).rowCount; };
      return { teman: await see(U.siswaA3), guruLain: await see(U.guruA2), sekolahB: await see(U.siswaB1) };
    });
    expect(r).toEqual({ teman: 1, guruLain: 1, sekolahB: 0 });
  });
});

describe('Tayang publik: tiga syarat', () => {
  it('tanpa kurasi guru atau tanpa persetujuan wali, karya tidak tampil di galeri', async () => {
    for (const opts of [{ curate: false }, { guardian: false }]) {
      const n = await as(pool, null, async (c) => {
        await c.query('reset role'); await c.query('set local role authenticated');
        const { id } = await publish(c, opts);
        await c.query('set local role anon'); await c.query(`select set_config('request.jwt.claims', '{}', true)`);
        return (await c.query('select * from public.gallery_item($1)', [id])).rowCount;
      });
      expect(n).toBe(0);
    }
  });

  it('dengan ketiganya, pengunjung tanpa login melihat karya tanpa identitas siswa, dan bisa membaca fotonya', async () => {
    const r = await as(pool, null, async (c) => {
      await c.query('set local role authenticated');
      const { id, sw } = await publish(c);
      await sw(U.siswaA1.id);
      await c.query(`insert into storage.objects (bucket_id, name) values ('karya', 'jejak/' || $1 || '/a.jpg')`, [id]);
      await c.query('set local role anon'); await c.query(`select set_config('request.jwt.claims', '{}', true)`);
      const item = (await c.query('select * from public.gallery_item($1)', [id])).rows[0];
      const list = (await c.query('select id from public.gallery_list()')).rows;
      const foto = (await c.query(`select name from storage.objects where name like 'jejak/%'`)).rows;
      const direct = await c.query('select * from public.artworks').catch((e: Error) => e.message);
      return { item, list, foto, direct, id };
    });
    expect(r.item.title).toBe('Daun');
    expect(r.item.credit).toBe('Kreator Muda A');
    expect(Object.keys(r.item)).not.toContain('owner_id');
    expect(Object.keys(r.item)).not.toContain('school_id');
    expect(r.list.map((x: { id: string }) => x.id)).toContain(r.id);
    expect(r.foto).toHaveLength(1);
    expect(String(r.direct)).toMatch(/permission denied/);
  });

  it('mengubah isi karya yang sudah tayang menurunkannya sampai ditinjau ulang', async () => {
    const r = await as(pool, null, async (c) => {
      await c.query('set local role authenticated');
      const { id, sw } = await publish(c);
      await sw(U.siswaA1.id);
      await c.query(`update public.artworks set title = 'Daun (revisi)' where id = $1`, [id]);
      return (await c.query('select curation, guardian_ok_at, published_at from public.artworks where id = $1', [id])).rows[0];
    });
    expect(r).toEqual({ curation: 'menunggu', guardian_ok_at: null, published_at: null });
  });

  it('wali bisa mencabut; pencabutan tercatat sebagai baris persetujuan baru', async () => {
    const r = await as(pool, null, async (c) => {
      await c.query('set local role authenticated');
      const { id, sw } = await publish(c);
      await sw(U.waliA1.id);
      await c.query('select public.guardian_artwork($1, false)', [id]);
      const pub = (await c.query('select public.artwork_is_public($1) as p', [id])).rows[0].p;
      const log = (await c.query(`select granted from public.consent_records where note = 'karya:' || $1 order by created_at`, [id])).rows.map((x) => x.granted);
      return { pub, log };
    });
    expect(r.pub).toBe(false);
    expect(r.log).toEqual([true, false]);
  });

  it('hanya guru siswa itu/admin sekolah yang mengkurasi; hanya wali terverifikasi yang menyetujui', async () => {
    const r = await as(pool, null, async (c) => {
      await c.query('set local role authenticated');
      const { id, sw } = await publish(c, { curate: false, guardian: false });
      const tryAs = async (u: { id: string }, sql: string) => { await sw(u.id); await c.query('savepoint s'); try { await c.query(sql, [id]); await c.query('release savepoint s'); return 'ok'; } catch (e) { await c.query('rollback to savepoint s'); return (e as Error).message; } };
      return {
        guruLain: await tryAs(U.guruA2, 'select public.curate_artwork($1, true)'),
        guruB: await tryAs(U.guruB1, 'select public.curate_artwork($1, true)'),
        pemilik: await tryAs(U.siswaA1, 'select public.guardian_artwork($1, true)'),
        guruSebagaiWali: await tryAs(U.guruA1, 'select public.guardian_artwork($1, true)'),
        admin: await tryAs(U.adminA, 'select public.curate_artwork($1, false, $$Perlu foto lebih jelas$$)'),
      };
    });
    expect(r.guruLain).toMatch(/Tidak berwenang/);
    expect(r.guruB).toMatch(/Tidak berwenang/);
    expect(r.pemilik).toMatch(/wali terverifikasi/);
    expect(r.guruSebagaiWali).toMatch(/wali terverifikasi/);
    expect(r.admin).toBe('ok');
  });

  it('antrean kurasi hanya berisi karya yang bisa dikurasi guru itu', async () => {
    const r = await as(pool, null, async (c) => {
      await c.query('set local role authenticated');
      const { sw } = await publish(c, { curate: false, guardian: false });
      await sw(U.guruA1.id); const a1 = (await c.query('select owner_name from public.curation_queue()')).rows;
      await sw(U.guruA2.id); const a2 = (await c.query('select owner_name from public.curation_queue()')).rows;
      return { a1, a2 };
    });
    expect(r.a1).toEqual([{ owner_name: 'Siswa A-1' }]);
    expect(r.a2).toEqual([]);
  });

  it('siswa tanpa wali terhubung tidak bisa tayang publik walau sudah dikurasi', async () => {
    const pub = await as(pool, U.siswaA2, async (c) => {
      const id = (await c.query(`insert into public.artworks (title, visibility) values ('Tanpa wali', 'publik') returning id`)).rows[0].id;
      await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: U.guruA1.id, role: 'authenticated' })]);
      await c.query('select public.curate_artwork($1, true)', [id]);
      return (await c.query('select public.artwork_is_public($1) as p', [id])).rows[0].p;
    });
    expect(pub).toBe(false);
  });
});

describe('Komentar, pameran, kode wali', () => {
  it('komentar hanya di lingkar pribadi (pemilik, wali, guru)', async () => {
    const r = await as(pool, U.siswaA1, async (c) => {
      const id = (await c.query(`insert into public.artworks (title, visibility) values ('K', 'sekolah') returning id`)).rows[0].id as string;
      const tryAs = async (u: { id: string }) => { await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: u.id, role: 'authenticated' })]); await c.query('savepoint s'); try { await c.query(`insert into public.artwork_comments (artwork_id, body) values ($1, 'Mantap')`, [id]); await c.query('release savepoint s'); return 'ok'; } catch { await c.query('rollback to savepoint s'); return 'tolak'; } };
      return { guru: await tryAs(U.guruA1), wali: await tryAs(U.waliA1), teman: await tryAs(U.siswaA3) };
    });
    expect(r).toEqual({ guru: 'ok', wali: 'ok', teman: 'tolak' });
  });

  it('pameran publik hanya menampilkan karya yang memenuhi syarat publik', async () => {
    const r = await as(pool, null, async (c) => {
      await c.query('set local role authenticated');
      const { id, sw } = await publish(c);
      await sw(U.siswaA3.id);
      const other = (await c.query(`insert into public.artworks (title, visibility) values ('Hanya sekolah', 'sekolah') returning id`)).rows[0].id;
      const priv = (await c.query(`insert into public.artworks (title) values ('Rahasia') returning id`)).rows[0].id;
      await sw(U.guruA1.id);
      const ex = (await c.query(`insert into public.exhibitions (school_id, title, visibility, published) values ($1, 'Pameran Daun', 'publik', true) returning id`, [SCHOOL_A])).rows[0].id;
      await c.query('insert into public.exhibition_items (exhibition_id, artwork_id) values ($1, $2), ($1, $3)', [ex, id, other]);
      await c.query('savepoint s');
      const privErr = await c.query('insert into public.exhibition_items (exhibition_id, artwork_id) values ($1, $2)', [ex, priv]).then(() => 'ok', (e: Error) => e.message);
      await c.query('rollback to savepoint s');
      await c.query('set local role anon'); await c.query(`select set_config('request.jwt.claims', '{}', true)`);
      const shown = (await c.query('select title from public.public_exhibition($1)', [ex])).rows.map((x) => x.title);
      return { shown, privErr };
    });
    expect(r.shown).toEqual(['Daun']);
    expect(r.privErr).not.toBe('ok');
  });

  it('kode wali: dibuat guru kelas, dipakai sekali oleh orang tua, menautkan wali terverifikasi', async () => {
    const r = await as(pool, U.guruA1, async (c) => {
      const code = (await c.query('select invite_code from public.create_guardian_invite($1, $2)', [K7A, U.siswaA2.id])).rows[0].invite_code as string;
      const sw = async (id: string) => c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: id, role: 'authenticated' })]);
      await sw(U.umum.id);
      const kind = (await c.query('select public.join_with_code($1) as j', [code])).rows[0].j.kind;
      const kids = (await c.query('select display_name from public.my_children()')).rows.map((x) => x.display_name);
      await sw(U.siswaB1.id);
      await c.query('savepoint s');
      const reuse = await c.query('select public.join_with_code($1)', [code]).then(() => 'ok', (e: Error) => e.message);
      await c.query('rollback to savepoint s');
      await sw(U.guruA2.id);
      const notMine = await c.query('select * from public.create_guardian_invite($1, $2)', [K7A, U.siswaA2.id]).then(() => 'ok', (e: Error) => e.message);
      return { kind, kids, reuse, notMine };
    });
    expect(r.kind).toBe('wali');
    expect(r.kids).toEqual(['Siswa A-2']);
    expect(r.reuse).toMatch(/sudah dipakai/);
    expect(r.notMine).toMatch(/Tidak berwenang/);
  });

  it('tabel kode wali tidak bisa dibaca langsung', async () => {
    await expect(q(U.guruA1, 'select * from public.guardian_invites')).rejects.toThrow(/permission denied/);
  });
});
