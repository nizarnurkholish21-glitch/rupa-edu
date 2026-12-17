import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Host, type BabPilihan } from '@/components/artlab/Bersama';
import { getCurrentUser } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { PageHero } from '@/components/ilustrasi/PageHero';
import { supabaseConfig } from '@/lib/config';

export const metadata: Metadata = { title: 'Main bersama di kelas', description: 'Kuis langsung: guru menayangkan, siswa menjawab dari HP dengan kode.' };

export const dynamic = 'force-dynamic';

export default async function Page() {
  const cfg = supabaseConfig();
  // Guru yang berhak Bank Soal bisa memainkan bab yang sedang dibahas (RLS menyaring baris).
  let bab: BabPilihan[] = [];
  if (cfg && (await getCurrentUser())) {
    const db = await createServerSupabase();
    const { data } = await db.from('bank_soal_bab').select('id,kelas,bab_nomor,bab_judul').eq('terbit', true).order('kelas').order('bab_nomor');
    bab = ((data ?? []) as { id: string; kelas: number; bab_nomor: string; bab_judul: string }[]).map((b) => ({ id: b.id, label: `Kelas ${b.kelas} · Bab ${b.bab_nomor} ${b.bab_judul}` }));
  }
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 8, paddingBottom: 56 }}>
        <PageHero eyebrow="Untuk guru" title="Main bersama" art="kuis" lead="Pilih bab yang sedang dibahas atau topik latihan, tayangkan di proyektor. Siswa membuka /ikut di HP dan berlomba menjawab." />
        {cfg ? <Host supabaseUrl={cfg.url} anonKey={cfg.anonKey} bab={bab} /> : <p className="notice">Main bersama belum dikonfigurasi (Supabase belum tersambung).</p>}
        <p className="t-body-sm muted" style={{ marginTop: 16 }}><Link href="/art-lab">← Kembali ke Art Lab</Link></p>
      </main>
      <Footer />
    </>
  );
}
