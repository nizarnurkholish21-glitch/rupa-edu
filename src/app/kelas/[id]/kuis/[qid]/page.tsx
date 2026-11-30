import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ClassShell, Paragraphs } from '@/components/lms/ClassShell';
import { DeleteButton } from '@/components/lms/DeleteButton';
import { PublishToggle, StatusBadge } from '@/components/lms/PublishToggle';
import { QuestionForm } from '@/components/lms/QuestionForm';
import { QuizTakeForm } from '@/components/lms/QuizTakeForm';
import { loadClass } from '@/lib/lms/load';
import { getQuiz, quizAttempts, quizQuestions, quizReview, roster } from '@/lib/lms/queries';
import { formatDateTime, isPast } from '@/lib/lms/format';

export const metadata: Metadata = { title: 'Kuis', robots: { index: false } };

const KIND = { pilihan_ganda: 'Pilihan ganda', benar_salah: 'Benar/salah', isian: 'Isian' } as const;

export default async function KuisPage({ params, searchParams }: { params: Promise<{ id: string; qid: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { id, qid } = await params;
  const { ok } = await searchParams;
  const { cls, role, isTeacher, user } = await loadClass(id);
  const quiz = await getQuiz(qid);
  if (!quiz || quiz.class_id !== id) notFound();
  const here = `/kelas/${id}/kuis/${qid}`;
  const [questions, attempts, review] = await Promise.all([quizQuestions(qid), quizAttempts(qid), quizReview(qid)]);
  const total = questions.reduce((s, q) => s + q.points, 0);
  const mine = attempts.filter((a) => a.student_id === user.id);
  const last = mine.at(-1);
  const left = quiz.max_attempts - mine.length;
  const closed = isPast(quiz.due_at);

  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48 }}>
        <ClassShell cls={cls} role={role} tab="kuis">
          {ok === 'kuis' ? <div className="notice" role="status" style={{ marginBottom: 24 }}><strong>Kuis dibuat</strong>Tambahkan soal di bawah, lalu terbitkan.</div> : null}
          {ok === 'selesai' ? <div className="notice" role="status" style={{ marginBottom: 24 }}><strong>Jawaban terkirim</strong>Skormu ada di bawah.</div> : null}
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <div>
              <h2 className="t-heading-2">{quiz.title} {isTeacher ? <StatusBadge published={quiz.published} /> : null}</h2>
              <p className="t-body-sm muted" style={{ marginTop: 4 }}>{questions.length} soal · {total} poin · tenggat {formatDateTime(quiz.due_at)} · {quiz.max_attempts} kali kesempatan</p>
            </div>
            {isTeacher ? <div style={{ display: 'flex', gap: 8 }}><PublishToggle table="quizzes" id={qid} published={quiz.published} back={here} /><DeleteButton table="quizzes" id={qid} back={`/kelas/${id}?tab=kuis`} label="Hapus kuis" /></div> : null}
          </div>
          {quiz.instructions ? <div style={{ marginTop: 12 }}><Paragraphs text={quiz.instructions} /></div> : null}

          {isTeacher || role === 'admin' ? (
            <div style={{ display: 'grid', gap: 32, marginTop: 24 }}>
              <section aria-labelledby="judul-soal">
                <h3 id="judul-soal" className="t-title">Soal</h3>
                {questions.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Belum ada soal.</p> : (
                  <ol className="stack" style={{ paddingLeft: 20, marginTop: 8, maxWidth: 820 }}>
                    {questions.map((q) => {
                      const k = review.get(q.id);
                      const ans = !k ? '—' : q.kind === 'pilihan_ganda' ? `${String.fromCharCode(65 + Number(k.answer))}. ${q.options[Number(k.answer)] ?? ''}` : k.answer.replaceAll('|', ' / ');
                      return (
                        <li key={q.id}>
                          <p style={{ whiteSpace: 'pre-line' }}>{q.prompt} <span className="muted t-body-sm">({KIND[q.kind]}, {q.points} poin)</span></p>
                          {q.kind === 'pilihan_ganda' ? <ol type="A" style={{ paddingLeft: 24 }}>{q.options.map((o, i) => <li key={i}>{o}</li>)}</ol> : null}
                          <p className="t-body-sm">Kunci: <strong>{ans}</strong>{k?.explanation ? <span className="muted"> · {k.explanation}</span> : null}</p>
                          {isTeacher ? <div style={{ marginTop: 4 }}><DeleteButton table="quiz_questions" id={q.id} back={here} label="Hapus soal" /></div> : null}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>
              {isTeacher ? <details className="panel" open={questions.length === 0} style={{ maxWidth: 820 }}><summary>Tambah soal</summary><div style={{ marginTop: 16 }}><QuestionForm quizId={qid} /></div></details> : null}
              <section aria-labelledby="judul-hasil">
                <h3 id="judul-hasil" className="t-title">Hasil siswa</h3>
                <Results classId={id} attempts={attempts} />
              </section>
            </div>
          ) : null}

          {role === 'siswa' ? (
            <div style={{ marginTop: 24, maxWidth: 820 }}>
              {last ? (
                <section className="card" aria-labelledby="judul-skor" style={{ marginBottom: 24 }}>
                  <h3 id="judul-skor" className="t-title">Skormu: {last.score} / {last.max_score}</h3>
                  <p className="t-body-sm muted">Dikirim {formatDateTime(last.submitted_at)} · sisa kesempatan {Math.max(0, left)}</p>
                  {review.size ? (
                    <ol className="stack" style={{ paddingLeft: 20, marginTop: 12 }}>
                      {questions.map((q) => {
                        const k = review.get(q.id), given = last.answers[q.id] ?? '', okq = last.results[q.id];
                        const show = (v: string) => q.kind === 'pilihan_ganda' && v !== '' ? `${String.fromCharCode(65 + Number(v))}. ${q.options[Number(v)] ?? ''}` : v || '(kosong)';
                        return (
                          <li key={q.id}>
                            <p style={{ whiteSpace: 'pre-line' }}>{q.prompt}</p>
                            <p className="t-body-sm">{okq ? '✓ Benar' : '✗ Belum tepat'} · jawabanmu: {show(given)}{!okq && k ? <> · kunci: <strong>{show(q.kind === 'isian' ? k.answer.split('|')[0]! : k.answer)}</strong></> : null}</p>
                            {k?.explanation ? <p className="t-body-sm muted">{k.explanation}</p> : null}
                          </li>
                        );
                      })}
                    </ol>
                  ) : <p className="t-body-sm muted" style={{ marginTop: 8 }}>Pembahasan tidak ditampilkan untuk kuis ini.</p>}
                </section>
              ) : null}
              {left > 0 && !closed && questions.length ? <QuizTakeForm quizId={qid} classId={id} questions={questions} /> : null}
              {left <= 0 ? <p className="muted">Kesempatan mengerjakan sudah habis.</p> : closed ? <p className="muted">Batas waktu kuis sudah lewat.</p> : null}
            </div>
          ) : null}

          {role === 'wali' ? (
            <div style={{ marginTop: 24 }}>{attempts.length ? <p>Skor anak Anda: <strong>{Math.max(...attempts.map((a) => a.score))} / {attempts[0]!.max_score}</strong></p> : <p className="muted">Belum dikerjakan.</p>}</div>
          ) : null}
          <p style={{ marginTop: 32 }}><Link href={`/kelas/${id}?tab=kuis`}>← Kembali ke daftar kuis</Link></p>
        </ClassShell>
      </main>
      <Footer />
    </>
  );
}

async function Results({ classId, attempts }: { classId: string; attempts: Awaited<ReturnType<typeof quizAttempts>> }) {
  const people = await roster(classId);
  return (
    <table className="table" style={{ marginTop: 8, maxWidth: 820 }}>
      <thead><tr><th>Siswa</th><th>Percobaan</th><th>Skor tertinggi</th><th>Terakhir</th></tr></thead>
      <tbody>
        {people.map((p) => {
          const mine = attempts.filter((a) => a.student_id === p.student_id);
          return <tr key={p.student_id}><td>{p.display_name}</td><td>{mine.length}</td><td>{mine.length ? `${Math.max(...mine.map((a) => a.score))}/${mine[0]!.max_score}` : '—'}</td><td>{mine.length ? formatDateTime(mine.at(-1)!.submitted_at) : '—'}</td></tr>;
        })}
        {people.length === 0 ? <tr><td colSpan={4} className="muted">Belum ada siswa.</td></tr> : null}
      </tbody>
    </table>
  );
}
