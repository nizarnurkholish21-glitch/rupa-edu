import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { supabaseConfig } from '@/lib/config';
import { getCurrentUser } from '@/lib/auth';
import { MasukSiswaForm } from './MasukSiswaForm';

export const metadata: Metadata = { title: 'Masuk siswa', robots: { index: false } };

export default async function MasukSiswaPage() {
  if (await getCurrentUser()) redirect('/ruang');
  const cfg = supabaseConfig();
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48, paddingBottom: 48, maxWidth: 480 }}>
        <h1 className="t-heading-1">Masuk siswa</h1>
        <p className="muted" style={{ marginTop: 8, marginBottom: 24 }}>Masukkan kode dan PIN dari kartu yang diberikan gurumu. Tidak perlu email.</p>
        {cfg ? <MasukSiswaForm url={cfg.url} anonKey={cfg.anonKey} /> : (
          <div className="notice" role="status"><strong>Layanan akun belum dikonfigurasi</strong>Login aktif setelah Supabase dihubungkan.</div>
        )}
        <p className="t-body-sm muted" style={{ marginTop: 24 }}>Lupa PIN atau kartu hilang? Minta guru membuat PIN baru. Guru dan pengelola masuk lewat <Link href="/masuk">halaman Masuk</Link>.</p>
      </main>
      <Footer />
    </>
  );
}
