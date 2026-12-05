import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { ClassShell, Paragraphs, TABS, type TabId } from '@/components/lms/ClassShell';
import { DeleteButton } from '@/components/lms/DeleteButton';
import { StatusBadge } from '@/components/lms/PublishToggle';
import { loadClass } from '@/lib/lms/load';
import { Absensi } from '@/components/lms/Absensi';
import { ArenaKelas } from '@/components/lms/ArenaKelas';
import { DaftarSiswa } from '@/components/lms/DaftarSiswa';
import {
  classAnnouncements, classAssignments, classAttempts, classGrades, classModules, classQuizzes, classSubmissions, roster,
} from '@/lib/lms/queries';
import { dayKey, formatDate, formatDateTime, isPast, prettyCode } from '@/lib/lms/format';
import { createAnnouncement, createGuardianInvite, createModule, setJoin } from '../actions';

export const metadata: Metadata = { title: 'Kelas', robots: { index: false } };

const OK: Record<string, string> = {
  bergabung: 'Kamu sudah bergabung di kelas ini.', kelas: 'Kelas dibuat. Bagikan kode kelas di bawah kepada siswa.',
};

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; ok?: string }> };

export default async function KelasDetailPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { tab: rawTab, ok } = await searchParams;
  const { cls, role, isTeacher, user } = await loadClass(id);
  const tab: TabId = (TABS.find((t) => t.id === rawTab)?.id ?? 'beranda') as TabId;
  const here = `/kelas/${id}`;

  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48 }}>
        <ClassShell cls={cls} role={role} tab={tab}>
          {ok && OK[ok] ? <div className="notice" role="status" style={{ marginBottom: 24 }}><strong>Berhasil</strong>{OK[ok]}</div> : null}
          {tab === 'beranda' ? <Beranda classId={id} isTeacher={isTeacher} here={here} /> : null}
          {tab === 'tugas' ? <Tugas classId={id} isTeacher={isTeacher} role={role} userId={user.id} /> : null}
          {tab === 'kuis' ? <Kuis classId={id} isTeacher={isTeacher} userId={user.id} /> : null}
          {tab === 'arena' ? <ArenaKelas classId={id} isTeacher={isTeacher} /> : null}
          {tab === 'kalender' ? <Kalender classId={id} /> : null}
          {tab === 'absensi' ? <Absensi classId={id} manage={isTeacher || role === 'admin'} canOpen={isTeacher} userId={user.id} /> : null}
          {tab === 'nilai' ? <Nilai classId={id} isTeacher={isTeacher || role === 'admin'} /> : null}
          {tab === 'anggota' && (isTeacher || role === 'admin') ? <><Anggota classId={id} code={cls.join_code} enabled={cls.join_enabled} canEdit={isTeacher} /><div style={{ marginTop: 40 }}><DaftarSiswa classId={id} namaKelas={cls.name} canEdit={isTeacher} /></div></> : null}
        </ClassShell>
      </main>
      <Footer />
    </>
  );
}

