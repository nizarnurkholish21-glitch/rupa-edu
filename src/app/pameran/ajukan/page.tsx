import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { getCurrentUser } from '@/lib/auth';
import { supabaseConfig } from '@/lib/config';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatDateTime } from '@/lib/lms/format';
import { MIN_KARYA, STATUS_LABEL, type StatusPameran } from '@/lib/pameran/types';
import { buatPameran } from '../actions';
import { DataPengaju } from './DataPengaju';

export const metadata: Metadata = { title: 'Ajukan pameran', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function AjukanPameran() {
  if (!supabaseConfig()) notFound();
  const user = await getCurrentUser();
  if (!user) redirect('/masuk?lanjut=/pameran/ajukan');
  const siswa = user.memberships.some((m) => m.role === 'student');
  const guru = user.memberships.some((m) => m.role === 'teacher' || m.role === 'school_admin');
  const db = await createServerSupabase();
  const { data } = await db.from('pameran_3d').select('id,judul,status,created_at,pameran_3d_karya(count)')
    .eq('pengaju_id', user.id).order('created_at', { ascending: false });
  const list = (data ?? []) as unknown as { id: string; judul: string; status: StatusPameran; created_at: string; pameran_3d_karya: { count: number }[] }[];
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48, maxWidth: 880 }}>
        <p className="t-body-sm">Pameran 3D / Ajukan</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 8px' }}>Ajukan pameran</h1>
        <p className="muted" style={{ maxWidth: '68ch' }}>
          Guru dan masyarakat umum dapat mengajukan pameran di ruang 3D RUPA. Siapkan minimal {MIN_KARYA} karya beserta datanya
          (judul, konsep, jenis, ukuran, foto). Kurator meninjau, menulis teks kuratorial, dan menentukan jadwal tayang.
        </p>

        {siswa ? (
          <div className="notice" style={{ marginTop: 24 }}><strong>Untuk akun siswa</strong>Karyamu bisa ikut dipamerkan lewat gurumu: simpan di Jejak Karya, pilih Publik, lalu gurumu memasukkannya ke pengajuan pameran.</div>
        ) : (
          <section className="card" style={{ marginTop: 24 }}>
            <h2 className="t-heading-3" style={{ marginBottom: 12 }}>Pengajuan baru</h2>
            <ActionForm action={buatPameran} submit="Buat draf pengajuan" pendingLabel="Membuat…" resetOnOk={false}>
              <DataPengaju awal={{ pengaju_nama: user.displayName, pengaju_kategori: guru ? 'guru' : 'umum' }} />
            </ActionForm>
          </section>
        )}

        <h2 className="t-heading-2" style={{ marginTop: 32 }}>Pengajuan saya</h2>
        {!list.length ? <p className="muted">Belum ada pengajuan.</p> : (
          <table className="table" style={{ marginTop: 12 }}>
            <thead><tr><th>Judul</th><th>Karya</th><th>Status</th><th>Dibuat</th></tr></thead>
            <tbody>{list.map((p) => (
              <tr key={p.id}>
                <td><Link href={`/pameran/ajukan/${p.id}`}>{p.judul}</Link></td>
                <td>{p.pameran_3d_karya[0]?.count ?? 0}</td>
                <td>{STATUS_LABEL[p.status]}</td>
                <td className="t-body-sm">{formatDateTime(p.created_at)}</td>
              </tr>))}</tbody>
          </table>
        )}
      </main>
      <Footer />
    </>
  );
}
