import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { attendanceMonthly, BUCKETS, describeScores, itemAnalysis, rubricAverages } from '@/lib/lms/analytics';
import { classRecords, classSessions } from '@/lib/lms/attendance-queries';
import { loadClass } from '@/lib/lms/load';
import { classAssignments, classGrades, classQuizzes, classSubmissions, quizQuestions, roster } from '@/lib/lms/queries';
import { parseRubric } from '@/lib/lms/rubric';
import { createServerSupabase } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Analitik kelas', robots: { index: false } };

function Bar({ value, max, label }: { value: number; max: number; label: string }) {
  return <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span className="t-body-sm" style={{ width: 64 }}>{label}</span>
    <div style={{ flex: 1, background: 'var(--surface-sunken)', borderRadius: 4, height: 14 }} aria-hidden="true"><div style={{ width: `${max ? (value / max) * 100 : 0}%`, background: 'var(--indigo)', height: '100%', borderRadius: 4 }} /></div>
    <span className="t-body-sm" style={{ width: 28, textAlign: 'right' }}>{value}</span></div>;
}

export default async function AnalitikPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ kktp?: string }> }) {
  const { id } = await params;
  const kktp = Math.min(100, Math.max(0, Number((await searchParams).kktp) || 75));
  const { cls, role, isTeacher } = await loadClass(id);
  if (!(isTeacher || role === 'admin')) notFound();
  const [asg, subs, grades, quizzes, people, sessions, records] = await Promise.all([classAssignments(cls.id), classSubmissions(cls.id), classGrades(cls.id), classQuizzes(cls.id), roster(cls.id), classSessions(cls.id), classRecords(cls.id)]);
  const db = await createServerSupabase();
  const quizData = await Promise.all(quizzes.filter((q) => q.published).map(async (q) => {
    const qs = await quizQuestions(q.id);
    const { data } = await db.from('quiz_attempts').select('student_id,submitted_at,answers,results').eq('quiz_id', q.id);
    return { quiz: q, items: itemAnalysis(qs.map((x) => ({ id: x.id, prompt: x.prompt, kind: x.kind, options: x.options })), (data ?? []) as never) };
  }));
  const months = attendanceMonthly(sessions, records);
  const enrolled = people.length;
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <p className="t-body-sm"><Link href={`/kelas/${cls.id}?tab=nilai`}>{cls.name} · Nilai</Link> / Analitik</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 8px' }}>Analitik kelas</h1>
        <p className="muted" style={{ maxWidth: '72ch' }}>Gambaran untuk membantu Anda memutuskan tindak lanjut (remedial, pengayaan, mengulang materi). Angka ini bukan label untuk siswa dan bukan keputusan otomatis.</p>
        <form className="row" style={{ gap: 8, alignItems: 'flex-end', marginTop: 12 }}><div className="field" style={{ flex: '0 0 220px' }}><label htmlFor="kktp">Kriteria ketercapaian (KKTP, %)</label><input id="kktp" name="kktp" inputMode="numeric" defaultValue={kktp} /></div><button className="btn btn-secondary" type="submit">Terapkan</button></form>

        <section style={{ marginTop: 32 }} aria-labelledby="judul-tugas"><h2 id="judul-tugas" className="t-heading-2">Tugas dan karya</h2>
          {asg.filter((a) => a.published).length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Belum ada tugas terbit.</p> : (
            <div className="grid-3" style={{ marginTop: 12 }}>{asg.filter((a) => a.published).map((a) => {
              const ss = subs.filter((s) => s.assignment_id === a.id);
              const gs = ss.map((s) => grades.get(s.id)).filter((g): g is NonNullable<typeof g> => Boolean(g));
              const d = describeScores(gs.map((g) => g.score), Number(a.max_points), kktp);
              const rub = rubricAverages(parseRubric(a.rubric), gs.map((g) => (g.rubric_scores ?? []) as { kriteria: string; skor: number }[]));
              const late = a.due_at ? ss.filter((s) => s.submitted_at > a.due_at!).length : 0;
              return (
                <article key={a.id} className="card stack" style={{ gap: 8 }}>
                  <h3 className="t-title"><Link href={`/kelas/${cls.id}/tugas/${a.id}`}>{a.title}</Link></h3>
                  <p className="t-body-sm muted">Mengumpulkan {ss.length}/{enrolled}{late ? ` · terlambat ${late}` : ''} · dinilai {d.n}</p>
                  {d.n ? <>
                    <p className="t-body-sm">Rata-rata <strong>{d.mean}</strong> · median {d.median} · rentang {d.min}–{d.max} · di bawah KKTP <strong>{d.below}</strong></p>
                    <div className="stack" style={{ gap: 2 }}>{BUCKETS.map((b, i) => <Bar key={b} label={b} value={d.buckets[i]!} max={Math.max(...d.buckets)} />)}</div>
                    {rub.some((r) => r.pct !== null) ? <p className="t-body-sm">Kriteria perlu penguatan: <strong>{rub[0]!.kriteria}</strong> ({rub[0]!.pct}%){rub[1] ? `, lalu ${rub[1].kriteria} (${rub[1].pct}%)` : ''}</p> : null}
                  </> : <p className="t-body-sm muted">Belum ada nilai.</p>}
                </article>
              );
            })}</div>
          )}
        </section>

        <section style={{ marginTop: 32 }} aria-labelledby="judul-kuis"><h2 id="judul-kuis" className="t-heading-2">Butir kuis</h2>
          <p className="t-body-sm muted" style={{ marginTop: 4 }}>Dihitung dari percobaan pertama setiap siswa. Jawaban salah yang sering muncul bisa menandakan miskonsepsi.</p>
          {quizData.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Belum ada kuis terbit.</p> : quizData.map(({ quiz, items }) => (
            <div key={quiz.id} style={{ marginTop: 16 }}><h3 className="t-title"><Link href={`/kelas/${cls.id}/kuis/${quiz.id}`}>{quiz.title}</Link></h3>
              <table className="table" style={{ marginTop: 8 }}><thead><tr><th>Soal</th><th>Menjawab</th><th>% benar</th><th>Tingkat</th><th>Jawaban salah tersering</th></tr></thead>
                <tbody>{items.map((it) => <tr key={it.id}><td>{it.prompt.slice(0, 90)}</td><td>{it.n}</td><td>{it.pct ?? '—'}</td><td>{it.level}</td><td>{it.wrong.map((w) => `${w.answer} (${w.count})`).join(', ') || '—'}</td></tr>)}</tbody></table></div>
          ))}
        </section>

        <section style={{ marginTop: 32 }} aria-labelledby="judul-hadir"><h2 id="judul-hadir" className="t-heading-2">Kehadiran per bulan</h2>
          {months.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Belum ada sesi absensi.</p> : (
            <table className="table" style={{ marginTop: 12, maxWidth: 560 }}><thead><tr><th>Bulan</th><th>Pertemuan</th><th>Catatan</th><th>% hadir</th></tr></thead>
              <tbody>{months.map((m) => <tr key={m.month}><td>{m.month}</td><td>{m.sessions}</td><td>{m.recorded}</td><td>{m.pct ?? '—'}</td></tr>)}</tbody></table>
          )}
          <p className="t-body-sm muted" style={{ marginTop: 8 }}>Rincian per siswa dan unduhan CSV ada di tab Absensi.</p>
        </section>
      </main>
      <Footer />
    </>
  );
}
