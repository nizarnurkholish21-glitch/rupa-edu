import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { ClassShell, Paragraphs } from '@/components/lms/ClassShell';
import { DeleteButton } from '@/components/lms/DeleteButton';
import { PublishToggle, StatusBadge } from '@/components/lms/PublishToggle';
import { loadClass } from '@/lib/lms/load';
import { chapterOptions, classAssignments, classModules, classQuizzes, moduleLessons } from '@/lib/lms/queries';
import { formatDate, formatDateTime } from '@/lib/lms/format';
import { createLesson } from '../../../actions';

export const metadata: Metadata = { title: 'Modul', robots: { index: false } };

export default async function ModulPage({ params, searchParams }: { params: Promise<{ id: string; mid: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { id, mid } = await params;
  const { ok } = await searchParams;
  const { cls, role, isTeacher } = await loadClass(id);
  const mod = (await classModules(id)).find((m) => m.id === mid);
  if (!mod) notFound();
  const [lessons, asg, qz, books] = await Promise.all([moduleLessons(mid), classAssignments(id), classQuizzes(id), isTeacher ? chapterOptions() : Promise.resolve([])]);
  const here = `/kelas/${id}/modul/${mid}`;
  const tasks = asg.filter((a) => a.module_id === mid), quizzes = qz.filter((q) => q.module_id === mid);

  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48 }}>
        <ClassShell cls={cls} role={role}>
          {ok ? <div className="notice" role="status" style={{ marginBottom: 24 }}><strong>Modul dibuat</strong>Tambahkan materi, lalu terbitkan modul agar terlihat siswa.</div> : null}
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <div>
              <h2 className="t-heading-2">Pekan {mod.week_no}: {mod.title} {isTeacher ? <StatusBadge published={mod.published} /> : null}</h2>
              {mod.starts_on ? <p className="t-body-sm muted">Mulai {formatDate(mod.starts_on)}</p> : null}
            </div>
            {isTeacher ? <div style={{ display: 'flex', gap: 8 }}><PublishToggle table="modules" id={mid} published={mod.published} back={here} /><DeleteButton table="modules" id={mid} back={`/kelas/${id}`} label="Hapus modul" /></div> : null}
          </div>
          {mod.summary ? <div style={{ marginTop: 12 }}><Paragraphs text={mod.summary} /></div> : null}

          <section aria-labelledby="judul-materi" style={{ marginTop: 32 }}>
            <h3 id="judul-materi" className="t-title">Materi</h3>
            {lessons.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Belum ada materi.</p> : (
              <ul className="list-plain" style={{ marginTop: 12 }}>
                {lessons.map((l) => (
                  <li key={l.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <span><Link href={`/kelas/${id}/materi/${l.id}`}>{l.title}</Link> {l.chapter_id ? <span className="badge badge-kind">Buku</span> : null} {isTeacher ? <StatusBadge published={l.published} /> : null}</span>
                    {isTeacher ? <span style={{ display: 'flex', gap: 8 }}><PublishToggle table="lessons" id={l.id} published={l.published} back={here} /><DeleteButton table="lessons" id={l.id} back={here} /></span> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {tasks.length || quizzes.length ? (
            <section aria-labelledby="judul-tugas-modul" style={{ marginTop: 32 }}>
              <h3 id="judul-tugas-modul" className="t-title">Tugas dan kuis pekan ini</h3>
              <ul style={{ marginTop: 8, paddingLeft: 20 }}>
                {tasks.map((a) => <li key={a.id}><Link href={`/kelas/${id}/tugas/${a.id}`}>{a.title}</Link> <span className="muted">· tenggat {formatDateTime(a.due_at)}</span></li>)}
                {quizzes.map((q) => <li key={q.id}><Link href={`/kelas/${id}/kuis/${q.id}`}>Kuis: {q.title}</Link></li>)}
              </ul>
            </section>
          ) : null}

          {isTeacher ? (
            <details className="panel" style={{ marginTop: 32 }} open={lessons.length === 0}>
              <summary>Tambah materi</summary>
              <div style={{ marginTop: 16 }}>
                <ActionForm action={createLesson} submit="Tambah materi">
                  <input type="hidden" name="class_id" value={id} /><input type="hidden" name="module_id" value={mid} />
                  <div className="field"><label htmlFor="ltitle">Judul materi</label><input id="ltitle" name="title" required maxLength={160} /></div>
                  <div className="field">
                    <label htmlFor="chapter_id">Bab buku (opsional)</label>
                    <select id="chapter_id" name="chapter_id" defaultValue="">
                      <option value="">Tanpa buku</option>
                      {books.map((b) => (
                        <optgroup key={b.book_id} label={b.book_title}>
                          {b.chapters.map((c) => <option key={c.id} value={c.id}>{c.kind === 'unit' ? 'Unit' : 'Bab'} {c.ordinal}: {c.title}</option>)}
                        </optgroup>
                      ))}
                    </select>
                    <span className="hint">Siswa mendapat tautan langsung ke halaman awal bab di Perpustakaan.</span>
                  </div>
                  <div className="field"><label htmlFor="lbody">Isi materi</label><textarea id="lbody" name="body" maxLength={20000} style={{ minHeight: 200 }} />
                    <span className="hint">Teks biasa. Pisahkan paragraf dengan baris kosong.</span></div>
                </ActionForm>
              </div>
            </details>
          ) : null}
          <p style={{ marginTop: 32 }}><Link href={`/kelas/${id}`}>← Kembali ke kelas</Link></p>
        </ClassShell>
      </main>
      <Footer />
    </>
  );
}
