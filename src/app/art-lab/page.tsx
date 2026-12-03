import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { LABS } from '@/lib/artlab/labs';
import { LabArt } from '@/components/fx/LabArt';
import { TextReveal } from '@/components/fx/TextReveal';

export const metadata: Metadata = { title: 'Art Lab', description: 'Simulasi interaktif untuk belajar warna, perspektif, komposisi, dan pola.' };

export default function ArtLabPage() {
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48 }}>
        <p className="eyebrow fade-load">{LABS.length} lab interaktif</p>
        <TextReveal as="h1" className="section-title on-load" text="Art Lab" />
        <p className="muted fade-load" style={{ marginTop: 12, maxWidth: '64ch', fontSize: 18, lineHeight: '28px', '--d': '200ms' } as React.CSSProperties}>
          Coba, amati, lalu buktikan sendiri. Setiap lab punya bagian jelajah, tantangan dengan umpan balik, dan refleksi.
          Pilih jenjang SD, SMP, atau SMA/SMK. Tidak perlu login, dan skor hanya tersimpan di perangkatmu.
        </p>
        <p className="row fade-load" style={{ gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
          <span className="t-body-sm muted">Jalur belajar:</span>
          <Link className="chip" href="/desain-muda">Desain Muda</Link>
          <Link className="chip" href="/seni-berdampak">Seni Berdampak</Link>
        </p>
        {[...new Set(LABS.map((l) => l.topics))].map((topic) => (
          <section key={topic} style={{ marginTop: 48 }} aria-labelledby={`t-${topic.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
            <h2 id={`t-${topic.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`} className="t-heading-2" data-reveal>{topic}</h2>
            <ul className="lab-grid" style={{ marginTop: 16 }}>
              {LABS.filter((l) => l.topics === topic).map((l, i) => (
                <li key={l.slug}>
                  <Link href={`/art-lab/${l.slug}`} className="lab-tile" data-img-reveal style={{ '--d': `${(i % 4) * 90}ms` } as React.CSSProperties}>
                    <div className="art media"><LabArt seed={l.slug} /></div>
                    <strong className="t-title">{l.title}</strong>
                    <span className="t-body-sm muted" style={{ display: 'block', marginTop: 4 }}>{l.desc}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="t-body-sm muted" style={{ marginTop: 32, maxWidth: '64ch' }}>
          Untuk guru: lab ini cocok sebagai pemanasan atau stasiun belajar. Hasil latihan tidak dikirim ke server; minta siswa menuliskan refleksinya di tugas kelas.
        </p>
      </main>
      <Footer />
    </>
  );
}
