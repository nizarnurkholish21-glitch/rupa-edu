import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { supabaseConfig } from '@/lib/config';
import { getCurrentUser } from '@/lib/auth';
import { SignupForm } from './SignupForm';

export const metadata: Metadata = { title: 'Daftar dengan kode', robots: { index: false } };

export default async function DaftarPage({ searchParams }: { searchParams: Promise<{ kode?: string }> }) {
  const { kode } = await searchParams;
  if (await getCurrentUser()) redirect(`/gabung${kode ? `?kode=${encodeURIComponent(kode)}` : ''}`);
  const configured = Boolean(supabaseConfig());
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48, maxWidth: 520 }}>
        <h1 className="t-heading-1">Daftar dengan kode</h1>
        <p className="muted" style={{ marginTop: 8, marginBottom: 24 }}>
          Akun RUPA EDU untuk kelas dibuat dengan kode: kode kelas dari guru (siswa), kode wali dari guru kelas (orang tua/wali), atau kode guru dari admin sekolah (guru). Tanpa kode, Anda tetap bisa mencari pengetahuan dan membaca buku publik tanpa akun.
        </p>
        <div className="notice" style={{ marginBottom: 24 }}>
          <strong>Untuk siswa di bawah 18 tahun</strong>
          Siswa tidak perlu mendaftar di sini: masuklah dengan kode dan PIN dari kartu gurumu di halaman <a href="/masuk-siswa">Masuk siswa</a>.
        </div>
        <SignupForm code={kode} disabled={!configured} />
        <p className="t-body-sm muted" style={{ marginTop: 24 }}>Sudah punya akun? <Link href="/masuk?lanjut=/gabung">Masuk</Link>, lalu masukkan kode.</p>
      </main>
      <Footer />
    </>
  );
}
