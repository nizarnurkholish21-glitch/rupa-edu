import 'server-only';
import { classAssignments, classAttempts, classGrades, classQuizzes, classSubmissions, roster } from '@/lib/lms/queries';
import type { Matriks } from './nilai';

/** Nilai tugas (dinilai guru) dan kuis (percobaan terbaik) dari satu kelas RUPA. RLS: hanya guru kelas itu yang melihat. */
export async function nilaiRupa(classId: string): Promise<Matriks> {
  const [asg, subs, grades, quizzes, people] = await Promise.all([classAssignments(classId), classSubmissions(classId), classGrades(classId), classQuizzes(classId), roster(classId)]);
  const tugas = asg.filter((a) => a.published);
  const kuis = quizzes.filter((q) => q.published);
  const attempts = await classAttempts(kuis.map((q) => q.id));
  const kolom = [...tugas.map((a) => ({ judul: `Tugas: ${a.title}`.slice(0, 80), maks: a.max_points || null })),
    ...kuis.map((q) => ({ judul: `Kuis: ${q.title}`.slice(0, 80), maks: Math.max(0, ...attempts.filter((t) => t.quiz_id === q.id).map((t) => t.max_score)) || null }))];
  const siswa = people.map((p) => ({
    nama: p.display_name,
    nilai: [
      ...tugas.map((a) => { const s = subs.find((x) => x.assignment_id === a.id && x.student_id === p.student_id); const g = s ? grades.get(s.id) : undefined; return g ? g.score : null; }),
      ...kuis.map((q) => { const xs = attempts.filter((t) => t.quiz_id === q.id && t.student_id === p.student_id); return xs.length ? Math.max(...xs.map((t) => t.score)) : null; }),
    ],
  }));
  return { kolom, siswa };
}
