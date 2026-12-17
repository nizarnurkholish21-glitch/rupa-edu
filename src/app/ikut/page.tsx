import type { Metadata } from 'next';
import { PemainHP } from '@/components/artlab/Bersama';
import { supabaseConfig } from '@/lib/config';

export const metadata: Metadata = { title: 'Ikut main', robots: { index: false } };

export default async function Ikut({ searchParams }: { searchParams: Promise<{ kode?: string }> }) {
  const cfg = supabaseConfig();
  const { kode } = await searchParams;
  return (
    <main id="konten" className="container" style={{ paddingTop: 24, paddingBottom: 32, maxWidth: 640 }}>
      <p className="eyebrow" style={{ textAlign: 'center' }}>RUPA EDU · Main bersama</p>
      {cfg ? <PemainHP supabaseUrl={cfg.url} anonKey={cfg.anonKey} kodeAwal={kode && /^\d{6}$/.test(kode) ? kode : undefined} />
        : <p className="notice">Main bersama belum dikonfigurasi.</p>}
    </main>
  );
}