async function Beranda({ classId, isTeacher, here }: { classId: string; isTeacher: boolean; here: string }) {
  const [anns, mods] = await Promise.all([classAnnouncements(classId), classModules(classId)]);
  return (
    <div className="stack" style={{ display: 'grid', gap: 40 }}>
      <section aria-labelledby="judul-modul">
        <h2 id="judul-modul" className="t-heading-2">Modul pekanan</h2>
        {mods.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>{isTeacher ? 'Belum ada modul. Buat modul pekan pertama di bawah.' : 'Guru belum menerbitkan modul.'}</p> : (
          <ul className="list-plain" style={{ marginTop: 12 }}>
            {mods.map((m) => (
              <li key={m.id} className="card">
                <p className="t-title"><Link href={`/kelas/${classId}/modul/${m.id}`}>Pekan {m.week_no}: {m.title}</Link> {isTeacher ? <StatusBadge published={m.published} /> : null}</p>
                {m.starts_on ? <p className="t-body-sm muted">Mulai {formatDate(m.starts_on)}</p> : null}
                {m.summary ? <p className="t-body-sm" style={{ marginTop: 4 }}>{m.summary}</p> : null}
              </li>
            ))}
          </ul>
        )}
        {isTeacher ? (
          <details className="panel" style={{ marginTop: 16 }}>
            <summary>Buat modul baru</summary>
            <div style={{ marginTop: 16 }}>
              <ActionForm action={createModule} submit="Buat modul">
                <input type="hidden" name="class_id" value={classId} />
                <div className="row">
                  <div className="field" style={{ flex: '0 0 120px' }}><label htmlFor="week_no">Pekan ke-</label><input id="week_no" name="week_no" type="number" min={1} max={60} defaultValue={mods.length + 1} required /></div>
                  <div className="field"><label htmlFor="mtitle">Judul modul</label><input id="mtitle" name="title" required maxLength={160} placeholder="Garis dan arsiran" /></div>
                  <div className="field" style={{ flex: '0 0 180px' }}><label htmlFor="starts_on">Tanggal mulai</label><input id="starts_on" name="starts_on" type="date" /></div>
                </div>
                <div className="field"><label htmlFor="summary">Ringkasan / tujuan pembelajaran</label><textarea id="summary" name="summary" maxLength={2000} /></div>
              </ActionForm>
            </div>
          </details>
        ) : null}
      </section>

      <section aria-labelledby="judul-umum">
        <h2 id="judul-umum" className="t-heading-2">Pengumuman</h2>
        {isTeacher ? (
          <details className="panel" style={{ marginTop: 12 }}>
            <summary>Tulis pengumuman</summary>
            <div style={{ marginTop: 16 }}>
              <ActionForm action={createAnnouncement} submit="Kirim pengumuman">
                <input type="hidden" name="class_id" value={classId} />
                <div className="field"><label htmlFor="atitle">Judul</label><input id="atitle" name="title" required maxLength={160} /></div>
                <div className="field"><label htmlFor="abody">Isi</label><textarea id="abody" name="body" maxLength={4000} /></div>
              </ActionForm>
            </div>
          </details>
        ) : null}
        {anns.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Belum ada pengumuman.</p> : (
          <ul className="list-plain" style={{ marginTop: 12 }}>
            {anns.map((a) => (
              <li key={a.id} className="card">
                <p className="t-title">{a.title}</p>
                <p className="t-body-sm muted" style={{ marginBottom: 8 }}>{formatDateTime(a.created_at)}</p>
                <Paragraphs text={a.body} />
                {isTeacher ? <div style={{ marginTop: 8 }}><DeleteButton table="announcements" id={a.id} back={here} /></div> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

async function Tugas({ classId, isTeacher, role, userId }: { classId: string; isTeacher: boolean; role: string; userId: string }) {
  const [list, subs, grades] = await Promise.all([classAssignments(classId), classSubmissions(classId), classGrades(classId)]);
  return (
    <section aria-labelledby="judul-tugas">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <h2 id="judul-tugas" className="t-heading-2">Tugas</h2>
        {isTeacher ? <Link className="btn btn-primary" href={`/kelas/${classId}/tugas/baru`}>Buat tugas</Link> : null}
      </div>
      {list.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Belum ada tugas.</p> : (
        <ul className="list-plain" style={{ marginTop: 12 }}>
          {list.map((a) => {
            const mine = subs.filter((s) => s.assignment_id === a.id);
            const own = mine.find((s) => s.student_id === userId);
            const graded = mine.filter((s) => grades.has(s.id)).length;
            return (
              <li key={a.id} className="card">
                <p className="t-title"><Link href={`/kelas/${classId}/tugas/${a.id}`}>{a.title}</Link> {isTeacher ? <StatusBadge published={a.published} /> : null}</p>
                <p className="t-body-sm muted" style={{ marginTop: 4 }}>
                  Tenggat {formatDateTime(a.due_at)} · Skor maks {a.max_points}
                  {isTeacher ? ` · ${mine.length} terkumpul, ${graded} dinilai` : role === 'siswa'
                    ? ` · ${own ? (grades.has(own.id) ? `Dinilai: ${grades.get(own.id)!.score}` : 'Sudah dikumpulkan') : isPast(a.due_at) ? 'Belum dikumpulkan (lewat tenggat)' : 'Belum dikumpulkan'}`
                    : ''}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

async function Kuis({ classId, isTeacher, userId }: { classId: string; isTeacher: boolean; userId: string }) {
  const list = await classQuizzes(classId);
  const attempts = await classAttempts(list.map((q) => q.id));
  return (
    <section aria-labelledby="judul-kuis">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <h2 id="judul-kuis" className="t-heading-2">Kuis</h2>
        {isTeacher ? <Link className="btn btn-primary" href={`/kelas/${classId}/kuis/baru`}>Buat kuis</Link> : null}
      </div>
      {list.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Belum ada kuis.</p> : (
        <ul className="list-plain" style={{ marginTop: 12 }}>
          {list.map((q) => {
            const mine = attempts.filter((t) => t.quiz_id === q.id && t.student_id === userId);
            const best = mine.length ? Math.max(...mine.map((t) => t.score)) : null;
            return (
              <li key={q.id} className="card">
                <p className="t-title"><Link href={`/kelas/${classId}/kuis/${q.id}`}>{q.title}</Link> {isTeacher ? <StatusBadge published={q.published} /> : null}</p>
                <p className="t-body-sm muted" style={{ marginTop: 4 }}>
                  Tenggat {formatDateTime(q.due_at)}
                  {isTeacher ? ` · ${new Set(attempts.filter((t) => t.quiz_id === q.id).map((t) => t.student_id)).size} siswa mengerjakan` : best !== null ? ` · Skormu ${best}` : ''}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

async function Kalender({ classId }: { classId: string }) {
  const [asg, qz, mods] = await Promise.all([classAssignments(classId), classQuizzes(classId), classModules(classId)]);
  const items = [
    ...asg.filter((a) => a.due_at).map((a) => ({ when: a.due_at!, label: `Tenggat tugas: ${a.title}`, href: `/kelas/${classId}/tugas/${a.id}` })),
    ...qz.filter((q) => q.due_at).map((q) => ({ when: q.due_at!, label: `Tenggat kuis: ${q.title}`, href: `/kelas/${classId}/kuis/${q.id}` })),
    ...mods.filter((m) => m.starts_on).map((m) => ({ when: m.starts_on!, label: `Mulai pekan ${m.week_no}: ${m.title}`, href: `/kelas/${classId}/modul/${m.id}` })),
  ].sort((a, b) => dayKey(a.when).localeCompare(dayKey(b.when)) || a.when.localeCompare(b.when));
  const today = dayKey(new Date().toISOString());
  const upcoming = items.filter((i) => dayKey(i.when) >= today), past = items.filter((i) => dayKey(i.when) < today);
  const group = (xs: typeof items) => [...new Set(xs.map((x) => dayKey(x.when)))].map((d) => ({ d, xs: xs.filter((x) => dayKey(x.when) === d) }));
  const List = ({ xs }: { xs: typeof items }) => (
    <ul className="list-plain" style={{ marginTop: 12 }}>
      {group(xs).map(({ d, xs: day }) => (
        <li key={d} className="card">
          <p className="t-title">{formatDate(d)}</p>
          <ul style={{ marginTop: 4, paddingLeft: 20 }}>{day.map((x) => <li key={x.href + x.label}><Link href={x.href}>{x.label}</Link>{x.when.length > 10 ? <span className="muted"> · {formatDateTime(x.when).split(', ').pop()}</span> : null}</li>)}</ul>
        </li>
      ))}
    </ul>
  );
  return (
    <section aria-labelledby="judul-kal">
      <h2 id="judul-kal" className="t-heading-2">Kalender kelas</h2>
      <p className="t-body-sm muted" style={{ marginTop: 4 }}>Dari tenggat tugas, tenggat kuis, dan tanggal mulai modul (WIB).</p>
      {upcoming.length ? <List xs={upcoming} /> : <p className="muted" style={{ marginTop: 8 }}>Tidak ada agenda mendatang.</p>}
      {past.length ? <details className="panel" style={{ marginTop: 16 }}><summary>Agenda yang sudah lewat ({past.length})</summary><List xs={past} /></details> : null}
    </section>
  );
}

async function Nilai({ classId, isTeacher }: { classId: string; isTeacher: boolean }) {
  const [asg, subs, grades, qz] = await Promise.all([classAssignments(classId), classSubmissions(classId), classGrades(classId), classQuizzes(classId)]);
  const attempts = await classAttempts(qz.map((q) => q.id));
  if (isTeacher) {
    const people = await roster(classId);
    return (
      <section aria-labelledby="judul-nilai">
        <h2 id="judul-nilai" className="t-heading-2">Buku nilai</h2>
        <p className="t-body-sm muted" style={{ marginTop: 4 }}>Tugas: nilai dari guru. Kuis: skor tertinggi siswa. Sel kosong = belum ada. <Link href={`/kelas/${classId}/analitik`}>Lihat analitik kelas</Link> (sebaran nilai, kriteria rubrik terlemah, butir kuis sulit, kehadiran per bulan).</p>
        <div style={{ overflowX: 'auto', marginTop: 12 }}>
          <table className="table">
            <thead><tr><th>Siswa</th>{asg.map((a) => <th key={a.id}>{a.title}<br /><span className="muted">/{a.max_points}</span></th>)}{qz.map((q) => <th key={q.id}>Kuis: {q.title}</th>)}</tr></thead>
            <tbody>
              {people.length === 0 ? <tr><td colSpan={1 + asg.length + qz.length} className="muted">Belum ada siswa.</td></tr> : people.map((p) => (
                <tr key={p.student_id}>
                  <td>{p.display_name}</td>
                  {asg.map((a) => {
                    const s = subs.find((x) => x.assignment_id === a.id && x.student_id === p.student_id);
                    const g = s ? grades.get(s.id) : undefined;
                    return <td key={a.id}>{g ? g.score : s ? <Link href={`/kelas/${classId}/tugas/${a.id}?siswa=${p.student_id}`}>nilai</Link> : ''}</td>;
                  })}
                  {qz.map((q) => {
                    const mine = attempts.filter((t) => t.quiz_id === q.id && t.student_id === p.student_id);
                    return <td key={q.id}>{mine.length ? `${Math.max(...mine.map((t) => t.score))}/${mine[0]!.max_score}` : ''}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  }
  const rows = asg.map((a) => { const s = subs.find((x) => x.assignment_id === a.id); return { a, s, g: s ? grades.get(s.id) : undefined }; });
  return (
    <section aria-labelledby="judul-nilai">
      <h2 id="judul-nilai" className="t-heading-2">Nilai</h2>
      <table className="table" style={{ marginTop: 12 }}>
        <thead><tr><th>Tugas / kuis</th><th>Status</th><th>Nilai</th></tr></thead>
        <tbody>
          {rows.map(({ a, s, g }) => (
            <tr key={a.id}><td><Link href={`/kelas/${classId}/tugas/${a.id}`}>{a.title}</Link></td><td>{g ? 'Dinilai' : s ? 'Dikumpulkan' : 'Belum dikumpulkan'}</td><td>{g ? `${g.score}/${a.max_points}` : '—'}</td></tr>
          ))}
          {qz.map((q) => {
            const mine = attempts.filter((t) => t.quiz_id === q.id);
            return <tr key={q.id}><td><Link href={`/kelas/${classId}/kuis/${q.id}`}>Kuis: {q.title}</Link></td><td>{mine.length ? 'Dikerjakan' : 'Belum'}</td><td>{mine.length ? `${Math.max(...mine.map((t) => t.score))}/${mine[0]!.max_score}` : '—'}</td></tr>;
          })}
          {rows.length + qz.length === 0 ? <tr><td colSpan={3} className="muted">Belum ada tugas atau kuis.</td></tr> : null}
        </tbody>
      </table>
    </section>
  );
}

async function Anggota({ classId, code, enabled, canEdit }: { classId: string; code: string | null; enabled: boolean; canEdit: boolean }) {
  const people = await roster(classId);
  return (
    <div style={{ display: 'grid', gap: 40 }}>
      <section aria-labelledby="judul-kode" className="card" style={{ maxWidth: 560 }}>
        <h2 id="judul-kode" className="t-heading-2">Kode kelas</h2>
        <p className="code-box" style={{ marginTop: 8 }}>{prettyCode(code)}</p>
        <p className="t-body-sm muted" style={{ marginTop: 4 }}>
          {enabled ? 'Siswa membuka halaman Daftar (atau Gabung bila sudah punya akun) lalu memasukkan kode ini.' : 'Pendaftaran dengan kode sedang ditutup.'}
        </p>
        {canEdit ? (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
            <form action={setJoin}><input type="hidden" name="class_id" value={classId} /><input type="hidden" name="enabled" value={enabled ? '0' : '1'} />
              <button className="btn btn-secondary" type="submit">{enabled ? 'Tutup pendaftaran' : 'Buka pendaftaran'}</button></form>
            <form action={setJoin}><input type="hidden" name="class_id" value={classId} /><input type="hidden" name="enabled" value="1" /><input type="hidden" name="rotate" value="1" />
              <button className="btn btn-secondary" type="submit">Ganti kode</button></form>
          </div>
        ) : null}
      </section>
      <section aria-labelledby="judul-siswa">
        <h2 id="judul-siswa" className="t-heading-2">Siswa ({people.length})</h2>
        {people.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Belum ada siswa yang bergabung.</p> : (
          <table className="table" style={{ marginTop: 12, maxWidth: 820 }}>
            <thead><tr><th>Nama</th><th>Bergabung</th><th>Kode wali</th></tr></thead>
            <tbody>{people.map((p) => <tr key={p.student_id}><td>{p.display_name}</td><td>{formatDateTime(p.joined_at)}</td>
              <td><ActionForm action={createGuardianInvite} submit="Buat kode wali" pendingLabel="Membuat…" resetOnOk={false} className="">
                <input type="hidden" name="class_id" value={classId} /><input type="hidden" name="student_id" value={p.student_id} />
              </ActionForm></td></tr>)}</tbody>
          </table>
        )}
        <p className="t-body-sm muted" style={{ marginTop: 8, maxWidth: '68ch' }}>Kode wali menautkan akun orang tua/wali ke siswa: wali bisa melihat nilai, memberi komentar karya, dan menyetujui karya tampil di Galeri. Berikan kode langsung kepada orang tuanya, bukan lewat siswa lain. Membuat kode baru membatalkan kode lama yang belum dipakai.</p>
      </section>
    </div>
  );
}
