'use server';
// Aksi LMS. Masukan divalidasi di sini; hak akses ditegakkan database (RLS + fungsi yang diaudit).
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { normalizeCode, wibInputToIso } from '@/lib/lms/format';
import { isJenisArena, parseArena } from '@/lib/artlab/arena-guru';
import { parseRubric, rubricFromForm, scoreRubric, validateRubric } from '@/lib/lms/rubric';

export interface FormState { error?: string; ok?: string }

async function db() {
  const user = await getCurrentUser();
  if (!user) redirect('/masuk');
  return { db: await createServerSupabase(), user };
}
const uuid = z.string().uuid();
const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const friendly = (msg: string) =>
  /row-level security|permission denied|Tidak berwenang/i.test(msg) ? 'Anda tidak berwenang melakukan ini.' : msg.replace(/^.*?ERROR:\s*/, '');

// ---------------------------------------------------------------- bergabung & kelas
export async function joinWithCode(_p: FormState, fd: FormData): Promise<FormState> {
  const { db: c } = await db();
  const code = normalizeCode(str(fd, 'kode'));
  if (!code) return { error: 'Kode terdiri dari 8 huruf/angka (mis. ABCD-2345) atau kode pribadi siswa 10 huruf/angka (mis. ABCDE-23456).' };
  const { data, error } = await c.rpc('join_with_code', { p_code: code });
  if (error && /Kode tidak dikenali/.test(error.message)) {
    // Bukan kode sekolah/kelas/wali: mungkin kode guru tamu dari super admin.
    const t = await c.rpc('klaim_kode_guru_tamu', { p_kode: code });
    if (!t.error) { revalidatePath('/ruang'); redirect('/guru/bank-soal?ok=guru-tamu'); }
    if (!/Kode tidak dikenali/.test(t.error.message)) return { error: friendly(t.error.message) };
  }
  if (error) return { error: friendly(error.message) };
  const r = data as { kind: 'guru' | 'siswa' | 'wali'; class_id: string | null };
  revalidatePath('/ruang');
  redirect(r.kind === 'siswa' && r.class_id ? `/kelas/${r.class_id}?ok=bergabung` : r.kind === 'wali' ? '/karya?ok=wali' : '/ruang?ok=guru');
}

const ClassSchema = z.object({
  school_id: uuid, name: z.string().trim().min(1, 'Isi nama kelas').max(80),
  grade: z.coerce.number().int().min(1).max(12), subject: z.string().trim().min(2, 'Isi mata pelajaran').max(80),
});
export async function createClass(_p: FormState, fd: FormData): Promise<FormState> {
  const { db: c } = await db();
  const p = ClassSchema.safeParse({ school_id: fd.get('school_id'), name: fd.get('name'), grade: fd.get('grade'), subject: fd.get('subject') });
  if (!p.success) return { error: p.error.issues[0]?.message };
  const { data, error } = await c.rpc('create_class', { p_school: p.data.school_id, p_name: p.data.name, p_grade: p.data.grade, p_subject: p.data.subject });
  if (error) return { error: friendly(error.message) };
  redirect(`/kelas/${(data as { id: string }).id}?tab=anggota&ok=kelas`);
}

export async function setJoin(fd: FormData) {
  const { db: c } = await db();
  const id = uuid.parse(fd.get('class_id'));
  const { error } = await c.rpc('set_class_join', { p_class: id, p_enabled: fd.get('enabled') === '1', p_rotate: fd.get('rotate') === '1' });
  if (error) throw new Error(friendly(error.message));
  revalidatePath(`/kelas/${id}`);
  redirect(`/kelas/${id}?tab=anggota`);
}

// ---------------------------------------------------------------- terbit / hapus (tabel dibatasi)
export async function setPublished(fd: FormData) {
  const { db: c } = await db();
  const table = z.enum(['modules', 'lessons', 'assignments', 'quizzes', 'arena_sets']).parse(fd.get('table'));
  const id = uuid.parse(fd.get('id'));
  const back = z.string().startsWith('/kelas/').parse(fd.get('back'));
  const { error } = await c.from(table).update({ published: fd.get('published') === '1' }).eq('id', id);
  if (error) throw new Error(friendly(error.message));
  revalidatePath(back.split('?')[0]!);
  redirect(back);
}

