import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { ClassShell, Paragraphs } from '@/components/lms/ClassShell';
import { DeleteButton } from '@/components/lms/DeleteButton';
import { PublishToggle, StatusBadge } from '@/components/lms/PublishToggle';
import { SubmissionForm } from '@/components/lms/SubmissionForm';
import { supabaseConfig } from '@/lib/config';
import { fromSubmission } from '@/app/karya/actions';
import { loadClass } from '@/lib/lms/load';
import { classGrades, classSubmissions, getAssignment, roster, signedImageUrls } from '@/lib/lms/queries';
import { formatDateTime, isPast } from '@/lib/lms/format';
import { gradeSubmission } from '../../../actions';

export const metadata: Metadata = { title: 'Tugas', robots: { index: false } };

type Props = { params: Promise<{ id: string; tid: string }>; searchParams: Promise<{ siswa?: string; ok?: string }> };

export default async function TugasPage({ params, searchParams }: Props) {
  const { id, tid } = await params;
  const { siswa, ok } = await searchParams;
  const { cls, role, isTeacher, user } = await loadClass(id);
  const a = await getAssignment(tid);
  if (!a || a.class_id !== id) notFound();
  const here = `/kelas/${id}/tugas/${tid}`;
  const [subs, grades] = await Promise.all([classSubmissions(id, tid), classGrades(id)]);

  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48 }}>
        <ClassShell cls={cls} role={role} tab="tugas">
          {ok ? <div className="notice" role="status" style={{ marginBottom: 24 }}><strong>Tugas tersimpan sebagai draf</strong>Periksa isinya, lalu klik Terbitkan agar siswa bisa mengumpulkan.</div> : null}
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <div>
              <h2 className="t-heading-2">{a.title} {isTeacher ? <StatusBadge published={a.published} /> : null}</h2>
              <p className="t-body-sm muted" style={{ marginTop: 4 }}>Tenggat {formatDateTime(a.due_at)} · Skor maks {a.max_points}{isPast(a.due_at) ? ' · tenggat sudah lewat' : ''}</p>
            </div>
            {isTeacher ? <div style={{ display: 'flex', gap: 8 }}><PublishToggle table="assignments" id={tid} published={a.published} back={here} /><DeleteButton table="assignments" id={tid} back={`/kelas/${id}?tab=tugas`} label="Hapus tugas" /></div> : null}
          </div>
          {a.instructions ? <div style={{ marginTop: 16 }}><Paragraphs text={a.instructions} /></div> : null}
          {a.rubric.length ? (
            <details className="panel" style={{ marginTop: 16, maxWidth: 720 }} open={!isTeacher}>
              <summary>Rubrik penilaian</summary>
              <table className="table" style={{ marginTop: 8 }}>
                <thead><tr><th>Kriteria</th><th>Skor maks</th><th>Deskripsi</th></tr></thead>
                <tbody>{a.rubric.map((r) => <tr key={r.kriteria}><td>{r.kriteria}</td><td>{r.skor_maks}</td><td>{r.deskripsi}</td></tr>)}</tbody>
              </table>
            </details>
          ) : null}

          <div style={{ marginTop: 32 }}>
            {role === 'siswa' ? await StudentPart({ classId: id, a, userId: user.id, sub: subs.find((s) => s.student_id === user.id), grades }) : null}
            {isTeacher || role === 'admin' ? await TeacherPart({ classId: id, a, subs, grades, selected: siswa, canGrade: isTeacher }) : null}
            {role === 'wali' ? await GuardianPart({ a, subs, grades }) : null}
          </div>
          <p style={{ marginTop: 32 }}><Link href={`/kelas/${id}?tab=tugas`}>← Kembali ke daftar tugas</Link></p>
        </ClassShell>
      </main>
      <Footer />
    </>
  );
}

type A = NonNullable<Awaited<ReturnType<typeof getAssignment>>>;
type Subs = Awaited<ReturnType<typeof classSubmissions>>;
type Grades = Awaited<ReturnType<typeof classGrades>>;

