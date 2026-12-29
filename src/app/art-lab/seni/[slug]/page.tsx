import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { MainSeni } from '@/components/artlab/GameSeni';
import { Ilustrasi } from '@/components/ilustrasi/Ilustrasi';
import { GAME_SENI } from '@/lib/artlab/seni';

export const generateStaticParams = () => GAME_SENI.map((g) => ({ slug: g.slug }));
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const g = GAME_SENI.find((x) => x.slug === slug);
  return g ? { title: g.judul, description: g.desc } : {};
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = GAME_SENI.find((x) => x.slug === slug);
  if (!g) notFound();
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48, maxWidth: 960 }}>
        <p className="t-body-sm"><Link href="/art-lab#game-seni">Art Lab</Link> / Game seni rupa</p>
        <div className="row" style={{ alignItems: 'center', gap: 20, margin: '8px 0 16px', flexWrap: 'nowrap' }}>
          <div style={{ width: 'clamp(96px, 18vw, 160px)', flex: 'none' }}><Ilustrasi nama={g.art} /></div>
          <div><h1 className="t-heading-1">{g.judul}</h1><p className="muted">{g.desc}</p></div>
        </div>
        <MainSeni slug={g.slug} />
        <nav aria-label="Game lain" className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 24 }}>
          {GAME_SENI.filter((x) => x.slug !== g.slug).map((x) => <Link key={x.slug} className="chip" href={`/art-lab/seni/${x.slug}`}>{x.judul}</Link>)}
        </nav>
      </main>
      <Footer />
    </>
  );
}