export async function deleteItem(fd: FormData) {
  const { db: c } = await db();
  const table = z.enum(['modules', 'lessons', 'assignments', 'quizzes', 'announcements', 'quiz_questions', 'arena_sets']).parse(fd.get('table'));
  const id = uuid.parse(fd.get('id'));
  const back = z.string().startsWith('/kelas/').parse(fd.get('back'));
  const { error } = await c.from(table).delete().eq('id', id);
  if (error) throw new Error(friendly(error.message));
  redirect(back);
}

// ---------------------------------------------------------------- modul, materi, pengumuman
export async function createModule(_p: FormState, fd: FormData): Promise<FormState> {
  const { db: c } = await db();
  const p = z.object({ class_id: uuid, week_no: z.coerce.number().int().min(1, 'Pekan minimal 1').max(60), title: z.string().trim().min(2, 'Isi judul modul').max(160),
    summary: z.string().trim().max(2000), starts_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable() })
    .safeParse({ class_id: fd.get('class_id'), week_no: fd.get('week_no'), title: fd.get('title'), summary: str(fd, 'summary'), starts_on: str(fd, 'starts_on') || null });
  if (!p.success) return { error: p.error.issues[0]?.message };
  const { data, error } = await c.from('modules').insert(p.data).select('id').single();
  if (error) return { error: friendly(error.message) };
  redirect(`/kelas/${p.data.class_id}/modul/${data.id}?ok=modul`);
}

export async function createLesson(_p: FormState, fd: FormData): Promise<FormState> {
  const { db: c } = await db();
  const p = z.object({ class_id: uuid, module_id: uuid, title: z.string().trim().min(2, 'Isi judul materi').max(160), body: z.string().max(20000), chapter_id: uuid.nullable() })
    .safeParse({ class_id: fd.get('class_id'), module_id: fd.get('module_id'), title: fd.get('title'), body: str(fd, 'body'), chapter_id: str(fd, 'chapter_id') || null });
  if (!p.success) return { error: p.error.issues[0]?.message };
  let book_id: string | null = null, page_from: number | null = null;
  if (p.data.chapter_id) {
    const { data: ch } = await c.from('book_chapters').select('book_id,start_index').eq('id', p.data.chapter_id).maybeSingle();
    if (!ch) return { error: 'Bab buku tidak ditemukan atau tidak bisa Anda baca.' };
    book_id = ch.book_id as string; page_from = ch.start_index as number;
  }
  const { error } = await c.from('lessons').insert({ ...p.data, book_id, page_from });
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/kelas/${p.data.class_id}/modul/${p.data.module_id}`);
  return { ok: 'Materi ditambahkan (masih draf; terbitkan agar terlihat siswa).' };
}

export async function createAnnouncement(_p: FormState, fd: FormData): Promise<FormState> {
  const { db: c, user } = await db();
  const p = z.object({ class_id: uuid, title: z.string().trim().min(2, 'Isi judul').max(160), body: z.string().max(4000) })
    .safeParse({ class_id: fd.get('class_id'), title: fd.get('title'), body: str(fd, 'body') });
  if (!p.success) return { error: p.error.issues[0]?.message };
  const { error } = await c.from('announcements').insert({ ...p.data, created_by: user.id });
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/kelas/${p.data.class_id}`);
  return { ok: 'Pengumuman terkirim ke kelas.' };
}

// ---------------------------------------------------------------- tugas
export async function createAssignment(_p: FormState, fd: FormData): Promise<FormState> {
  const { db: c, user } = await db();
  let due: string | null;
  try { due = wibInputToIso(str(fd, 'due_at')); } catch { return { error: 'Tanggal tenggat tidak valid.' }; }
  const p = z.object({ class_id: uuid, module_id: uuid.nullable(), title: z.string().trim().min(2, 'Isi judul tugas').max(160), instructions: z.string().max(8000),
    max_points: z.coerce.number().positive().max(1000), max_images: z.coerce.number().int().min(0).max(5) })
    .safeParse({ class_id: fd.get('class_id'), module_id: str(fd, 'module_id') || null, title: fd.get('title'), instructions: str(fd, 'instructions'),
      max_points: fd.get('max_points') || 100, max_images: fd.get('max_images') ?? 3 });
  if (!p.success) return { error: p.error.issues[0]?.message };
  const rubric = rubricFromForm(fd);
  const bad = validateRubric(rubric, p.data.max_points);
  if (bad) return { error: bad };
  const { data, error } = await c.from('assignments').insert({ ...p.data, due_at: due, rubric, created_by: user.id }).select('id').single();
  if (error) return { error: friendly(error.message) };
  redirect(`/kelas/${p.data.class_id}/tugas/${data.id}?ok=tugas`);
}

