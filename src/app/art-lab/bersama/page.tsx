import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Host } from '@/components/artlab/Bersama';
import { PageHero } from '@/components/ilustrasi/PageHero';
import { supabaseConfig } from '@/lib/config';

export const metadata: Metadata = { title: 'Main bersama di kelas', description: 'Kuis langsung: guru menayangkan, siswa menjawab dari HP dengan kode.' };

export default function Page() {
  const cfg = supabaseConfig();
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 8, paddingBottom: 56 }}>
        <PageHero eyebrow="Untuk guru" title="Main bersama" art="kuis" lead="Tayangkan di proyektor. Siswa membuka /ikut di HP, memasukkan kode, lalu berlomba menjawab." />
        {cfg ? <Host supabaseUrl={cfg.url} anonKey={cfg.anonKey} /> : <p className="notice">Main bersama belum dikonfigurasi (Supabase belum tersambung).</p>}
        <p className="t-body-sm muted" style={{ marginTop: 16 }}><Link href="/art-lab">← Kembali ke Art Lab</Link></p>
      </main>
      <Footer />
    </>
  );
}
