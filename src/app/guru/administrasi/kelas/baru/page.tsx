import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { KelasFields, tahunAjaranSekarang } from '@/components/administrasi/KelasFields';
import { getCurrentUser } from '@/lib/auth';
import { sekolahBerfitur } from '@/lib/administrasi/data';
import { createServerSupabase } from '@/lib/supabase/server';
import { saveKelas } from '../../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Tambah Data Kelas', robots: { index: false } };

export default async function KelasBaru() {
  const user = await getCurrentUser();
  if (!user) redirect('/masuk?lanjut=/guru/administrasi/kelas/baru');
  const ids = user.memberships.filter((m) => (m.role === 'teacher' || m.role === 'school_admin') && m.school_id).map((m) => m.school_id!);
  const sekolah = await sekolahBerfitur(await createServerSupabase(), [...new Set(ids)]);
  if (!sekolah.length) redirect('/guru/administrasi');
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 40, paddingBottom: 48, maxWidth: 760 }}>
        <p className="t-body-sm"><Link href="/guru/administrasi">Administrasi Guru</Link> / Tambah Data Kelas</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 8px' }}>Data Kelas Saya</h1>
        <p className="muted">Cukup sekali per tingkat per tahun ajaran. Semua dokumen memakai data ini.</p>
        <div className="card" style={{ marginTop: 24 }}>
          <ActionForm action={saveKelas} submit="Simpan Data Kelas" resetOnOk={false}>
            <KelasFields baru sekolah={sekolah} v={{ tahun_ajaran: tahunAjaranSekarang(), rombel: '', jp_per_minggu: 2, menit_per_jp: 45, guru_nama: user.displayName, guru_nip: '' }} />
          </ActionForm>
        </div>
      </main>
      <Footer />
    </>
  );
}