/** Dipanggil dari formulir pengumpulan (setelah foto diunggah langsung ke Storage oleh browser). */
export async function saveSubmission(input: { assignment_id: string; class_id: string; body: string; images: string[] }): Promise<FormState> {
  const { db: c, user } = await db();
  const p = z.object({ assignment_id: uuid, class_id: uuid, body: z.string().max(8000), images: z.array(z.string().max(300)).max(5) }).safeParse(input);
  if (!p.success) return { error: 'Data pengumpulan tidak valid.' };
  const prefix = `${p.data.class_id}/${p.data.assignment_id}/${user.id}/`;
  if (p.data.images.some((x) => !x.startsWith(prefix) || x.includes('..'))) return { error: 'Jalur foto tidak valid.' };
  if (!p.data.body.trim() && !p.data.images.length) return { error: 'Isi jawaban atau lampirkan minimal satu foto.' };
  const { data: existing } = await c.from('submissions').select('id').eq('assignment_id', p.data.assignment_id).eq('student_id', user.id).maybeSingle();
  const { error } = existing
    ? await c.from('submissions').update({ body: p.data.body, images: p.data.images }).eq('id', existing.id).select('id').single()
    : await c.from('submissions').insert({ ...p.data, student_id: user.id });
  if (error) return { error: /0 rows|PGRST116/.test(error.message + (error.code ?? '')) ? 'Tugas ini sudah dinilai sehingga tidak bisa diubah lagi.' : friendly(error.message) };
  revalidatePath(`/kelas/${p.data.class_id}/tugas/${p.data.assignment_id}`);
  return { ok: existing ? 'Perubahan tersimpan.' : 'Tugas terkumpul.' };
}