function GradeView({ g, a }: { g: NonNullable<ReturnType<Grades['get']>>; a: A }) {
  return (
    <section aria-labelledby="judul-nilai" className="card" style={{ maxWidth: 720 }}>
      <h3 id="judul-nilai" className="t-title">Nilai: {g.score} / {a.max_points}</h3>
      {g.rubric_scores.length ? (
        <table className="table" style={{ marginTop: 8 }}>
          <tbody>{g.rubric_scores.map((r) => <tr key={r.kriteria}><td>{r.kriteria}</td><td>{r.skor} / {a.rubric.find((x) => x.kriteria === r.kriteria)?.skor_maks ?? '—'}</td></tr>)}</tbody>
        </table>
      ) : null}
      {g.feedback ? <div style={{ marginTop: 12 }}><p className="t-body-sm muted">Umpan balik guru</p><Paragraphs text={g.feedback} /></div> : null}
      <p className="t-body-sm muted" style={{ marginTop: 8 }}>Dinilai {formatDateTime(g.graded_at)}</p>
    </section>
  );
}

async function StudentPart({ classId, a, userId, sub, grades }: { classId: string; a: A; userId: string; sub?: Subs[number]; grades: Grades }) {
  const cfg = supabaseConfig()!;
  const g = sub ? grades.get(sub.id) : undefined;
  const urls = await signedImageUrls(sub?.images ?? []);
  return (
    <div style={{ display: 'grid', gap: 24 }}>
      {g ? <GradeView g={g} a={a} /> : null}
      <section aria-labelledby="judul-kumpul" style={{ maxWidth: 720 }}>
        <h3 id="judul-kumpul" className="t-title" style={{ marginBottom: 12 }}>{sub ? `Pengumpulanmu (${formatDateTime(sub.updated_at)})` : 'Kumpulkan tugas'}</h3>
        {isPast(a.due_at) && !sub ? <p className="t-body-sm muted" style={{ marginBottom: 8 }}>Tenggat sudah lewat, tetapi kamu masih bisa mengumpulkan. Guru melihat waktunya.</p> : null}
        <SubmissionForm supabaseUrl={cfg.url} anonKey={cfg.anonKey} classId={classId} assignmentId={a.id} userId={userId} maxImages={a.max_images}
          locked={Boolean(g)} initialBody={sub?.body ?? ''} initialImages={(sub?.images ?? []).map((p) => ({ path: p, url: urls.get(p) ?? null }))} />
      </section>
      {sub ? (
        <section className="card" aria-labelledby="judul-jejak">
          <h3 id="judul-jejak" className="t-title">Simpan ke Jejak Karya</h3>
          <p className="t-body-sm muted" style={{ marginTop: 4 }}>Salin foto dan catatan pengumpulan ini ke portofoliomu (pribadi). Kamu bisa melengkapi cerita prosesnya dan memilih siapa yang boleh melihat.</p>
          <form action={fromSubmission} style={{ marginTop: 12 }}><input type="hidden" name="submission_id" value={sub.id} /><button className="btn btn-secondary" type="submit">Simpan ke Jejak Karya</button></form>
        </section>
      ) : null}
    </div>
  );
}

