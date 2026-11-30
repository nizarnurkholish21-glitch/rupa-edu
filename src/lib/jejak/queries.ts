import 'server-only';
import { createServerSupabase } from '@/lib/supabase/server';
import type { Artwork, PublicArtwork } from './types';

const COLS = 'id,owner_id,school_id,title,description,technique,materials,made_on,images,submission_id,visibility,public_credit,curation,curation_note,curated_at,guardian_ok_at,published_at,hidden_at,hidden_reason,created_at,updated_at';

export async function myArtworks(userId: string): Promise<Artwork[]> {
  const db = await createServerSupabase();
  const { data } = await db.from('artworks').select(COLS).eq('owner_id', userId).order('created_at', { ascending: false });
  return (data ?? []) as Artwork[];
}
export async function getArtwork(id: string): Promise<Artwork | null> {
  const db = await createServerSupabase();
  const { data } = await db.from('artworks').select(COLS).eq('id', id).maybeSingle();
  return (data as Artwork | null) ?? null;
}
export async function artworksOf(ownerIds: string[]): Promise<Artwork[]> {
  if (!ownerIds.length) return [];
  const db = await createServerSupabase();
  const { data } = await db.from('artworks').select(COLS).in('owner_id', ownerIds).order('created_at', { ascending: false });
  return (data ?? []) as Artwork[];
}
export async function schoolArtworks(schoolIds: string[], excludeOwner: string): Promise<Artwork[]> {
  if (!schoolIds.length) return [];
  const db = await createServerSupabase();
  const { data } = await db.from('artworks').select(COLS).in('school_id', schoolIds).in('visibility', ['sekolah', 'publik'])
    .neq('owner_id', excludeOwner).order('created_at', { ascending: false }).limit(60);
  return (data ?? []) as Artwork[];
}
export async function ownerName(id: string): Promise<string | null> {
  const db = await createServerSupabase();
  const { data } = await db.rpc('artwork_owner_name', { p_id: id });
  return (data as string | null) ?? null;
}
export async function myChildren(): Promise<{ student_id: string; display_name: string; school_name: string }[]> {
  const db = await createServerSupabase();
  const { data } = await db.rpc('my_children');
  return (data ?? []) as { student_id: string; display_name: string; school_name: string }[];
}
export async function curationQueue(): Promise<{ id: string; title: string; owner_name: string; images: string[]; guardian_ok: boolean; updated_at: string }[]> {
  const db = await createServerSupabase();
  const { data } = await db.rpc('curation_queue');
  return (data ?? []) as { id: string; title: string; owner_name: string; images: string[]; guardian_ok: boolean; updated_at: string }[];
}
export async function comments(artworkId: string) {
  const db = await createServerSupabase();
  const { data } = await db.from('artwork_comments').select('id,author_id,body,created_at').eq('artwork_id', artworkId).order('created_at');
  const rows = (data ?? []) as { id: string; author_id: string; body: string; created_at: string }[];
  const ids = [...new Set(rows.map((r) => r.author_id))];
  const { data: ps } = ids.length ? await db.from('profiles').select('id,display_name').in('id', ids) : { data: [] };
  const name = new Map((ps ?? []).map((p) => [p.id as string, p.display_name as string]));
  return rows.map((r) => ({ ...r, author: name.get(r.author_id) ?? 'Pengguna' }));
}
export async function isStudent(userId: string): Promise<boolean> {
  const db = await createServerSupabase();
  const { data } = await db.rpc('is_student_anywhere', { p_user: userId });
  return Boolean(data);
}

/** URL sementara (1 jam) untuk foto. Berlaku juga untuk pengunjung tanpa login bila karyanya publik (RLS Storage). */
export async function imageUrls(paths: string[]): Promise<Map<string, string>> {
  if (!paths.length) return new Map();
  const db = await createServerSupabase();
  const { data } = await db.storage.from('karya').createSignedUrls(paths, 3600);
  return new Map((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path as string, d.signedUrl as string]));
}

export async function galleryList(limit = 24, offset = 0): Promise<PublicArtwork[]> {
  const db = await createServerSupabase();
  const { data } = await db.rpc('gallery_list', { p_limit: limit, p_offset: offset });
  return (data ?? []) as PublicArtwork[];
}
export async function galleryItem(id: string): Promise<PublicArtwork | null> {
  const db = await createServerSupabase();
  const { data } = await db.rpc('gallery_item', { p_id: id });
  return ((data ?? []) as PublicArtwork[])[0] ?? null;
}
export async function publicExhibitions(): Promise<{ id: string; title: string; description: string; artworks: number; cover: string | null }[]> {
  const db = await createServerSupabase();
  const { data } = await db.rpc('public_exhibitions');
  return (data ?? []) as { id: string; title: string; description: string; artworks: number; cover: string | null }[];
}
export async function publicExhibition(id: string) {
  const db = await createServerSupabase();
  const { data } = await db.rpc('public_exhibition', { p_id: id });
  return (data ?? []) as { exhibition_title: string; exhibition_description: string; id: string; title: string; technique: string; images: string[]; credit: string }[];
}
