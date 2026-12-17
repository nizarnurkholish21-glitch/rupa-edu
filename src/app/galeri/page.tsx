import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHero } from '@/components/ilustrasi/PageHero';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { NotConfigured } from '@/components/NotConfigured';
import { PublicCard } from '@/components/jejak/ArtworkCard';
import { supabaseConfig } from '@/lib/config';
import { galleryList, imageUrls, publicExhibitions } from '@/lib/jejak/queries';
import { createServerSupabase } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Galeri', description: 'Karya siswa yang dikurasi guru dan ditayangkan atas persetujuan orang tua/wali.' };

export default async function GaleriPage({ searchParams }: { searchParams: Promise<{ hal?: string }> }) {
  if (!supabaseConfig()) return <><Header /><main id="konten" className="container" style={{ paddingTop: 48 }}><h1 className="t-heading-1">Galeri</h1><NotConfigured what="Galeri" /></main><Footer /></>;
  const page = Math.max(1, Number((await searchParams).hal ?? '1') || 1);
  const per = 24;
  const [items, exhibitions] = await Promise.all([galleryList(per + 1, (page - 1) * per), page === 1 ? publicExhibitions() : Promise.resolve([])]);
  const { data: chs } = page === 1 ? await (await createServerSupabase()).rpc('public_challenges') : { data: [] };
  const challenges = ((chs ?? []) as { id: string; title: string; ends_on: string; entries: number }[]).filter((c) => c.entries > 0);
  const more = items.length > per;
  const shown = items.slice(0, per);
  const urls = await imageUrls([...shown.map((a) => a.images[0]), ...exhibitions.map((e) => e.cover)].filter(Boolean) as string[]);
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 8, paddingBottom: 48 }}>
        <PageHero eyebrow="Karya siswa" title="Galeri" art="galeri" lead="Karya pilihan yang sudah dikurasi guru dan disetujui orang tua/wali." />
        <p className="t-body-sm muted" style={{ maxWidth: '64ch' }}>Hak cipta tetap milik pembuatnya; jangan menyalin atau memakai karya tanpa izin.</p>
        {exhibitions.length ? (
          <section aria-labelledby="judul-pameran" style={{ marginTop: 32 }}>
            <h2 id="judul-pameran" className="t-heading-2">Pameran</h2>
            <ul className="art-grid" style={{ marginTop: 12 }}>{exhibitions.map((e) => <PublicCard key={e.id} id={e.id} title={e.title} credit={`${e.artworks} karya`} url={e.cover ? urls.get(e.cover) : undefined} href={`/galeri/pameran/${e.id}`} />)}</ul>
          </section>
        ) : null}
        {challenges.length ? (
          <section aria-labelledby="judul-tantangan" style={{ marginTop: 32 }}>
            <h2 id="judul-tantangan" className="t-heading-2">Tantangan kreatif</h2>
            <ul className="list-plain" style={{ marginTop: 8 }}>{challenges.map((c) => <li key={c.id}><Link href={`/galeri/tantangan/${c.id}`}>{c.title}</Link> <span className="muted">· {c.entries} karya</span></li>)}</ul>
          </section>
        ) : null}
        <section aria-labelledby="judul-karya" style={{ marginTop: 32 }}>
          <h2 id="judul-karya" className="t-heading-2">Karya terbaru</h2>
          {shown.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Belum ada karya yang tayang. Karya muncul di sini setelah siswa mengajukan, guru mengkurasi, dan orang tua/wali menyetujui.</p> : (
            <ul className="art-grid" style={{ marginTop: 12 }}>{shown.map((a) => <PublicCard key={a.id} id={a.id} title={a.title} credit={a.credit} url={urls.get(a.images[0] ?? '')} />)}</ul>
          )}
          <p style={{ marginTop: 16, display: 'flex', gap: 16 }}>
            {page > 1 ? <Link href={page === 2 ? '/galeri' : `/galeri?hal=${page - 1}`}>← Sebelumnya</Link> : null}
            {more ? <Link href={`/galeri?hal=${page + 1}`}>Berikutnya →</Link> : null}
          </p>
        </section>
      </main>
      <Footer />
    </>
  );
}
