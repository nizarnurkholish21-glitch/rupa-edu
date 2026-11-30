import type { Metadata } from 'next';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { MfaChallenge } from '@/components/akun/MfaSetup';
import { supabaseConfig } from '@/lib/config';

export const metadata: Metadata = { title: 'Verifikasi dua langkah', robots: { index: false } };
export default async function VerifikasiPage({ searchParams }: { searchParams: Promise<{ lanjut?: string }> }) {
  const cfg = supabaseConfig();
  const l = (await searchParams).lanjut ?? '/ruang';
  const next = l.startsWith('/') && !l.startsWith('//') ? l : '/ruang';
  return (<><Header /><main id="konten" className="container" style={{ paddingTop: 48, paddingBottom: 48 }}>
    <h1 className="t-heading-1" style={{ marginBottom: 8 }}>Verifikasi dua langkah</h1>
    <p className="muted" style={{ marginBottom: 24 }}>Halaman ini membutuhkan kode dari aplikasi autentikator di HP Anda.</p>
    {cfg ? <MfaChallenge url={cfg.url} anonKey={cfg.anonKey} next={next} /> : null}
  </main><Footer /></>);
}
