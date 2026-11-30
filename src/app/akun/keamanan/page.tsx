import type { Metadata } from 'next';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { NotConfigured } from '@/components/NotConfigured';
import { MfaSetup } from '@/components/akun/MfaSetup';
import { supabaseConfig } from '@/lib/config';

export const metadata: Metadata = { title: 'Keamanan akun', robots: { index: false } };
export default function KeamananPage() {
  const cfg = supabaseConfig();
  return (<><Header /><main id="konten" className="container" style={{ paddingTop: 48, paddingBottom: 48 }}>
    <h1 className="t-heading-1" style={{ marginBottom: 24 }}>Keamanan akun</h1>
    {cfg ? <MfaSetup url={cfg.url} anonKey={cfg.anonKey} /> : <NotConfigured what="Keamanan akun" />}
  </main><Footer /></>);
}
