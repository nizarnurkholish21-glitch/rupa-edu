import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { LABS } from '@/lib/artlab/labs';
import { CompositionLab } from '@/components/artlab/CompositionLab';

const lab = LABS.find((l) => l.slug === 'komposisi')!;
export const metadata: Metadata = { title: lab.title, description: lab.desc };

export default function Page() {
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <p className="t-body-sm"><Link href="/art-lab">Art Lab</Link> / {lab.title}</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 24px' }}>{lab.title}</h1>
        <CompositionLab />
      </main>
      <Footer />
    </>
  );
}
