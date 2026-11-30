import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Header } from '@/components/Header';
import { supabaseConfig } from '@/lib/config';
import { Footer } from '@/components/Footer';
import { PublicCard } from '@/components/jejak/ArtworkCard';
import { Paragraphs } from '@/components/lms/ClassShell';
import { imageUrls, publicExhibition } from '@/lib/jejak/queries';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Pameran · Galeri' };

export default async function GaleriPameran({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rows = supabaseConfig() && /^[0-9a-f-]{36}$/.test(id) ? await publicExhibition(id) : [];
  if (!rows.length) notFound();
  const head = rows[0]!;
  const urls = await imageUrls(rows.map((r) => r.images[0]).filter(Boolean) as string[]);
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <p className="t-body-sm"><Link href="/galeri">Galeri</Link> / Pameran</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 8px' }}>{head.exhibition_title}</h1>
        {head.exhibition_description ? <div style={{ maxWidth: '68ch' }}><Paragraphs text={head.exhibition_description} /></div> : null}
        <ul className="art-grid" style={{ marginTop: 24 }}>{rows.map((r) => <PublicCard key={r.id} id={r.id} title={r.title} credit={r.credit} url={urls.get(r.images[0] ?? '')} />)}</ul>
      </main>
      <Footer />
    </>
  );
}
