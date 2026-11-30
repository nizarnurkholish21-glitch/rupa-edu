'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { wibInputToIso } from '@/lib/lms/format';
import { extractSubbab, faseOf, generatePlan, romanGrade } from '@/lib/modul/generate';
import { Plan } from '@/lib/modul/types';
import type { FormState } from '@/app/kelas/actions';

async function ctx() {
  const user = await getCurrentUser();
  if (!user) redirect('/masuk');
  return { db: await createServerSupabase(), user };
}
const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const friendly = (m: string) => (/row-level security|permission denied|Hanya guru|Bukan/i.test(m) ? 'Anda tidak berwenang melakukan ini (khusus guru).' : m);

export async function createPlan(_p: FormState, fd: FormData): Promise<FormState> {
  const { db, user } = await ctx();
  const chapterId = z.string().uuid().safeParse(str(fd, 'chapter_id'));
  if (!chapterId.success) return { error: 'Pilih bab buku.' };
  const n = str(fd, 'pertemuan') === '5' ? 5 : 4;
  const jp = Math.min(6, Math.max(1, Number(str(fd, 'jp')) || 1));
  const menit = Math.min(60, Math.max(20, Number(str(fd, 'menit')) || 40));
  const { data: ch } = await db.from('book_chapters').select('id,book_id,title,start_index,end_index').eq('id', chapterId.data).maybeSingle();
  if (!ch) return { error: 'Bab tidak ditemukan atau Anda tidak memiliki akses ke buku ini.' };
  const { data: book } = await db.from('books').select('id,title,publisher,year,grade,semester,subject').eq('id', ch.book_id).maybeSingle();
  const { data: pages } = await db.from('book_pages').select('page_index,printed_label,content').eq('book_id', ch.book_id)
    .gte('page_index', ch.start_index).lte('page_index', Math.min(ch.end_index, ch.start_index + 80)).order('page_index');
  const ps = (pages ?? []) as { page_index: number; printed_label: string | null; content: string }[];
  const lbl = (i: number) => ps.find((p) => p.page_index === i)?.printed_label ?? String(i + 1);
  const school = user.memberships.find((m) => m.role === 'teacher' || m.role === 'school_admin');
  const grade = (book?.grade as number | null) ?? null;
  const plan = generatePlan({
    buku: String(book?.title ?? ''), bab: String(ch.title), halaman: ps.length ? `${lbl(ch.start_index)}–${lbl(ch.end_index)}` : '',
    penerbit: String(book?.publisher ?? ''), tahun: book?.year ? String(book.year) : '', subbab: extractSubbab(ps.map((p) => p.content)),
    pertemuan: n, karya: str(fd, 'karya') || 'gambar', fase: str(fd, 'fase') || faseOf(grade), kelas: str(fd, 'kelas') || romanGrade(grade),
    semester: str(fd, 'semester') || (book?.semester ? String(book.semester) : ''), mapel: String(book?.subject ?? 'Seni Rupa'),
    sekolah: school?.school_name ?? '', penyusun: user.displayName, jp, menit, tahunAjaran: str(fd, 'tahun_ajaran'),
  });
  const { data, error } = await db.from('lesson_plans').insert({ title: `${ch.title} · ${String(book?.title ?? '')}`.slice(0, 200), data: plan, book_id: ch.book_id, chapter_id: ch.id }).select('id').single();
  if (error) return { error: friendly(error.message) };
  redirect(`/guru/modul/${data.id}?ok=baru`);
}

