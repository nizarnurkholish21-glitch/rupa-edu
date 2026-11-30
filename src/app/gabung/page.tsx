import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { getCurrentUser } from '@/lib/auth';
import { JoinForm } from './JoinForm';

export const metadata: Metadata = { title: 'Gabung dengan kode', robots: { index: false } };

const GALAT: Record<string, string> = {
  kode: 'Akun Anda sudah dibuat, tetapi kode tidak dikenali atau pendaftaran kelas sedang ditutup. Periksa lagi kodenya.',
  lain: 'Akun Anda sudah dibuat, tetapi belum bisa bergabung. Coba masukkan kodenya lagi.',
};

export default async function GabungPage({ searchParams }: { searchParams: Promise<{ kode?: string; galat?: string }> }) {
  const { kode, galat } = await searchParams;
  if (!(await getCurrentUser())) redirect(`/daftar${kode ? `?kode=${encodeURIComponent(kode)}` : ''}`);
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48, maxWidth: 520 }}>
        <h1 className="t-heading-1">Gabung dengan kode</h1>
        <p className="muted" style={{ marginTop: 8, marginBottom: 24 }}>Siswa: kode kelas dari guru. Orang tua/wali: kode wali dari guru kelas. Guru: kode guru dari admin sekolah.</p>
        {galat && GALAT[galat] ? <div className="notice notice-danger" role="alert" style={{ marginBottom: 16 }}><strong>Perlu dicoba lagi</strong>{GALAT[galat]}</div> : null}
        <JoinForm code={kode} />
      </main>
      <Footer />
    </>
  );
}
