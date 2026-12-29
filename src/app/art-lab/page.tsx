import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { LABS } from '@/lib/artlab/labs';
import { LabArt } from '@/components/fx/LabArt';
import { Ilustrasi } from '@/components/ilustrasi/Ilustrasi';
import { PageHero } from '@/components/ilustrasi/PageHero';
import { JENJANG, MODE, paketJenjang, type Jenjang } from '@/lib/artlab/latihan';
import { GAME_SENI } from '@/lib/artlab/seni';

export const metadata: Metadata = { title: 'Art Lab', description: 'Belajar seni rupa sambil bermain: kuis, tarik tambang, kartu memori, teka-teki silang, dan studio praktik, sesuai jenjang SD, SMP, SMA.' };

const slugId = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
// Permainan Arena lama kini dimainkan lewat paket per jenjang; Tebak Motif tetap tampil di studio.
const STUDIO = LABS.filter((l) => l.topics !== 'Arena Permainan' || l.slug === 'tebak-motif');

const ART_TOPIK: Record<string, string> = {
  'sd-a-garis-bentuk': 'sd-a', 'sd-a-warna': 'artlab', 'sd-a-kolase': 'kelompokkan', 'sd-b-warna': 'sd-b', 'sd-b-ekspresi': 'galeri', 'sd-b-kriya': 'nusantara',
  'sd-c-ilustrasi': 'sd-c', 'sd-c-motif': 'teka-teki-silang', 'sd-c-patung': 'pameran', 'smp-unsur-prinsip': 'artlab', 'smp-perspektif': 'smp', 'smp-desain': 'cari',
  'sma-apresiasi': 'sma', 'sma-sejarah': 'perpustakaan', 'sma-design-thinking': 'kelas',
};

