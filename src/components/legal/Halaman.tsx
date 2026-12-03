import type { ReactNode } from 'react';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';

export function HalamanPanduan({ judul, jejak = true, children }: { judul: string; jejak?: boolean; children: ReactNode }) {
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48, paddingBottom: 48 }}>
        {jejak ? <p className="t-body-sm no-print"><Link href="/panduan">Panduan</Link> / {judul}</p> : null}
        <article className="prose stack">{children}</article>
      </main>
      <Footer />
    </>
  );
}

export function Langkah({ items }: { items: [string, ReactNode][] }) {
  return <ol className="stack" style={{ paddingLeft: 20, gap: 12 }}>{items.map(([j, isi]) => <li key={j}><strong>{j}.</strong> {isi}</li>)}</ol>;
}