export async function gradeSubmission(_p: FormState, fd: FormData): Promise<FormState> {
  const { db: c } = await db();
  const sid = uuid.safeParse(fd.get('submission_id'));
  if (!sid.success) return { error: 'Data tidak valid.' };
  const { data: sub } = await c.from('submissions').select('id,class_id,assignment_id,assignments(max_points,rubric)').eq('id', sid.data).maybeSingle();
  if (!sub) return { error: 'Pengumpulan tidak ditemukan.' };
  const a = (sub as { assignments?: { max_points: number; rubric: unknown } | { max_points: number; rubric: unknown }[] }).assignments;
  const asg = Array.isArray(a) ? a[0] : a;
  const rubric = parseRubric(asg?.rubric);
  let score: number, rubric_scores: { kriteria: string; skor: number }[] = [];
  if (rubric.length) {
    const r = scoreRubric(rubric, rubric.map((_, i) => fd.get(`nilai_${i}`) as string | null));
    if ('error' in r) return { error: r.error };
    score = r.total; rubric_scores = r.scores;
  } else {
    score = Number(str(fd, 'score').replace(',', '.'));
    if (!Number.isFinite(score) || score < 0 || score > Number(asg?.max_points ?? 100)) return { error: `Nilai harus antara 0 dan ${asg?.max_points ?? 100}.` };
  }
  const feedback = str(fd, 'feedback').slice(0, 4000);
  const { error } = await c.from('grades').upsert({ submission_id: sub.id, class_id: sub.class_id, score, rubric_scores, feedback }, { onConflict: 'submission_id' });
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/kelas/${sub.class_id}/tugas/${sub.assignment_id}`);
  return { ok: `Nilai ${score} tersimpan dan terlihat oleh siswa.` };
}

// ---------------------------------------------------------------- kuis
export async function createQuiz(_p: FormState, fd: FormData): Promise<FormState> {
  const { db: c } = await db();
  let due: string | null;
  try { due = wibInputToIso(str(fd, 'due_at')); } catch { return { error: 'Tanggal tenggat tidak valid.' }; }
  const p = z.object({ class_id: uuid, module_id: uuid.nullable(), title: z.string().trim().min(2, 'Isi judul kuis').max(160), instructions: z.string().max(4000),
    max_attempts: z.coerce.number().int().min(1).max(5), show_answers: z.boolean() })
    .safeParse({ class_id: fd.get('class_id'), module_id: str(fd, 'module_id') || null, title: fd.get('title'), instructions: str(fd, 'instructions'),
      max_attempts: fd.get('max_attempts') || 1, show_answers: fd.get('show_answers') === 'on' });
  if (!p.success) return { error: p.error.issues[0]?.message };
  const { data, error } = await c.from('quizzes').insert({ ...p.data, due_at: due }).select('id').single();
  if (error) return { error: friendly(error.message) };
  redirect(`/kelas/${p.data.class_id}/kuis/${data.id}?ok=kuis`);
}

export async function addQuestion(_p: FormState, fd: FormData): Promise<FormState> {
  const { db: c } = await db();
  const kind = z.enum(['pilihan_ganda', 'benar_salah', 'isian']).safeParse(fd.get('kind'));
  const quizId = uuid.safeParse(fd.get('quiz_id'));
  if (!kind.success || !quizId.success) return { error: 'Data tidak valid.' };
  const prompt = str(fd, 'prompt');
  if (prompt.length < 2) return { error: 'Isi pertanyaan.' };
  const points = Number(str(fd, 'points') || '1');
  if (!Number.isFinite(points) || points <= 0 || points > 100) return { error: 'Poin antara 0,5 dan 100.' };
  let options: string[] = [], answer = '';
  if (kind.data === 'pilihan_ganda') {
    options = [0, 1, 2, 3, 4].map((i) => str(fd, `opsi_${i}`)).filter(Boolean);
    if (options.length < 2) return { error: 'Pilihan ganda butuh minimal 2 opsi.' };
    const idx = Number(str(fd, 'benar_pg'));
    if (!Number.isInteger(idx) || idx < 0 || idx >= options.length) return { error: 'Pilih opsi yang benar (nomor opsi yang terisi).' };
    answer = String(idx);
  } else if (kind.data === 'benar_salah') {
    answer = str(fd, 'benar_bs') === 'salah' ? 'salah' : 'benar';
  } else {
    answer = str(fd, 'benar_isian').split('|').map((x) => x.trim()).filter(Boolean).join('|');
    if (!answer) return { error: 'Isi jawaban yang diterima (pisahkan dengan | bila lebih dari satu).' };
  }
  const { count } = await c.from('quiz_questions').select('id', { count: 'exact', head: true }).eq('quiz_id', quizId.data);
  const { data: q, error } = await c.from('quiz_questions').insert({ quiz_id: quizId.data, kind: kind.data, prompt: prompt.slice(0, 2000), options, points, position: (count ?? 0) + 1 }).select('id').single();
  if (error) return { error: friendly(error.message) };
  const { error: ke } = await c.from('quiz_keys').insert({ question_id: q.id, answer, explanation: str(fd, 'explanation').slice(0, 2000) });
  if (ke) { await c.from('quiz_questions').delete().eq('id', q.id); return { error: friendly(ke.message) }; }
  revalidatePath(`/kelas`);
  return { ok: 'Soal ditambahkan.' };
}

export async function submitQuiz(_p: FormState, fd: FormData): Promise<FormState> {
  const { db: c } = await db();
  const quizId = uuid.safeParse(fd.get('quiz_id'));
  const classId = uuid.safeParse(fd.get('class_id'));
  if (!quizId.success || !classId.success) return { error: 'Data tidak valid.' };
  const answers: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (k.startsWith('q_') && typeof v === 'string') answers[k.slice(2)] = v.slice(0, 300);
  const { error } = await c.rpc('submit_quiz', { p_quiz: quizId.data, p_answers: answers });
  if (error) return { error: friendly(error.message) };
  redirect(`/kelas/${classId.data}/kuis/${quizId.data}?ok=selesai`);
}

// ---------------------------------------------------------------- kode wali
export async function createGuardianInvite(_p: FormState, fd: FormData): Promise<FormState> {
  const { db: c } = await db();
  const cls = uuid.safeParse(str(fd, 'class_id'));
  const stu = uuid.safeParse(str(fd, 'student_id'));
  if (!cls.success || !stu.success) return { error: 'Data tidak lengkap.' };
  const { data, error } = await c.rpc('create_guardian_invite', { p_class: cls.data, p_student: stu.data });
  if (error) return { error: friendly(error.message) };
  const row = ((data ?? []) as { invite_code: string; valid_until: string }[])[0];
  if (!row) return { error: 'Kode gagal dibuat.' };
  const pretty = `${row.invite_code.slice(0, 4)}-${row.invite_code.slice(4)}`;
  return { ok: `Kode wali: ${pretty} (sekali pakai, berlaku 14 hari). Berikan langsung kepada orang tua/wali; mereka mendaftar di /daftar dengan kode ini.` };
}

// ---------------------------------------------------------------- absensi
const ATT = z.enum(['hadir', 'terlambat', 'izin', 'sakit', 'alpa']);

export async function openAttendance(_p: FormState, fd: FormData): Promise<FormState> {
  const { db: c } = await db();
  const cls = uuid.safeParse(str(fd, 'class_id'));
  if (!cls.success) return { error: 'Kelas tidak dikenal.' };
  const late = Math.max(0, Math.min(240, Number(str(fd, 'late_after')) || 15));
  const { data, error } = await c.rpc('open_attendance', { p_class: cls.data, p_title: str(fd, 'title').slice(0, 120) || 'Pertemuan', p_late_after: late });
  if (error) return { error: friendly(error.message) };
  redirect(`/kelas/${cls.data}/absensi/${data as string}`);
}

export async function currentAttendanceCode(sessionId: string): Promise<{ code?: string; seconds?: number; error?: string }> {
  const { db: c } = await db();
  if (!uuid.safeParse(sessionId).success) return { error: 'Sesi tidak dikenal.' };
  const { data, error } = await c.rpc('attendance_current_code', { p_session: sessionId });
  if (error) return { error: friendly(error.message) };
  const row = ((data ?? []) as { code: string; seconds_left: number }[])[0];
  return row ? { code: row.code, seconds: row.seconds_left } : { error: 'Kode tidak tersedia.' };
}

export async function checkIn(_p: FormState, fd: FormData): Promise<FormState> {
  const { db: c } = await db();
  const sid = uuid.safeParse(str(fd, 'session_id'));
  const code = str(fd, 'kode').replace(/\D/g, '');
  if (!sid.success || code.length !== 6) return { error: 'Masukkan 6 angka kode dari layar guru.' };
  const { data, error } = await c.rpc('check_in', { p_session: sid.data, p_code: code });
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/kelas/${str(fd, 'class_id')}`);
  const st = String(data);
  return { ok: st === 'terlambat' ? 'Tercatat: terlambat.' : st === 'hadir' ? 'Tercatat: hadir. Terima kasih!' : `Guru sudah mencatatmu: ${st}.` };
}

