import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { MainLatihan } from '@/components/artlab/Latihan';
import { Ilustrasi } from '@/components/ilustrasi/Ilustrasi';
import { cariPaket, JENJANG, MODE, PAKET, type ModeSlug } from '@/lib/artlab/latihan';

type Params = { paket: string; mode: string };
const ambil = (p: Params) => ({ paket: cariPaket(p.paket), mode: MODE.find((m) => m.slug === p.mode) });

export function generateStaticParams(): Params[] {
  return PAKET.flatMap((p) => MODE.map((m) => ({ paket: p.slug, mode: m.slug })));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { paket, mode } = ambil(await params);
  if (!paket || !mode) return {};
  return { title: `${mode.judul}: ${paket.judul}`, description: paket.ringkas };
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { paket, mode } = ambil(await params);
  if (!paket || !mode) notFound();
  const j = JENJANG.find((x) => x.id === paket.jenjang)!;
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48, maxWidth: 1040 }}>
        <p className="t-body-sm"><Link href="/art-lab">Art Lab</Link> / <Link href={`/art-lab?jenjang=${j.id}#topik`}>{j.label}</Link> / <Link href={`/art-lab?jenjang=${j.id}&topik=${paket.slug}#mainkan`}>{paket.judul}</Link></p>
        <div className="row" style={{ alignItems: 'center', gap: 20, margin: '8px 0 16px', flexWrap: 'nowrap' }}>
          <div style={{ width: 'clamp(96px, 18vw, 160px)', flex: 'none' }}><Ilustrasi nama={mode.slug} /></div>
          <div>
            <h1 className="t-heading-1">{mode.judul}</h1>
            <p className="muted">{paket.judul} · {j.label}</p>
          </div>
        </div>
        <nav aria-label="Mode lain" className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
          {MODE.map((m) => (
            <Link key={m.slug} href={`/art-lab/main/${paket.slug}/${m.slug}`} className={m.slug === mode.slug ? 'chip chip-active' : 'chip'} aria-current={m.slug === mode.slug ? 'page' : undefined}>{m.judul}</Link>
          ))}
        </nav>
        <MainLatihan paket={paket} mode={mode.slug as ModeSlug} />
      </main>
      <Footer />
    </>
  );
}
