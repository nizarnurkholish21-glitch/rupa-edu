import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { NotConfigured } from '@/components/NotConfigured';
import { ArtworkForm } from '@/components/jejak/ArtworkForm';
import { supabaseConfig } from '@/lib/config';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Tambah karya', robots: { index: false } };

export default function BaruPage() {
  const cfg = supabaseConfig();
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <p className="t-body-sm"><Link href="/karya">Jejak Karya</Link> / Tambah karya</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 24px' }}>Tambah karya</h1>
        {cfg ? <ArtworkForm supabaseUrl={cfg.url} anonKey={cfg.anonKey} initialImages={[]}
          initial={{ title: '', description: '', technique: '', materials: '', made_on: null, visibility: 'pribadi', public_credit: 'Siswa RUPA EDU' }} /> : <NotConfigured what="Jejak Karya" />}
      </main>
      <Footer />
    </>
  );
}
