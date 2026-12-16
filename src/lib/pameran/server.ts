import 'server-only';
// Memuat pengajuan pameran beserta karya dan tautan foto bertanda tangan (wadah privat).
import type { SupabaseClient } from '@supabase/supabase-js';
import type { KaryaPameran, Pameran } from './types';

export interface KaryaDenganFoto extends KaryaPameran { thumb: string | null; fotoUrl: string[] }

async function tandatangani(db: SupabaseClient, wadah: string, paths: string[]): Promise<Map<string, string>> {
  const m = new Map<string, string>();
  if (!paths.length) return m;
  const { data } = await db.storage.from(wadah).createSignedUrls(paths, 3600);
  for (const d of data ?? []) if (d.path && d.signedUrl) m.set(d.path, d.signedUrl);
  return m;
}

export async function muatPengajuan(db: SupabaseClient, id: string): Promise<{ pameran: Pameran; karya: KaryaDenganFoto[] } | null> {
  const { data: p } = await db.from('pameran_3d').select('*').eq('id', id).maybeSingle();
  if (!p) return null;
  const { data: k } = await db.from('pameran_3d_karya').select('*, artworks(images)').eq('pameran_id', id).order('urutan').order('created_at');
  const rows = (k ?? []) as (KaryaPameran & { artworks: { images: string[] } | null })[];
  const unggah = rows.flatMap((r) => r.foto);
  const jejak = rows.flatMap((r) => r.artworks?.images ?? []);
  const [a, b] = await Promise.all([tandatangani(db, 'pameran3d', unggah), tandatangani(db, 'karya', jejak)]);
  const karya = rows.map(({ artworks, ...r }) => {
    const fotoUrl = r.sumber === 'jejak' ? (artworks?.images ?? []).map((x) => b.get(x)).filter((x): x is string => Boolean(x))
      : r.foto.map((x) => a.get(x)).filter((x): x is string => Boolean(x));
    return { ...r, lebar_cm: Number(r.lebar_cm), tinggi_cm: Number(r.tinggi_cm), dalam_cm: r.dalam_cm == null ? null : Number(r.dalam_cm), fotoUrl, thumb: fotoUrl[0] ?? null };
  });
  return { pameran: p as Pameran, karya };
}
