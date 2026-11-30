import 'server-only';
// Pembacaan data LMS. Semua query memakai sesi pengguna (anon key), sehingga RLS menentukan apa yang terlihat.
import { createServerSupabase } from '@/lib/supabase/server';
import type { CurrentUser } from '@/lib/auth';
import { parseRubric, type RubricItem } from './rubric';

export interface ClassRow { id: string; name: string; grade: number; subject: string; school_id: string; join_code: string | null; join_enabled: boolean; school_name: string | null }
export interface ModuleRow { id: string; week_no: number; title: string; summary: string; starts_on: string | null; published: boolean }
export interface LessonRow { id: string; module_id: string; title: string; body: string; book_id: string | null; chapter_id: string | null; page_from: number | null; position: number; published: boolean }
export interface AssignmentRow { id: string; module_id: string | null; title: string; instructions: string; due_at: string | null; max_points: number; rubric: RubricItem[]; max_images: number; published: boolean; created_at: string }
export interface SubmissionRow { id: string; assignment_id: string; student_id: string; body: string; images: string[]; submitted_at: string; updated_at: string }
export interface GradeRow { submission_id: string; score: number; rubric_scores: { kriteria: string; skor: number }[]; feedback: string; graded_at: string }
export interface AnnouncementRow { id: string; title: string; body: string; created_at: string }
export interface QuizRow { id: string; module_id: string | null; title: string; instructions: string; due_at: string | null; max_attempts: number; show_answers: boolean; published: boolean }
export interface QuestionRow { id: string; position: number; kind: 'pilihan_ganda' | 'benar_salah' | 'isian'; prompt: string; options: string[]; points: number }
export interface AttemptRow { id: string; quiz_id: string; student_id: string; answers: Record<string, string>; results: Record<string, boolean>; score: number; max_score: number; submitted_at: string }

const num = (v: unknown) => Number(v);

export async function myClasses(): Promise<ClassRow[]> {
  const db = await createServerSupabase();
  const { data } = await db.from('classes').select('id,name,grade,subject,school_id,join_code,join_enabled,schools(name)').order('grade').order('name');
  return (data ?? []).map((r) => {
    const s = (r as { schools?: { name: string } | { name: string }[] | null }).schools;
    return { ...(r as unknown as ClassRow), school_name: (Array.isArray(s) ? s[0]?.name : s?.name) ?? null };
  });
}

export async function getClass(id: string): Promise<ClassRow | null> {
  return (await myClasses()).find((c) => c.id === id) ?? null;
}

/** Peran pengguna di kelas ini, dari keanggotaan + RLS. */
export async function classRole(user: CurrentUser, cls: ClassRow): Promise<'guru' | 'siswa' | 'wali' | 'admin'> {
  const db = await createServerSupabase();
  const { data: t } = await db.rpc('manages_class', { p_class: cls.id });
  const { data: teaches } = await db.from('class_teachers').select('user_id').eq('class_id', cls.id).eq('user_id', user.id).maybeSingle();
  if (teaches) return 'guru';
  if (t) return 'admin';
  const { data: e } = await db.from('enrollments').select('student_id').eq('class_id', cls.id).eq('student_id', user.id).maybeSingle();
  return e ? 'siswa' : 'wali';
}

export async function classModules(classId: string): Promise<ModuleRow[]> {
  const db = await createServerSupabase();
  const { data } = await db.from('modules').select('id,week_no,title,summary,starts_on,published').eq('class_id', classId).order('week_no').order('created_at');
  return (data ?? []) as ModuleRow[];
}

export async function moduleLessons(moduleId: string): Promise<LessonRow[]> {
  const db = await createServerSupabase();
  const { data } = await db.from('lessons').select('id,module_id,title,body,book_id,chapter_id,page_from,position,published').eq('module_id', moduleId).order('position').order('created_at');
  return (data ?? []) as LessonRow[];
}

export async function classAssignments(classId: string): Promise<AssignmentRow[]> {
  const db = await createServerSupabase();
  const { data } = await db.from('assignments').select('id,module_id,title,instructions,due_at,max_points,rubric,max_images,published,created_at')
    .eq('class_id', classId).order('due_at', { ascending: true, nullsFirst: false }).order('created_at');
  return (data ?? []).map((r) => ({ ...(r as unknown as AssignmentRow), max_points: num(r.max_points), rubric: parseRubric(r.rubric) }));
}

export async function getAssignment(id: string): Promise<(AssignmentRow & { class_id: string }) | null> {
  const db = await createServerSupabase();
  const { data: r } = await db.from('assignments').select('id,class_id,module_id,title,instructions,due_at,max_points,rubric,max_images,published,created_at').eq('id', id).maybeSingle();
  return r ? { ...(r as unknown as AssignmentRow & { class_id: string }), max_points: num(r.max_points), rubric: parseRubric(r.rubric) } : null;
}

export async function classSubmissions(classId: string, assignmentId?: string): Promise<SubmissionRow[]> {
  const db = await createServerSupabase();
  let q = db.from('submissions').select('id,assignment_id,student_id,body,images,submitted_at,updated_at').eq('class_id', classId);
  if (assignmentId) q = q.eq('assignment_id', assignmentId);
  const { data } = await q.order('submitted_at');
  return (data ?? []) as SubmissionRow[];
}

export async function classGrades(classId: string): Promise<Map<string, GradeRow>> {
  const db = await createServerSupabase();
  const { data } = await db.from('grades').select('submission_id,score,rubric_scores,feedback,graded_at').eq('class_id', classId);
  return new Map((data ?? []).map((g) => [g.submission_id as string, { ...(g as unknown as GradeRow), score: num(g.score) }]));
}