export async function savePlan(id: string, title: string, data: unknown): Promise<{ ok?: string; error?: string }> {
  const { db } = await ctx();
  if (!z.string().uuid().safeParse(id).success) return { error: 'Modul tidak dikenal.' };
  const p = Plan.safeParse(data);
  if (!p.success) return { error: `Isian belum valid: ${p.error.issues[0]?.path.join(' › ')} — ${p.error.issues[0]?.message}` };
  const t = title.trim().slice(0, 200);
  if (t.length < 2) return { error: 'Judul modul wajib diisi.' };
  const { error } = await db.from('lesson_plans').update({ title: t, data: p.data }).eq('id', id);
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/guru/modul/${id}`);
  return { ok: `Tersimpan ${new Date().toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' })} WIB.` };
}

export async function deletePlan(fd: FormData) {
  const { db } = await ctx();
  const id = z.string().uuid().parse(str(fd, 'id'));
  if (str(fd, 'konfirmasi') === 'HAPUS') await db.from('lesson_plans').delete().eq('id', id);
  redirect('/guru/modul');
}

/** Kirim ke kelas sebagai draf: 1 modul pekanan, 1 materi per pertemuan, 1 tugas karya berubrik. Guru meninjau lalu menerbitkan. */
export async function sendPlan(_p: FormState, fd: FormData): Promise<FormState> {
  const { db, user } = await ctx();
  const id = z.string().uuid().safeParse(str(fd, 'id')), cls = z.string().uuid().safeParse(str(fd, 'class_id'));
  if (!id.success || !cls.success) return { error: 'Pilih kelas.' };
  const week = Math.min(60, Math.max(1, Number(str(fd, 'week_no')) || 1));
  const { data: row } = await db.from('lesson_plans').select('id,title,data,book_id,chapter_id').eq('id', id.data).maybeSingle();
  if (!row) return { error: 'Modul tidak ditemukan.' };
  const plan = Plan.safeParse(row.data);
  if (!plan.success) return { error: 'Simpan modul terlebih dahulu.' };
  const p = plan.data;
  let due: string | null = null;
  try { due = wibInputToIso(str(fd, 'due_at')); } catch { return { error: 'Format tenggat tidak valid.' }; }
  const { data: ch } = row.chapter_id ? await db.from('book_chapters').select('start_index').eq('id', row.chapter_id).maybeSingle() : { data: null };
  const { data: mod, error: me } = await db.from('modules').insert({
    class_id: cls.data, week_no: week, title: p.sumber.bab.slice(0, 160) || row.title.slice(0, 160),
    summary: `Tujuan:\n${p.desain.tujuan}\n\nKarya akhir: ${p.karya.judul}`.slice(0, 2000), starts_on: str(fd, 'starts_on') || null,
  }).select('id').single();
  if (me || !mod) return { error: friendly(me?.message ?? 'Gagal membuat modul.') };
  const lessons = p.pertemuan.map((m, i) => ({
    class_id: cls.data, module_id: mod.id, position: i, title: m.judul.slice(0, 160),
    body: [`Tujuan: ${m.tujuan}`, `Yang akan kita lakukan:\n${m.inti.isi}`, m.lkpd ? `Lembar kerja:\n${m.lkpd}` : '', `Bacaan: ${p.sumber.buku}${m.halaman ? `, hlm. ${m.halaman}` : ''}`].filter(Boolean).join('\n\n').slice(0, 20000),
    book_id: row.book_id, chapter_id: row.chapter_id, page_from: ch?.start_index ?? null,
  }));
  const { error: le } = await db.from('lessons').insert(lessons);
  if (le) return { error: friendly(le.message) };
  const total = p.rubrik.reduce((a, r) => a + r.skor_maks, 0);
  const { error: ae } = await db.from('assignments').insert({
    class_id: cls.data, module_id: mod.id, title: p.karya.judul.slice(0, 160), due_at: due, max_points: total, max_images: 5, created_by: user.id,
    instructions: `${p.karya.deskripsi}\n\nAlat dan bahan: ${p.karya.alat_bahan}\n\nKumpulkan foto karya (dan foto proses) serta cerita singkat tentang karyamu.`.slice(0, 8000),
    rubric: p.rubrik.slice(0, 10).map((r) => ({ kriteria: r.kriteria, skor_maks: r.skor_maks, deskripsi: r.sangat_baik })),
  });
  if (ae) return { error: friendly(ae.message) };
  await db.from('lesson_plans').update({ sent_class_id: cls.data, sent_module_id: mod.id, sent_at: new Date().toISOString() }).eq('id', id.data);
  revalidatePath(`/kelas/${cls.data}`);
  redirect(`/kelas/${cls.data}/modul/${mod.id}?ok=dari-modul`);
}
