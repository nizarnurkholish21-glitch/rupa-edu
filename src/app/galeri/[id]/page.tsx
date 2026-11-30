import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Header } from '@/components/Header';
import { supabaseConfig } from '@/lib/config';
import { Footer } from '@/components/Footer';
import { Paragraphs } from '@/components/lms/ClassShell';
import { ReportForm } from '@/components/jejak/ReportForm';
import { galleryItem, imageUrls } from '@/lib/jejak/queries';
import { formatDate } from '@/lib/lms/format';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const a = supabaseConfig() && /^[0-9a-f-]{36}$/.test(id) ? await galleryItem(id) : null;
  return { title: a ? `${a.title} · Galeri` : 'Galeri' };
}

export default async function GaleriItem({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = supabaseConfig() && /^[0-9a-f-]{36}$/.test(id) ? await galleryItem(id) : null;
  if (!a) notFound();
  const urls = await imageUrls(a.images);
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48, maxWidth: 960 }}>
        <p className="t-body-sm"><Link href="/galeri">Galeri</Link> / {a.title}</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 4px' }}>{a.title}</h1>
        <p className="muted">{a.credit}{a.made_on ? ` · ${formatDate(a.made_on)}` : ''}{a.technique ? ` · ${a.technique}` : ''}</p>
        <div className="art-photos" style={{ marginTop: 24 }}>{a.images.map((p, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          urls.get(p) ? <img key={p} src={urls.get(p)} alt={`${a.title}, foto ${i + 1} dari ${a.images.length}`} /> : null
        ))}</div>
        {a.materials ? <p style={{ marginTop: 16 }}><strong>Alat & bahan:</strong> {a.materials}</p> : null}
        {a.description ? <section style={{ marginTop: 16 }}><h2 className="t-title">Cerita proses</h2><div style={{ marginTop: 8 }}><Paragraphs text={a.description} /></div></section> : null}
        <p className="t-body-sm muted" style={{ marginTop: 32 }}>© pembuat karya. Ditayangkan dengan persetujuan orang tua/wali dan kurasi guru. Tidak boleh disalin, dijual, atau dipakai ulang tanpa izin.</p>
        <ReportForm id={a.id} />
      </main>
      <Footer />
    </>
  );
}
