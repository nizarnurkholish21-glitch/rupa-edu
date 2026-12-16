import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { LABS } from '@/lib/artlab/labs';
import { LabArt } from '@/components/fx/LabArt';
import { JENJANG, MODE, paketJenjang, type Jenjang } from '@/lib/artlab/latihan';

export const metadata: Metadata = { title: 'Art Lab', description: 'Belajar seni rupa sambil bermain: kuis, tarik tambang, kartu memori, teka-teki silang, dan studio praktik, sesuai jenjang SD, SMP, SMA.' };

const slugId = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
// Permainan Arena lama kini dimainkan lewat paket per jenjang; Tebak Motif tetap tampil di studio.
const STUDIO = LABS.filter((l) => l.topics !== 'Arena Permainan' || l.slug === 'tebak-motif');

export default async function ArtLabPage({ searchParams }: { searchParams: Promise<{ jenjang?: string }> }) {
  const { jenjang: q } = await searchParams;
  const aktif = JENJANG.find((j) => j.id === q);
  const paket = aktif ? paketJenjang(aktif.id as Jenjang) : [];
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 40, paddingBottom: 56 }}>
        <p className="eyebrow">Belajar sambil bermain</p>
        <h1 className="section-title">Art Lab</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: '64ch', fontSize: 18, lineHeight: '28px' }}>
          Pilih jenjangmu, pilih topik, lalu pilih permainan. Satu topik bisa dimainkan dengan delapan cara. Tanpa login.
        </p>

        <section aria-labelledby="pilih-jenjang" style={{ marginTop: 28 }}>
          <h2 id="pilih-jenjang" className="t-heading-3">1. Pilih jenjang</h2>
          <ul className="grid-3" style={{ listStyle: 'none', padding: 0, gap: 12, marginTop: 12 }}>
            {JENJANG.map((j) => (
              <li key={j.id}>
                <Link href={`/art-lab?jenjang=${j.id}#topik`} className="card" aria-current={aktif?.id === j.id ? 'true' : undefined}
                  style={{ display: 'block', textDecoration: 'none', color: 'inherit', borderColor: aktif?.id === j.id ? 'var(--indigo)' : undefined, borderWidth: aktif?.id === j.id ? 2 : undefined }}>
                  <strong className="t-heading-3" style={{ display: 'block' }}>{j.label}</strong>
                  <span className="t-body-sm muted">{j.kelas} · {j.fase}</span>
                </Link>
              </li>))}
          </ul>
        </section>

        {aktif ? (
          <section id="topik" aria-labelledby="pilih-topik" style={{ marginTop: 40 }}>
            <h2 id="pilih-topik" className="t-heading-3">2. Pilih topik dan permainan · {aktif.label}</h2>
            <div className="stack" style={{ gap: 20, marginTop: 12 }}>
              {paket.map((p) => (
                <article key={p.slug} className="card stack" style={{ gap: 12 }}>
                  <div>
                    <h3 className="t-heading-2">{p.judul}</h3>
                    <p className="muted t-body-sm">{p.ringkas} · {p.soal.length + p.bs.length} soal, {p.pasangan.length} pasangan, {p.kata.length} kata</p>
                  </div>
                  <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
                    {MODE.map((m) => (
                      <li key={m.slug}>
                        <Link href={`/art-lab/main/${p.slug}/${m.slug}`} className="lab-tile"
                          style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: 12, borderRadius: 'var(--radius-md)', border: '1px solid var(--line)', background: m.kelas ? 'var(--surface-sunken)' : 'var(--surface-raised)', height: '100%' }}>
                          <span aria-hidden style={{ fontSize: 26 }}>{m.ikon}</span>
                          <strong>{m.judul}</strong>
                          <span className="t-body-sm muted">{m.desc}</span>
                          <span className="t-body-sm" style={{ marginTop: 'auto', fontWeight: 700, color: 'var(--indigo)' }}>MAIN →</span>
                        </Link>
                      </li>))}
                  </ul>
                </article>))}
            </div>
            <p className="t-body-sm muted" style={{ marginTop: 16, maxWidth: '68ch' }}>
              Untuk guru: Tarik Tambang dimainkan dua tim di satu layar proyektor. Soal latihan di sini berbeda dari Bank Soal ulangan,
              karena jawaban ditampilkan setelah menjawab.
            </p>
          </section>
        ) : null}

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