export default async function ArtLabPage({ searchParams }: { searchParams: Promise<{ jenjang?: string; topik?: string }> }) {
  const { jenjang: q, topik } = await searchParams;
  const aktif = JENJANG.find((j) => j.id === q);
  const paket = aktif ? paketJenjang(aktif.id as Jenjang) : [];
  const pilih = paket.find((p) => p.slug === topik);
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 8, paddingBottom: 56 }}>
        <PageHero eyebrow="Belajar sambil bermain" title="Art Lab" art="artlab" lead="Pilih jenjang, pilih topik, lalu main. Delapan permainan untuk setiap topik, tanpa login.">
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <Link className="btn btn-primary" href="/art-lab/bersama">Main bersama di kelas</Link>
            <Link className="btn btn-secondary" href="/ikut">Punya kode? Ikut main</Link>
          </div>
        </PageHero>

        <section aria-labelledby="pilih-jenjang" style={{ marginTop: 28 }}>
          <h2 id="pilih-jenjang" className="t-heading-3">1. Pilih jenjang</h2>
          <ul className="pic-grid" style={{ marginTop: 12 }}>
            {JENJANG.map((j) => (
              <li key={j.id}>
                <Link href={`/art-lab?jenjang=${j.id}#topik`} className="pic-card" aria-current={aktif?.id === j.id ? 'true' : undefined}>
                  <span className="pic"><Ilustrasi nama={j.id} /></span>
                  <strong>{j.label}</strong>
                  <span className="t-body-sm muted">{j.kelas} · {j.fase}</span>
                </Link>
              </li>))}
          </ul>
        </section>

        {aktif ? (
          <section id="topik" aria-labelledby="pilih-topik" style={{ marginTop: 40 }}>
            <h2 id="pilih-topik" className="t-heading-3">2. Pilih topik · {aktif.label}</h2>
            <ul className="pic-grid" style={{ marginTop: 12 }}>
              {paket.map((p) => (
                <li key={p.slug}>
                  <Link href={`/art-lab?jenjang=${aktif.id}&topik=${p.slug}#mainkan`} className="pic-card" aria-current={pilih?.slug === p.slug ? 'true' : undefined}>
                    <span className="pic"><Ilustrasi nama={ART_TOPIK[p.slug] ?? 'artlab'} /></span>
                    <strong>{p.judul}</strong>
                    <span className="t-body-sm muted">{p.ringkas}</span>
                    <span className="go">Pilih →</span>
                  </Link>
                </li>))}
            </ul>
            {pilih ? (
              <div id="mainkan" style={{ marginTop: 40, scrollMarginTop: 80 }}>
                <h2 className="t-heading-3">3. Pilih permainan · {pilih.judul}</h2>
                <p className="muted t-body-sm">{pilih.soal.length + pilih.bs.length} soal, {pilih.pasangan.length} pasangan istilah, {pilih.kata.length} kata.</p>
                <ul className="pic-grid" style={{ marginTop: 12 }}>
                  {MODE.map((m) => (
                    <li key={m.slug}>
                      <Link href={`/art-lab/main/${pilih.slug}/${m.slug}`} className="pic-card">
                        <span className="pic"><Ilustrasi nama={m.slug} /></span>
                        <strong>{m.judul}</strong>
                        <span className="t-body-sm muted">{m.desc}</span>
                        <span className="go">MAIN →</span>
                      </Link>
                    </li>))}
                </ul>
              </div>
            ) : null}
            <p className="t-body-sm muted" style={{ marginTop: 16, maxWidth: '68ch' }}>
              Untuk guru: Tarik Tambang dimainkan dua tim di satu layar proyektor. Soal latihan di sini berbeda dari Bank Soal ulangan,
              karena jawaban ditampilkan setelah menjawab.
            </p>
          </section>
        ) : null}

        <section id="game-seni" aria-labelledby="judul-game-seni" style={{ marginTop: 56 }}>
          <h2 id="judul-game-seni" className="t-heading-2">Game seni rupa</h2>
          <p className="muted" style={{ marginTop: 4 }}>Tantangan yang hanya ada di kelas seni: keseimbangan, gaya lukisan, ornamen Nusantara, dan label gambar.</p>
          <ul className="pic-grid" style={{ marginTop: 12 }}>
            {GAME_SENI.map((g) => (
              <li key={g.slug}>
                <Link href={`/art-lab/seni/${g.slug}`} className="pic-card">
                  <span className="pic"><Ilustrasi nama={g.art} /></span>
                  <strong>{g.judul}</strong>
                  <span className="t-body-sm muted">{g.desc}</span>
                  <span className="go">MAIN →</span>
                </Link>
              </li>))}
          </ul>
        </section>

        <section aria-labelledby="studio" style={{ marginTop: 56 }}>
          <h2 id="studio" className="t-heading-2">Studio praktik</h2>
          <p className="muted" style={{ marginTop: 4, maxWidth: '64ch' }}>Simulasi untuk mencoba langsung: warna, perspektif, komposisi, batik, cetak, patung, dan lainnya.
            Jalur belajar: <Link href="/desain-muda">Desain Muda</Link> · <Link href="/seni-berdampak">Seni Berdampak</Link>.</p>
          {[...new Set(STUDIO.map((l) => l.topics))].map((topic) => (
            <section key={topic} style={{ marginTop: 28 }} aria-labelledby={`t-${slugId(topic)}`}>
              <h3 id={`t-${slugId(topic)}`} className="t-heading-3">{topic}</h3>
              <ul className="lab-grid" style={{ marginTop: 12 }}>
                {STUDIO.filter((l) => l.topics === topic).map((l) => (
                  <li key={l.slug}>
                    <Link href={`/art-lab/${l.slug}`} className="lab-tile">
                      <div className="art media"><LabArt seed={l.slug} /></div>
                      <strong className="t-title">{l.title}</strong>
                      <span className="t-body-sm muted" style={{ display: 'block', marginTop: 4 }}>{l.desc}</span>
                    </Link>
                  </li>))}
              </ul>
            </section>))}
        </section>
      </main>
      <Footer />
    </>
  );
}
