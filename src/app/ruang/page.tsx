import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { supabaseConfig } from '@/lib/config';
import { getCurrentUser, ROLE_LABEL } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { myClasses } from '@/lib/lms/queries';
import { formatDateTime, isPast } from '@/lib/lms/format';

export const metadata: Metadata = { title: 'Ruang saya', robots: { index: false } };

// Fitur yang belum dibangun ditampilkan jujur sebagai rencana.
const LATER: { label: string; phase: string; roles: string[] }[] = [
  { label: 'Tutor AI bersumber dari buku', phase: 'Fase 3', roles: ['teacher', 'student'] },
  { label: 'Analitik nilai dan kehadiran, notifikasi email/WhatsApp', phase: 'Fase 5', roles: ['teacher', 'school_admin'] },
];

export default async function RuangPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  if (!supabaseConfig()) {
    return (<><Header /><main id="konten" className="container" style={{ paddingTop: 48 }}><h1 className="t-heading-1">Ruang saya</h1>
      <div className="notice" style={{ marginTop: 24, maxWidth: '68ch' }}><strong>Layanan akun belum dikonfigurasi</strong>Ruang pribadi aktif setelah Supabase dihubungkan.</div></main><Footer /></>);
  }
  const user = await getCurrentUser();
  if (!user) return null; // middleware sudah mengalihkan ke /masuk
  const { ok } = await searchParams;
  const roles = new Set(user.memberships.map((m) => m.role));
  const db = await createServerSupabase();
  const classes = await myClasses();
  const { data: sec } = await db.rpc('my_security');
  const security = (sec ?? {}) as { mfa?: boolean; manager?: boolean };
  const { data: taught } = await db.from('class_teachers').select('class_id').eq('user_id', user.id);
  const teachIds = (taught ?? []).map((t) => t.class_id as string);
  const { data: enrolled } = await db.from('enrollments').select('class_id').eq('student_id', user.id);
  const learnIds = (enrolled ?? []).map((e) => e.class_id as string);
  const clsName = new Map(classes.map((c) => [c.id, `${c.name} · ${c.subject}`]));

  // Guru: pengumpulan yang belum dinilai.
  let toGrade: { assignment_id: string; class_id: string; title: string; n: number }[] = [];
  if (teachIds.length) {
    const [{ data: subs }, { data: grades }, { data: asg }] = await Promise.all([
      db.from('submissions').select('id,assignment_id,class_id').in('class_id', teachIds),
      db.from('grades').select('submission_id').in('class_id', teachIds),
      db.from('assignments').select('id,title').in('class_id', teachIds),
    ]);
    const graded = new Set((grades ?? []).map((g) => g.submission_id as string));
    const title = new Map((asg ?? []).map((a) => [a.id as string, a.title as string]));
    const byA = new Map<string, { assignment_id: string; class_id: string; title: string; n: number }>();
    for (const s of subs ?? []) {
      if (graded.has(s.id as string)) continue;
      const k = s.assignment_id as string;
      const cur = byA.get(k) ?? { assignment_id: k, class_id: s.class_id as string, title: title.get(k) ?? 'Tugas', n: 0 };
      cur.n++; byA.set(k, cur);
    }
    toGrade = [...byA.values()].sort((a, b) => b.n - a.n);
  }

  // Siswa: tugas belum dikumpulkan dan nilai terbaru.
  let upcoming: { id: string; class_id: string; title: string; due_at: string | null }[] = [];
  let recent: { assignment_id: string; class_id: string; title: string; score: number; max: number; graded_at: string }[] = [];
  if (learnIds.length) {
    const [{ data: asg }, { data: subs }] = await Promise.all([
      db.from('assignments').select('id,class_id,title,due_at,max_points').in('class_id', learnIds).eq('published', true),
      db.from('submissions').select('id,assignment_id').eq('student_id', user.id),
    ]);
    const done = new Set((subs ?? []).map((s) => s.assignment_id as string));
    upcoming = (asg ?? []).filter((a) => !done.has(a.id as string))
      .map((a) => ({ id: a.id as string, class_id: a.class_id as string, title: a.title as string, due_at: a.due_at as string | null }))
      .sort((a, b) => (a.due_at ?? '9999').localeCompare(b.due_at ?? '9999')).slice(0, 8);
    const subIds = (subs ?? []).map((s) => s.id as string);
    if (subIds.length) {
      const { data: gr } = await db.from('grades').select('submission_id,score,graded_at').in('submission_id', subIds).order('graded_at', { ascending: false }).limit(5);
      const subToA = new Map((subs ?? []).map((s) => [s.id as string, s.assignment_id as string]));
      const aInfo = new Map((asg ?? []).map((a) => [a.id as string, a]));
      recent = (gr ?? []).map((g) => {
        const a = aInfo.get(subToA.get(g.submission_id as string) ?? '');
        return { assignment_id: (a?.id as string) ?? '', class_id: (a?.class_id as string) ?? '', title: (a?.title as string) ?? 'Tugas', score: Number(g.score), max: Number(a?.max_points ?? 100), graded_at: g.graded_at as string };
      }).filter((r) => r.assignment_id);
    }
  }

  const later = LATER.filter((l) => l.roles.some((r) => roles.has(r as never)));
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start' }}>
          <div>
            <h1 className="t-heading-1">Halo, {user.displayName}</h1>
            <p className="muted" style={{ marginTop: 8 }}>
              {user.memberships.length ? user.memberships.map((m) => `${ROLE_LABEL[m.role]}${m.school_name ? ` · ${m.school_name}` : ''}`).join(' · ') : 'Akun Anda belum terhubung ke sekolah atau kelas mana pun.'}
            </p>
          </div>
          <form action="/keluar" method="post"><button className="btn btn-secondary" type="submit">Keluar</button></form>
        </div>
        {security.manager && !security.mfa ? <div className="notice notice-danger" role="alert" style={{ marginTop: 24 }}><strong>Amankan akun pengelola</strong>Akun Anda punya kewenangan admin. Aktifkan <Link href="/akun/keamanan">verifikasi dua langkah</Link> agar akun tetap aman walau kata sandi bocor.</div> : null}
        {ok === 'guru' ? <div className="notice" role="status" style={{ marginTop: 24 }}><strong>Anda terdaftar sebagai guru</strong>Buat kelas pertama di halaman <Link href="/kelas">Kelas</Link>, lalu bagikan kode kelasnya kepada siswa.</div> : null}

        <div style={{ display: 'grid', gap: 40, marginTop: 32 }}>
          <section aria-labelledby="judul-kelas">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
              <h2 id="judul-kelas" className="t-heading-2">Kelas</h2>
              <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {roles.has('teacher') || roles.has('school_admin') ? <Link className="btn btn-primary" href="/kelas">Kelola / buat kelas</Link> : null}
                {roles.has('teacher') || roles.has('school_admin') ? <Link className="btn btn-secondary" href="/guru/modul">Modul ajar per bab</Link> : null}
                {roles.has('teacher') || roles.has('school_admin') || roles.has('super_admin') ? <Link className="btn btn-secondary" href="/guru/administrasi">Administrasi Guru</Link> : null}
                <Link className="btn btn-secondary" href="/gabung">Gabung dengan kode</Link>
              </span>
            </div>
            {classes.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Belum ada kelas.</p> : (
              <ul className="grid-3" style={{ listStyle: 'none', padding: 0, marginTop: 12 }}>
                {classes.map((c) => <li key={c.id} className="card"><p className="t-title"><Link href={`/kelas/${c.id}`}>{c.name} · {c.subject}</Link></p>
                  <p className="t-body-sm muted">Kelas {c.grade}{teachIds.includes(c.id) ? ' · Anda mengampu' : ''}</p></li>)}
              </ul>
            )}
          </section>

          {teachIds.length ? (
            <section aria-labelledby="judul-nilai">
              <h2 id="judul-nilai" className="t-heading-2">Perlu dinilai</h2>
              {toGrade.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Semua pengumpulan sudah dinilai.</p> : (
                <ul className="list-plain" style={{ marginTop: 12 }}>
                  {toGrade.map((t) => <li key={t.assignment_id} className="card"><Link href={`/kelas/${t.class_id}/tugas/${t.assignment_id}`}>{t.title}</Link> <span className="muted">· {clsName.get(t.class_id)} · {t.n} belum dinilai</span></li>)}
                </ul>
              )}
            </section>
          ) : null}

          {learnIds.length ? (
            <>
              <section aria-labelledby="judul-tugas">
                <h2 id="judul-tugas" className="t-heading-2">Tugas yang belum dikumpulkan</h2>
                {upcoming.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Tidak ada. Hebat!</p> : (
                  <ul className="list-plain" style={{ marginTop: 12 }}>
                    {upcoming.map((a) => <li key={a.id} className="card"><Link href={`/kelas/${a.class_id}/tugas/${a.id}`}>{a.title}</Link>
                      <span className="muted"> · {clsName.get(a.class_id)} · tenggat {formatDateTime(a.due_at)}{isPast(a.due_at) ? ' (lewat)' : ''}</span></li>)}
                  </ul>
                )}
              </section>
              <section aria-labelledby="judul-terbaru">
                <h2 id="judul-terbaru" className="t-heading-2">Nilai dan umpan balik terbaru</h2>
                {recent.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Belum ada nilai.</p> : (
                  <ul className="list-plain" style={{ marginTop: 12 }}>
                    {recent.map((r) => <li key={r.assignment_id} className="card"><Link href={`/kelas/${r.class_id}/tugas/${r.assignment_id}`}>{r.title}</Link>
                      <span className="muted"> · {r.score}/{r.max} · {formatDateTime(r.graded_at)}</span></li>)}
                  </ul>
                )}
              </section>
            </>
          ) : null}

          <section aria-labelledby="judul-karya" className="card">
            <h2 id="judul-karya" className="t-title">Jejak Karya</h2>
            <p className="t-body-sm muted" style={{ marginTop: 4 }}>
              {roles.has('guardian') ? 'Lihat karya anak Anda dan berikan persetujuan tayang di Galeri. ' : 'Portofolio karya, sketsa, dan proses berkaryamu. '}
              <Link href="/karya">Buka Jejak Karya</Link> · <Link href="/art-lab">Art Lab</Link> · <Link href="/galeri">Galeri</Link>
            </p>
          </section>

          {roles.has('super_admin') || roles.has('school_admin') || roles.has('moderator') ? (
            <section aria-labelledby="judul-admin">
              <h2 id="judul-admin" className="t-heading-2">Pengelolaan</h2>
              <ul style={{ marginTop: 8, paddingLeft: 20 }}>
                {roles.has('super_admin') || roles.has('school_admin') ? <li><Link href="/admin/sekolah">Kelola sekolah dan kode guru</Link></li> : null}
                {roles.has('super_admin') || roles.has('school_admin') ? <li><Link href="/admin/administrasi">Administrasi Guru: akses, kop sekolah, kalender akademik{roles.has('super_admin') ? ', CP resmi' : ''}</Link></li> : null}
                {roles.has('super_admin') || roles.has('moderator') ? <li><Link href="/admin/buku">Kelola buku</Link></li> : null}
                {roles.has('super_admin') || roles.has('moderator') ? <li><Link href="/admin/pengetahuan">Kelola pengetahuan & Warna Nusantara</Link></li> : null}
                <li><Link href="/karya/moderasi">Laporan karya di Galeri</Link></li>
                {roles.has('super_admin') ? <li><Link href="/status">Status layanan</Link></li> : null}
                <li><Link href="/akun/keamanan">Keamanan akun (verifikasi dua langkah)</Link></li>
              </ul>
            </section>
          ) : null}

          {later.length ? (
            <section aria-labelledby="judul-rencana">
              <h2 id="judul-rencana" className="t-heading-2">Segera hadir</h2>
              <ul style={{ marginTop: 8, paddingLeft: 20 }}>{later.map((l) => <li key={l.label} className="muted">{l.label} · {l.phase}</li>)}</ul>
            </section>
          ) : null}
        </div>
      </main>
      <Footer />
    </>
  );
}
