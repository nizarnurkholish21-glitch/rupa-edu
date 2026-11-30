import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { NotConfigured } from '@/components/NotConfigured';
import { supabaseConfig } from '@/lib/config';
import { getCurrentUser } from '@/lib/auth';
import { myClasses } from '@/lib/lms/queries';
import { CreateClassForm } from './CreateClassForm';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Kelas', robots: { index: false } };

export default async function KelasPage() {
  if (!supabaseConfig()) return (<><Header /><main id="konten" className="container" style={{ paddingTop: 48 }}><h1 className="t-heading-1">Kelas</h1><NotConfigured what="Kelas" /></main><Footer /></>);
  const user = await getCurrentUser();
  if (!user) redirect('/masuk?lanjut=/kelas');
  const classes = await myClasses();
  const teacherSchools = user.memberships.filter((m) => (m.role === 'teacher' || m.role === 'school_admin') && m.school_id)
    .map((m) => ({ id: m.school_id!, name: m.school_name ?? 'Sekolah' }))
    .filter((s, i, a) => a.findIndex((x) => x.id === s.id) === i);
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48 }}>
        <h1 className="t-heading-1">Kelas</h1>
        {classes.length === 0 ? (
          <p className="muted" style={{ marginTop: 8 }}>Belum ada kelas. {teacherSchools.length ? 'Buat kelas pertama di bawah.' : <>Punya kode kelas? <Link href="/gabung">Gabung dengan kode</Link>.</>}</p>
        ) : (
          <ul className="grid-3" style={{ listStyle: 'none', padding: 0, marginTop: 24 }}>
            {classes.map((c) => (
              <li key={c.id} className="card">
                <p className="t-title"><Link href={`/kelas/${c.id}`}>{c.name} · {c.subject}</Link></p>
                <p className="t-body-sm muted" style={{ marginTop: 4 }}>Kelas {c.grade}{c.school_name ? ` · ${c.school_name}` : ''}</p>
              </li>
            ))}
          </ul>
        )}
        <p style={{ marginTop: 24 }}><Link href="/gabung">Gabung kelas lain dengan kode</Link></p>
        {teacherSchools.length ? (
          <section aria-labelledby="judul-buat" style={{ marginTop: 40, maxWidth: 720 }}>
            <h2 id="judul-buat" className="t-heading-2" style={{ marginBottom: 12 }}>Buat kelas baru</h2>
            <p className="t-body-sm muted" style={{ marginBottom: 16 }}>Anda otomatis menjadi guru kelas ini. Setelah dibuat, bagikan kode kelas kepada siswa.</p>
            <CreateClassForm schools={teacherSchools} />
          </section>
        ) : null}
      </main>
      <Footer />
    </>
  );
}