export async function setAttendance(fd: FormData) {
  const { db: c } = await db();
  const sid = uuid.parse(str(fd, 'session_id'));
  const cls = uuid.parse(str(fd, 'class_id'));
  const stu = uuid.parse(str(fd, 'student_id'));
  const st = ATT.parse(str(fd, 'status'));
  await c.rpc('set_attendance', { p_session: sid, p_student: stu, p_status: st, p_note: str(fd, 'note').slice(0, 300) || null });
  revalidatePath(`/kelas/${cls}/absensi/${sid}`);
  redirect(`/kelas/${cls}/absensi/${sid}`);
}

export async function closeAttendance(fd: FormData) {
  const { db: c } = await db();
  const sid = uuid.parse(str(fd, 'session_id'));
  const cls = uuid.parse(str(fd, 'class_id'));
  if (str(fd, 'op') === 'buka') await c.rpc('reopen_attendance', { p_session: sid });
  else await c.rpc('close_attendance', { p_session: sid, p_mark_absent: str(fd, 'alpa') === '1' });
  revalidatePath(`/kelas/${cls}/absensi/${sid}`);
  redirect(`/kelas/${cls}/absensi/${sid}`);
}

export async function deleteAttendance(fd: FormData) {
  const { db: c } = await db();
  const sid = uuid.parse(str(fd, 'session_id'));
  const cls = uuid.parse(str(fd, 'class_id'));
  if (str(fd, 'konfirmasi') === 'HAPUS') await c.from('attendance_sessions').delete().eq('id', sid);
  redirect(`/kelas/${cls}?tab=absensi`);
}

