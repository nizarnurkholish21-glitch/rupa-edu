import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { NotConfigured } from '@/components/NotConfigured';
import { supabaseConfig } from '@/lib/config';
import { getCurrentUser } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { prettyCode } from '@/lib/lms/format';
import { SchoolForm } from './SchoolForm';
import { rotateTeacherCode } from './actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Kelola sekolah', robots: { index: false } };

export default async function AdminSekolahPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  if (!supabaseConfig()) return (<><Header /><main id="konten" className="container" style={{ paddingTop: 48 }}><h1 className="t-heading-1">Kelola sekolah</h1><NotConfigured what="Pengelolaan sekolah" /></main><Footer /></>);
  const user = await getCurrentUser();
  if (!user) redirect('/masuk?lanjut=/admin/sekolah');
  const isSuper = user.memberships.some((m) => m.role === 'super_admin');
  const adminOf = user.memberships.filter((m) => m.role === 'school_admin').map((m) => m.school_id);
  if (!isSuper && !adminOf.length) redirect('/ruang');
  const { ok } = await searchParams;
  const db = await createServerSupabase();
  const { data: schools } = await db.from('schools').select('id,name,slug,is_demo,created_at').order('created_at');
  const visible = (schools ?? []).filter((s) => isSuper || adminOf.includes(s.id as string));
  const codes = await Promise.all(visible.map(async (s) => (await db.rpc('school_teacher_code', { p_school: s.id })).data as string | null));

  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48 }}>
        <h1 className="t-heading-1">Kelola sekolah</h1>
        <p className="t-body-sm" style={{ marginTop: 8 }}><a className="btn btn-secondary" href="/cadangan" download>Unduh cadangan data (.zip)</a> <a className="btn btn-secondary" href="/admin/kunjungan">Rekap pengunjung</a> <span className="muted">Paket database gratis tidak punya backup otomatis: unduh berkala dan simpan di penyimpanan sekolah.</span></p>
        <p className="muted" style={{ marginTop: 8, maxWidth: '68ch' }}>
          Bagikan <strong>kode guru</strong> hanya kepada guru sekolah tersebut. Dengan kode ini mereka mendaftar di halaman <Link href="/daftar">Daftar</Link>, lalu membuat kelas sendiri. Bila kode tersebar ke orang lain, ganti kodenya.
        </p>
        {ok ? <div className="notice" role="status" style={{ marginTop: 16 }}><strong>Sekolah dibuat</strong>Tahun ajaran berjalan dan kode guru sudah disiapkan.</div> : null}
        <div style={{ overflowX: 'auto', marginTop: 24 }}>
          <table className="table">
            <thead><tr><th>Sekolah</th><th>Kode guru</th><th></th></tr></thead>
            <tbody>
              {visible.length === 0 ? <tr><td colSpan={3} className="muted">Belum ada sekolah.</td></tr> : visible.map((s, i) => (
                <tr key={s.id as string}>
                  <td><strong>{s.name as string}</strong>{s.is_demo ? <span className="badge badge-demo" style={{ marginLeft: 8 }}>Demo</span> : null}<br /><span className="muted">{s.slug as string}</span></td>
                  <td><span className="code-box" style={{ fontSize: 20 }}>{prettyCode(codes[i])}</span></td>
                  <td><form action={rotateTeacherCode}><input type="hidden" name="school_id" value={s.id as string} /><button className="btn btn-secondary" type="submit">Ganti kode</button></form></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {isSuper ? (
          <section aria-labelledby="judul-baru" style={{ marginTop: 40 }}>
            <h2 id="judul-baru" className="t-heading-2" style={{ marginBottom: 12 }}>Sekolah baru</h2>
            <SchoolForm />
          </section>
        ) : null}
      </main>
      <Footer />
    </>
  );
}