export async function classAnnouncements(classId: string): Promise<AnnouncementRow[]> {
  const db = await createServerSupabase();
  const { data } = await db.from('announcements').select('id,title,body,created_at').eq('class_id', classId).order('created_at', { ascending: false }).limit(50);
  return (data ?? []) as AnnouncementRow[];
}

export async function classQuizzes(classId: string): Promise<QuizRow[]> {
  const db = await createServerSupabase();
  const { data } = await db.from('quizzes').select('id,module_id,title,instructions,due_at,max_attempts,show_answers,published').eq('class_id', classId).order('created_at');
  return (data ?? []) as QuizRow[];
}

export async function getQuiz(id: string): Promise<(QuizRow & { class_id: string }) | null> {
  const db = await createServerSupabase();
  const { data } = await db.from('quizzes').select('id,class_id,module_id,title,instructions,due_at,max_attempts,show_answers,published').eq('id', id).maybeSingle();
  return (data as (QuizRow & { class_id: string }) | null) ?? null;
}

export async function quizQuestions(quizId: string): Promise<QuestionRow[]> {
  const db = await createServerSupabase();
  const { data } = await db.from('quiz_questions').select('id,position,kind,prompt,options,points').eq('quiz_id', quizId).order('position');
  return (data ?? []).map((r) => ({ ...(r as unknown as QuestionRow), points: num(r.points) }));
}

/** Kunci & pembahasan: guru selalu; siswa hanya bila guru mengizinkan dan ia sudah mengerjakan (diatur database). */
export async function quizReview(quizId: string): Promise<Map<string, { answer: string; explanation: string }>> {
  const db = await createServerSupabase();
  const { data } = await db.rpc('quiz_review', { p_quiz: quizId });
  return new Map(((data ?? []) as { question_id: string; answer: string; explanation: string }[]).map((r) => [r.question_id, r]));
}

export async function quizAttempts(quizId: string): Promise<AttemptRow[]> {
  const db = await createServerSupabase();
  const { data } = await db.from('quiz_attempts').select('id,quiz_id,student_id,answers,results,score,max_score,submitted_at').eq('quiz_id', quizId).order('submitted_at');
  return (data ?? []).map((r) => ({ ...(r as unknown as AttemptRow), score: num(r.score), max_score: num(r.max_score) }));
}

export async function classAttempts(quizIds: string[]): Promise<AttemptRow[]> {
  if (!quizIds.length) return [];
  const db = await createServerSupabase();
  const { data } = await db.from('quiz_attempts').select('id,quiz_id,student_id,score,max_score,submitted_at').in('quiz_id', quizIds);
  return (data ?? []).map((r) => ({ ...(r as unknown as AttemptRow), answers: {}, results: {}, score: num(r.score), max_score: num(r.max_score) }));
}

export async function roster(classId: string): Promise<{ student_id: string; display_name: string; joined_at: string }[]> {
  const db = await createServerSupabase();
  const { data } = await db.rpc('class_roster', { p_class: classId });
  return (data ?? []) as { student_id: string; display_name: string; joined_at: string }[];
}

/** URL sementara (1 jam) untuk foto karya; Storage menolak jalur yang tidak boleh dilihat pengguna ini. */
export async function signedImageUrls(paths: string[]): Promise<Map<string, string>> {
  if (!paths.length) return new Map();
  const db = await createServerSupabase();
  const { data } = await db.storage.from('karya').createSignedUrls(paths, 3600);
  return new Map((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path as string, d.signedUrl as string]));
}

/** Bab buku yang bisa dibaca pengguna, untuk dipilih saat membuat materi. */
export async function chapterOptions(): Promise<{ book_id: string; book_title: string; book_slug: string; chapters: { id: string; title: string; kind: string; ordinal: number; start_index: number }[] }[]> {
  const db = await createServerSupabase();
  const { data: books } = await db.from('books').select('id,title,slug,level,grade').eq('status', 'siap').order('level').order('grade').order('title');
  if (!books?.length) return [];
  const { data: chs } = await db.from('book_chapters').select('id,book_id,title,kind,ordinal,start_index').in('book_id', books.map((b) => b.id)).neq('kind', 'bagian').order('ordinal');
  return books.map((b) => ({
    book_id: b.id as string, book_title: b.title as string, book_slug: b.slug as string,
    chapters: (chs ?? []).filter((c) => c.book_id === b.id).map((c) => ({ id: c.id as string, title: c.title as string, kind: c.kind as string, ordinal: c.ordinal as number, start_index: c.start_index as number })),
  }));
}

export async function chapterInfo(ids: string[]): Promise<Map<string, { title: string; kind: string; ordinal: number; start_index: number; book_slug: string; book_title: string }>> {
  if (!ids.length) return new Map();
  const db = await createServerSupabase();
  const { data } = await db.from('book_chapters').select('id,title,kind,ordinal,start_index,books(slug,title)').in('id', ids);
  return new Map((data ?? []).map((c) => {
    const b = (c as { books?: { slug: string; title: string } | { slug: string; title: string }[] | null }).books;
    const book = Array.isArray(b) ? b[0] : b;
    return [c.id as string, { title: c.title as string, kind: c.kind as string, ordinal: c.ordinal as number, start_index: c.start_index as number, book_slug: book?.slug ?? '', book_title: book?.title ?? '' }];
  }));
}
