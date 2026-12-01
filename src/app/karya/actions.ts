'use server';
// Aksi Jejak Karya. Validasi masukan di sini; siapa boleh apa ditegakkan database (RLS + fungsi teraudit).
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import type { FormState } from '@/app/kelas/actions';

async function ctx() {
  const user = await getCurrentUser();
  if (!user) redirect('/masuk');
  return { db: await createServerSupabase(), user };
}
const uuid = z.string().uuid();
const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const friendly = (msg: string) =>
  /row-level security|permission denied|Tidak berwenang/i.test(msg) ? 'Anda tidak berwenang melakukan ini.' : msg.replace(/^.*?ERROR:\s*/, '');

const Fields = z.object({
  title: z.string().trim().min(1, 'Judul wajib diisi.').max(120),
  description: z.string().trim().max(4000),
  technique: z.string().trim().max(120),
  materials: z.string().trim().max(200),
  made_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  visibility: z.enum(['pribadi', 'sekolah', 'publik']),
  public_credit: z.string().trim().min(1, 'Nama tampilan di galeri wajib diisi.').max(60),
});
export type ArtworkFields = z.input<typeof Fields>;

export async function createArtwork(input: ArtworkFields): Promise<{ id?: string; error?: string }> {
  const { db } = await ctx();
  const p = Fields.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? 'Isian tidak valid.' };
  const { data, error } = await db.from('artworks').insert(p.data).select('id').single();
  if (error) return { error: friendly(error.message) };
  return { id: data.id as string };
}

export async function updateArtwork(id: string, input: ArtworkFields, images: string[]): Promise<{ error?: string; ok?: string }> {
  const { db } = await ctx();
  const p = Fields.safeParse(input);
  if (!uuid.safeParse(id).success || !p.success) return { error: p.success ? 'Karya tidak dikenal.' : p.error.issues[0]?.message };
  if (images.length > 8 || images.some((x) => !x.startsWith(`jejak/${id}/`))) return { error: 'Foto tidak valid.' };
  const { error } = await db.from('artworks').update({ ...p.data, images }).eq('id', id);
  if (error) return { error: friendly(error.message) };
  revalidatePath('/karya'); revalidatePath(`/karya/${id}`);
  return { ok: 'Tersimpan.' };
}

export async function deleteArtwork(fd: FormData) {
  const { db } = await ctx();
  const id = uuid.parse(str(fd, 'id'));
  if (str(fd, 'konfirmasi') !== 'HAPUS') redirect(`/karya/${id}?galat=konfirmasi`);
  const { data } = await db.from('artworks').select('images').eq('id', id).maybeSingle();
  const { error } = await db.from('artworks').delete().eq('id', id);
  if (error) redirect(`/karya/${id}?galat=hapus`);
  const imgs = (data?.images ?? []) as string[];
  if (imgs.length) await db.storage.from('karya').remove(imgs);
  revalidatePath('/karya');
  redirect('/karya?ok=dihapus');
}

export async function curate(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const id = uuid.safeParse(str(fd, 'id'));
  if (!id.success) return { error: 'Karya tidak dikenal.' };
  const ok = str(fd, 'keputusan') === 'setuju';
  const note = str(fd, 'catatan').slice(0, 500);
  if (!ok && !note) return { error: 'Tulis alasan singkat agar siswa tahu apa yang perlu diperbaiki.' };
  const { error } = await db.rpc('curate_artwork', { p_id: id.data, p_ok: ok, p_note: note || null });
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/karya/${id.data}`); revalidatePath('/karya/kurasi');
  return { ok: ok ? 'Disetujui untuk galeri.' : 'Dikembalikan ke siswa dengan catatan.' };
}

export async function guardianDecision(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const id = uuid.safeParse(str(fd, 'id'));
  if (!id.success) return { error: 'Karya tidak dikenal.' };
  const ok = str(fd, 'keputusan') === 'setuju';
  const { error } = await db.rpc('guardian_artwork', { p_id: id.data, p_ok: ok });
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/karya/${id.data}`); revalidatePath('/karya');
  return { ok: ok ? 'Persetujuan tersimpan. Karya tayang setelah dikurasi guru.' : 'Persetujuan dicabut. Karya tidak tampil di galeri.' };
}