async function TeacherPart({ classId, a, subs, grades, selected, canGrade }: { classId: string; a: A; subs: Subs; grades: Grades; selected?: string; canGrade: boolean }) {
  const people = await roster(classId);
  const name = new Map(people.map((p) => [p.student_id, p.display_name]));
  const sel = subs.find((s) => s.student_id === selected);
  const urls = sel ? await signedImageUrls(sel.images) : new Map<string, string>();
  const g = sel ? grades.get(sel.id) : undefined;
  return (
    <div style={{ display: 'grid', gap: 32 }}>
      <section aria-labelledby="judul-kumpulan">
        <h3 id="judul-kumpulan" className="t-title">Pengumpulan ({subs.length} dari {people.length} siswa)</h3>
        <table className="table" style={{ marginTop: 8, maxWidth: 820 }}>
          <thead><tr><th>Siswa</th><th>Dikumpulkan</th><th>Nilai</th><th></th></tr></thead>
          <tbody>
            {people.map((p) => {
              const s = subs.find((x) => x.student_id === p.student_id);
              const late = s && a.due_at && new Date(s.submitted_at) > new Date(a.due_at);
              return (
                <tr key={p.student_id} aria-current={selected === p.student_id ? 'true' : undefined}>
                  <td>{p.display_name}</td>
                  <td>{s ? <>{formatDateTime(s.submitted_at)}{late ? <span className="badge badge-off" style={{ marginLeft: 4 }}>Terlambat</span> : null}</> : <span className="muted">Belum</span>}</td>
                  <td>{s && grades.get(s.id) ? grades.get(s.id)!.score : '—'}</td>
                  <td>{s ? <Link href={`/kelas/${classId}/tugas/${a.id}?siswa=${p.student_id}#nilai`}>{grades.get(s.id) ? 'Lihat/ubah' : 'Nilai'}</Link> : null}</td>
                </tr>
              );
            })}
            {people.length === 0 ? <tr><td colSpan={4} className="muted">Belum ada siswa di kelas ini.</td></tr> : null}
          </tbody>
        </table>
      </section>

      {sel ? (
        <section id="nilai" aria-labelledby="judul-menilai" style={{ maxWidth: 820 }}>
          <h3 id="judul-menilai" className="t-title">Karya {name.get(sel.student_id) ?? 'siswa'}</h3>
          <p className="t-body-sm muted">Diperbarui {formatDateTime(sel.updated_at)}</p>
          {sel.body ? <div style={{ marginTop: 12 }}><Paragraphs text={sel.body} /></div> : null}
          {sel.images.length ? (
            <div className="thumbs thumbs-lg" style={{ marginTop: 12 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {sel.images.map((p, i) => urls.get(p) ? <a key={p} href={urls.get(p)} target="_blank" rel="noreferrer"><img src={urls.get(p)} alt={`Foto karya ${i + 1}`} /></a> : null)}
            </div>
          ) : null}
          {canGrade ? (
            <div className="card" style={{ marginTop: 16 }}>
              <ActionForm action={gradeSubmission} submit={g ? 'Perbarui nilai' : 'Simpan nilai'} resetOnOk={false}>
                <input type="hidden" name="submission_id" value={sel.id} />
                {a.rubric.length ? a.rubric.map((r, i) => (
                  <div key={r.kriteria} className="row">
                    <div className="field" style={{ flex: '2 1 260px' }}><span><strong>{r.kriteria}</strong>{r.deskripsi ? <span className="muted"> · {r.deskripsi}</span> : null}</span></div>
                    <div className="field" style={{ flex: '0 0 160px' }}><label htmlFor={`nilai_${i}`}>Skor (0–{r.skor_maks})</label>
                      <input id={`nilai_${i}`} name={`nilai_${i}`} inputMode="decimal" required defaultValue={g?.rubric_scores.find((x) => x.kriteria === r.kriteria)?.skor ?? ''} /></div>
                  </div>
                )) : (
                  <div className="field" style={{ maxWidth: 200 }}><label htmlFor="score">Nilai (0–{a.max_points})</label><input id="score" name="score" inputMode="decimal" required defaultValue={g?.score ?? ''} /></div>
                )}
                <div className="field"><label htmlFor="feedback">Umpan balik untuk siswa</label><textarea id="feedback" name="feedback" maxLength={4000} defaultValue={g?.feedback ?? ''} placeholder="Apa yang sudah baik, dan satu hal yang bisa ditingkatkan." /></div>
                <p className="t-body-sm muted">Nilai langsung terlihat oleh siswa dan orang tua/walinya. Setelah dinilai, siswa tidak bisa mengubah pengumpulannya.</p>
              </ActionForm>
            </div>
          ) : g ? <GradeView g={g} a={a} /> : null}
        </section>
      ) : null}
    </div>
  );
}

async function GuardianPart({ a, subs, grades }: { a: A; subs: Subs; grades: Grades }) {
  if (!subs.length) return <p className="muted">Anak Anda belum mengumpulkan tugas ini.</p>;
  return (
    <div style={{ display: 'grid', gap: 24 }}>
      {await Promise.all(subs.map(async (s) => {
        const urls = await signedImageUrls(s.images);
        const g = grades.get(s.id);
        return (
          <section key={s.id} className="card" style={{ maxWidth: 720 }}>
            <p className="t-title">Dikumpulkan {formatDateTime(s.submitted_at)}</p>
            {s.body ? <div style={{ marginTop: 8 }}><Paragraphs text={s.body} /></div> : null}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <div className="thumbs" style={{ marginTop: 8 }}>{s.images.map((p) => urls.get(p) ? <img key={p} src={urls.get(p)} alt="Foto karya" /> : null)}</div>
            {g ? <div style={{ marginTop: 12 }}><GradeView g={g} a={a} /></div> : <p className="muted" style={{ marginTop: 8 }}>Belum dinilai.</p>}
          </section>
        );
      }))}
    </div>
  );
}
