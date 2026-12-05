import 'server-only';
import { createServerSupabase } from '@/lib/supabase/server';
import type { KaryaPortofolio } from './pdf';

/** Ambil karya pemilik beserta foto & nilai, semuanya lewat sesi pengguna sehingga RLS & Storage yang memutuskan. */
export async function karyaUntukPortofolio(ownerId: string, maksFoto = 8): Promise<KaryaPortofolio[]> {
  const db = await createServerSupabase();
  const { data } = await db.from('artworks').select('title,made_on,technique,materials,description,images,submission_id,created_at')
    .eq('owner_id', ownerId).order('made_on', { ascending: true, nullsFirst: false }).order('created_at');
  const rows = data ?? [];
  const subs = rows.map((r) => r.submission_id).filter(Boolean) as string[];
  const nilai = new Map<string, { score: number; feedback: string }>();
  if (subs.length) {
    const { data: g } = await db.from('grades').select('submission_id,score,feedback').in('submission_id', subs);
    for (const x of g ?? []) nilai.set(x.submission_id, { score: Number(x.score), feedback: x.feedback });
  }
  const out: KaryaPortofolio[] = [];
  for (const r of rows) {
    const foto: Uint8Array[] = [];
    for (const p of (r.images as string[]).slice(0, maksFoto)) {
      const { data: blob } = await db.storage.from('karya').download(p);
      if (blob) foto.push(new Uint8Array(await blob.arrayBuffer()));
    }
    const g = r.submission_id ? nilai.get(r.submission_id) : undefined;
    out.push({ judul: r.title, tanggal: r.made_on, teknik: r.technique, bahan: r.materials, cerita: r.description, foto, nilai: g?.score ?? null, umpanBalik: g?.feedback ?? null });
  }
  return out;
}
