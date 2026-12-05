import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { getCurrentUser } from '@/lib/auth';
import { ActionForm } from '@/components/lms/ActionForm';
import { rapikanModulSekolah } from './actions';
import { formatDateTime } from '@/lib/lms/format';
import { createServerSupabase } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Modul ajar', robots: { index: false } };

export default async function ModulList() {
  const user = await getCurrentUser();
  if (!user) redirect('/masuk');
  const isTeacher = user.memberships.some((m) => ['teacher', 'school_admin', 'super_admin'].includes(m.role));
  const db = await createServerSupabase();
  const { data } = await db.from('lesson_plans').select('id,title,updated_at,sent_at,owner_id').order('updated_at', { ascending: false });
  const rows = (data ?? []) as { id: string; title: string; updated_at: string; sent_at: string | null; owner_id: string }[];
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48, paddingBottom: 48 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div>
            <h1 className="t-heading-1">Modul ajar per bab</h1>
            <p className="muted" style={{ marginTop: 8, maxWidth: '68ch' }}>Pilih bab buku, RUPA EDU menyusun kerangka 4–5 pertemuan (pembukaan–inti–penutup) yang berujung karya. Anda menyunting, mengunduh Word, menyalinnya ke Claude untuk dibuatkan halaman Canvas, lalu mengirimnya ke kelas.</p>
          </div>
          {isTeacher ? <><Link className="btn btn-primary" href="/guru/modul/baru">Susun modul baru</Link> <Link className="btn btn-secondary" href="/guru/modul/impor">Impor modul sekolah (.docx)</Link></> : null}
          {isTeacher ? <ActionForm action={rapikanModulSekolah} submit="Rapikan modul sekolah" pendingLabel="Merapikan…" resetOnOk={false}><p className="t-body-sm muted">Untuk modul hasil impor: merapikan judul, menyamakan semester dengan Prota sekolah, dan mengusulkan karya akhir per unit (karya dan rubrik diganti templat karya itu), serta menyesuaikan menit kegiatan dengan JP di Data Kelas.</p></ActionForm> : null}
        </div>
        {!isTeacher ? <div className="notice" style={{ marginTop: 24 }}><strong>Khusus guru</strong>Fitur ini tersedia untuk akun guru.</div> : null}
        {rows.length === 0 ? <p className="muted" style={{ marginTop: 24 }}>Belum ada modul.</p> : (
          <ul className="list-plain stack" style={{ marginTop: 24, gap: 8 }}>{rows.map((r) => (
            <li key={r.id} className="card"><Link href={`/guru/modul/${r.id}`}><strong>{r.title}</strong></Link>
              <p className="t-body-sm muted">Diubah {formatDateTime(r.updated_at)}{r.sent_at ? ` · dikirim ke kelas ${formatDateTime(r.sent_at)}` : ''}{r.owner_id !== user.id ? ' · milik guru lain (baca saja)' : ''}</p></li>
          ))}</ul>
        )}
      </main>
      <Footer />
    </>
  );
}
