import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { LABS } from '@/lib/artlab/labs';

export const metadata: Metadata = { title: 'Art Lab', description: 'Simulasi interaktif untuk belajar warna, perspektif, komposisi, dan pola.' };

export default function ArtLabPage() {
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48 }}>
        <h1 className="t-heading-1">Art Lab</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: '64ch' }}>
          Coba, amati, lalu buktikan sendiri. Setiap lab punya bagian jelajah, tantangan dengan umpan balik, dan refleksi.
          Pilih jenjang SD, SMP, atau SMA/SMK. Tidak perlu login, dan skor hanya tersimpan di perangkatmu.
        </p>
        {[...new Set(LABS.map((l) => l.topics))].map((topic) => (
          <section key={topic} style={{ marginTop: 32 }} aria-labelledby={`t-${topic}`}>
            <h2 id={`t-${topic}`} className="t-heading-2">{topic}</h2>
            <ul className="grid-3" style={{ listStyle: 'none', padding: 0, marginTop: 12 }}>
              {LABS.filter((l) => l.topics === topic).map((l) => (
                <li key={l.slug} className="card stack" style={{ gap: 8 }}>
                  <h3 className="t-title"><Link href={`/art-lab/${l.slug}`}>{l.title}</Link></h3>
                  <p className="t-body-sm">{l.desc}</p>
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