// ---------------------------------------------------------------- notifikasi
export async function markAllRead() {
  const { db: c, user } = await db();
  await c.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', user.id).is('read_at', null);
  revalidatePath('/notifikasi');
  redirect('/notifikasi');
}

// ---------------------------------------------------------------- Arena: set soal buatan guru
export async function saveArenaSet(_p: FormState, fd: FormData): Promise<FormState> {
  const { db: c } = await db();
  const classId = uuid.safeParse(fd.get('class_id'));
  const game = str(fd, 'game');
  const title = str(fd, 'title');
  const teks = String(fd.get('teks') ?? '');
  const id = str(fd, 'id');
  if (!classId.success || !isJenisArena(game)) return { error: 'Kelas atau jenis permainan tidak dikenal.' };
  if (title.length < 3 || title.length > 120) return { error: 'Judul 3–120 karakter.' };
  const r = parseArena(game, teks);
  if ('error' in r) return { error: r.error };
  const data = { teks: teks.slice(0, 20_000), ...r.ok };
  if (id) {
    if (!uuid.safeParse(id).success) return { error: 'Set tidak dikenal.' };
    const { data: rows, error } = await c.from('arena_sets').update({ title, data, updated_at: new Date().toISOString() }).eq('id', id).select('id');
    if (error) return { error: friendly(error.message) };
    if (!rows?.length) return { error: 'Tidak tersimpan: Anda bukan guru kelas ini.' };
    revalidatePath(`/kelas/${classId.data}/arena/${id}`);
    return { ok: `Tersimpan (${r.n} butir).` };
  }
  const { data: row, error } = await c.from('arena_sets').insert({ class_id: classId.data, game, title, data, published: fd.get('published') === 'on' }).select('id').single();
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/kelas/${classId.data}`);
  redirect(`/kelas/${classId.data}/arena/${row.id}`);
}

// ---------------------------------------------------------------- kode siswa (kode + PIN, tanpa nama asli)
export async function buatKodeSiswa(_p: FormState, fd: FormData): Promise<FormState> {
  const { db: c } = await db();
  const cls = uuid.safeParse(fd.get('class_id'));
  const dari = Number(fd.get('dari')), sampai = Number(fd.get('sampai'));
  if (!cls.success) return { error: 'Kelas tidak dikenal.' };
  if (!Number.isInteger(dari) || !Number.isInteger(sampai) || dari < 1 || sampai < dari) return { error: 'Isi nomor absen awal dan akhir, mis. 1 sampai 36.' };
  if (sampai - dari >= 60) return { error: 'Paling banyak 60 kode sekali buat.' };
  const { data, error } = await c.rpc('buat_kode_siswa', { p_class: cls.data, p_rombel: str(fd, 'rombel'), p_dari: dari, p_sampai: sampai });
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/kelas/${cls.data}`);
  return { ok: data ? `Dibuat ${data} kode baru. Cetak kartu lalu bagikan langsung kepada siswa sesuai nomor absen.` : 'Semua kode untuk nomor absen itu sudah ada.' };
}

export async function pinSiswaBaru(fd: FormData) {
  const { db: c } = await db();
  const id = uuid.parse(fd.get('id')), cls = uuid.parse(fd.get('class_id'));
  await c.rpc('pin_siswa_baru', { p_id: id });
  revalidatePath(`/kelas/${cls}`);
}

export async function hapusDariDaftar(fd: FormData) {
  const { db: c } = await db();
  const id = uuid.parse(fd.get('id')), cls = uuid.parse(fd.get('class_id'));
  await c.from('student_codes').delete().eq('id', id);
  revalidatePath(`/kelas/${cls}`);
}