export async function addComment(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const id = uuid.safeParse(str(fd, 'id'));
  const body = str(fd, 'isi');
  if (!id.success || !body) return { error: 'Tulis komentar terlebih dahulu.' };
  const { error } = await db.from('artwork_comments').insert({ artwork_id: id.data, body: body.slice(0, 2000) });
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/karya/${id.data}`);
  return { ok: 'Komentar terkirim.' };
}

/** Salin pengumpulan tugas (teks + foto) menjadi karya di Jejak Karya. */
export async function fromSubmission(fd: FormData) {
  const { db } = await ctx();
  const sid = uuid.parse(str(fd, 'submission_id'));
  const { data: s } = await db.from('submissions').select('id,assignment_id,body,images,submitted_at').eq('id', sid).maybeSingle();
  if (!s) redirect('/karya?galat=salin');
  const { data: a } = await db.from('assignments').select('title').eq('id', s.assignment_id).maybeSingle();
  const { data: art, error } = await db.from('artworks').insert({
    title: String(a?.title ?? 'Karya dari tugas').slice(0, 120), description: String(s.body ?? '').slice(0, 4000),
    submission_id: sid, made_on: String(s.submitted_at).slice(0, 10),
  }).select('id').single();
  if (error || !art) redirect('/karya?galat=salin');
  const copied: string[] = [];
  for (const [i, src] of ((s.images ?? []) as string[]).slice(0, 8).entries()) {
    const dst = `jejak/${art.id}/${i + 1}-${crypto.randomUUID().slice(0, 8)}.jpg`;
    const { error: ce } = await db.storage.from('karya').copy(src, dst);
    if (!ce) copied.push(dst);
  }
  if (copied.length) await db.from('artworks').update({ images: copied }).eq('id', art.id);
  revalidatePath('/karya');
  redirect(`/karya/${art.id}/ubah?ok=salin`);
}

// ---------------------------------------------------------------- pameran
export async function createExhibition(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const school = uuid.safeParse(str(fd, 'school_id'));
  const title = str(fd, 'title');
  if (!school.success || title.length < 2) return { error: 'Isi judul pameran.' };
  const { data, error } = await db.from('exhibitions').insert({
    school_id: school.data, title: title.slice(0, 120), description: str(fd, 'description').slice(0, 2000),
    visibility: str(fd, 'visibility') === 'publik' ? 'publik' : 'sekolah',
  }).select('id').single();
  if (error) return { error: friendly(error.message) };
  redirect(`/karya/pameran/${data.id}?ok=baru`);
}

export async function updateExhibition(fd: FormData) {
  const { db } = await ctx();
  const id = uuid.parse(str(fd, 'id'));
  const patch: Record<string, unknown> = {};
  if (fd.has('published')) patch.published = str(fd, 'published') === '1';
  if (fd.has('visibility')) patch.visibility = str(fd, 'visibility') === 'publik' ? 'publik' : 'sekolah';
  await db.from('exhibitions').update(patch).eq('id', id);
  revalidatePath(`/karya/pameran/${id}`);
  redirect(`/karya/pameran/${id}`);
}

export async function exhibitionItem(fd: FormData) {
  const { db } = await ctx();
  const ex = uuid.parse(str(fd, 'exhibition_id'));
  const art = uuid.parse(str(fd, 'artwork_id'));
  if (str(fd, 'op') === 'hapus') await db.from('exhibition_items').delete().eq('exhibition_id', ex).eq('artwork_id', art);
  else {
    const { error } = await db.from('exhibition_items').insert({ exhibition_id: ex, artwork_id: art });
    if (error) redirect(`/karya/pameran/${ex}?galat=${encodeURIComponent(friendly(error.message))}`);
  }
  revalidatePath(`/karya/pameran/${ex}`);
  redirect(`/karya/pameran/${ex}`);
}

export async function deleteExhibition(fd: FormData) {
  const { db } = await ctx();
  const id = uuid.parse(str(fd, 'id'));
  await db.from('exhibitions').delete().eq('id', id);
  redirect('/karya/pameran');
}

// ---------------------------------------------------------------- laporan & moderasi
const REASONS = ['data_pribadi', 'hak_cipta', 'tidak_pantas', 'lainnya'] as const;
export async function reportArtwork(_p: FormState, fd: FormData): Promise<FormState> {
  const db = await createServerSupabase();
  const id = uuid.safeParse(str(fd, 'id'));
  const reason = z.enum(REASONS).safeParse(str(fd, 'alasan'));
  if (!id.success || !reason.success) return { error: 'Pilih alasan laporan.' };
  const { data, error } = await db.rpc('report_artwork', { p_id: id.data, p_reason: reason.data, p_note: str(fd, 'catatan').slice(0, 1000) });
  if (error) return { error: 'Laporan belum terkirim. Coba lagi.' };
  if (data === 'sudah_dilaporkan') return { ok: 'Anda sudah melaporkan karya ini. Terima kasih, laporan sedang ditinjau.' };
  return { ok: reason.data === 'data_pribadi' ? 'Terima kasih. Karya langsung disembunyikan dari Galeri sampai ditinjau guru/moderator.' : 'Terima kasih. Laporan Anda akan ditinjau guru/moderator.' };
}

export async function resolveReports(fd: FormData) {
  const { db } = await ctx();
  const id = uuid.parse(str(fd, 'id'));
  await db.rpc('resolve_reports', { p_artwork: id, p_show: str(fd, 'keputusan') === 'tayang', p_note: str(fd, 'catatan').slice(0, 500) || null });
  revalidatePath('/karya/moderasi');
  redirect('/karya/moderasi?ok=1');
}

// ---------------------------------------------------------------- tantangan
export async function createChallenge(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const school = str(fd, 'school_id');
  const title = str(fd, 'title'), ends = str(fd, 'ends_on');
  if (title.length < 3 || !/^\d{4}-\d{2}-\d{2}$/.test(ends)) return { error: 'Isi judul dan tanggal selesai.' };
  const { data, error } = await db.from('challenges').insert({
    school_id: school === 'platform' ? null : uuid.parse(school), title: title.slice(0, 120), brief: str(fd, 'brief').slice(0, 4000),
    starts_on: str(fd, 'starts_on') || undefined, ends_on: ends, published: str(fd, 'published') === '1',
  }).select('id').single();
  if (error) return { error: friendly(error.message) };
  redirect(`/karya/tantangan/${data.id}`);
}
export async function toggleChallenge(fd: FormData) {
  const { db } = await ctx();
  const id = uuid.parse(str(fd, 'id'));
  await db.from('challenges').update({ published: str(fd, 'published') === '1' }).eq('id', id);
  revalidatePath(`/karya/tantangan/${id}`);
  redirect(`/karya/tantangan/${id}`);
}
export async function joinChallenge(fd: FormData) {
  const { db } = await ctx();
  const ch = uuid.parse(str(fd, 'challenge_id'));
  const art = uuid.parse(str(fd, 'artwork_id'));
  const op = str(fd, 'op');
  const { error } = op === 'keluar' ? await db.from('challenge_entries').delete().eq('challenge_id', ch).eq('artwork_id', art)
    : await db.from('challenge_entries').insert({ challenge_id: ch, artwork_id: art });
  redirect(`/karya/tantangan/${ch}${error ? `?galat=${encodeURIComponent(friendly(error.message))}` : ''}`);
}
