import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { PublicCard } from '@/components/jejak/ArtworkCard';
import { Paragraphs } from '@/components/lms/ClassShell';
import { supabaseConfig } from '@/lib/config';
import { imageUrls } from '@/lib/jejak/queries';
import { createServerSupabase } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Tantangan · Galeri' };

export default async function GaleriTantangan({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!supabaseConfig() || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await createServerSupabase();
  const [{ data: list }, { data: ents }] = await Promise.all([db.rpc('public_challenges'), db.rpc('public_challenge_entries', { p_id: id })]);
  const c = ((list ?? []) as { id: string; title: string; brief: string; ends_on: string }[]).find((x) => x.id === id);
  if (!c) notFound();
  const rows = (ents ?? []) as { id: string; title: string; images: string[]; credit: string }[];
  const urls = await imageUrls(rows.map((r) => r.images[0]).filter(Boolean) as string[]);
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <p className="t-body-sm"><Link href="/galeri">Galeri</Link> / Tantangan</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 8px' }}>{c.title}</h1>
        {c.brief ? <div style={{ maxWidth: '68ch' }}><Paragraphs text={c.brief} /></div> : null}
        {rows.length === 0 ? <p className="muted" style={{ marginTop: 24 }}>Belum ada karya yang tayang untuk tantangan ini.</p> :
          <ul className="art-grid" style={{ marginTop: 24 }}>{rows.map((r) => <PublicCard key={r.id} id={r.id} title={r.title} credit={r.credit} url={urls.get(r.images[0] ?? '')} />)}</ul>}
      </main>
      <Footer />
    </>
  );
}
