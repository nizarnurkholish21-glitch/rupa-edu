import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ArtworkForm } from '@/components/jejak/ArtworkForm';
import { getCurrentUser } from '@/lib/auth';
import { supabaseConfig } from '@/lib/config';
import { getArtwork, imageUrls } from '@/lib/jejak/queries';

export const metadata: Metadata = { title: 'Ubah karya', robots: { index: false } };

export default async function UbahPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { id } = await params;
  const { ok } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect('/masuk');
  const cfg = supabaseConfig();
  const a = /^[0-9a-f-]{36}$/.test(id) ? await getArtwork(id) : null;
  if (!a || !cfg) notFound();
  if (a.owner_id !== user.id) redirect(`/karya/${id}`);
  const urls = await imageUrls(a.images);
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <p className="t-body-sm"><Link href="/karya">Jejak Karya</Link> / <Link href={`/karya/${id}`}>{a.title}</Link> / Ubah</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 24px' }}>Ubah karya</h1>
        {ok === 'salin' ? <div className="notice" role="status" style={{ marginBottom: 24 }}><strong>Pengumpulan tugas disalin</strong>Lengkapi teknik, alat & bahan, dan cerita prosesnya, lalu simpan.</div> : null}
        <ArtworkForm supabaseUrl={cfg.url} anonKey={cfg.anonKey} id={a.id} initialImages={a.images.map((p) => ({ path: p, url: urls.get(p) ?? null }))}
          initial={{ title: a.title, description: a.description, technique: a.technique, materials: a.materials, made_on: a.made_on, visibility: a.visibility, public_credit: a.public_credit }} />
      </main>
      <Footer />
    </>
  );
}
