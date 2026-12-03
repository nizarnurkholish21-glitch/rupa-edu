import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { karyaById } from '@/lib/modul/karya';
import { JALUR, type Jalur } from '@/lib/jalur/data';

export function JalurBelajar({ j }: { j: Jalur }) {
  const lain = j.slug === 'desain-muda' ? JALUR['seni-berdampak'] : JALUR['desain-muda'];
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48, paddingBottom: 48 }}>
        <section className="stack" style={{ gap: 8 }}>
          <p className="eyebrow">Jalur belajar</p>
          <h1 className="t-heading-1">{j.judul}</h1>
          <p style={{ maxWidth: '64ch', marginTop: 8 }}>{j.ringkas}</p>
        </section>
        <div className="stack" style={{ gap: 32, marginTop: 32, maxWidth: '80ch' }}>
          <section className="stack" aria-labelledby="apa">
            <h2 id="apa" className="t-heading-2">Apa itu {j.judul}?</h2>
            {j.pengantar.map((p) => <p key={p}>{p}</p>)}
            <p className="t-body-sm muted"><strong>Kaitan dengan CP:</strong> {j.kaitanCp}</p>
          </section>
          <section aria-labelledby="langkah">
            <h2 id="langkah" className="t-heading-2">Lima langkah</h2>
            <ol className="stack" style={{ listStyle: 'none', padding: 0, marginTop: 12, gap: 12 }}>
              {j.langkah.map((l, i) => (
                <li key={l.judul} className="card">
                  <p className="t-title"><span className="badge badge-kind">{i + 1}</span> {l.judul}</p>
                  <p style={{ marginTop: 4 }}>{l.isi}</p>
                  <p className="t-body-sm" style={{ marginTop: 8 }}><strong>Coba:</strong> {l.aktivitas}</p>
                </li>
              ))}
            </ol>
          </section>
          <section aria-labelledby="proyek">
            <h2 id="proyek" className="t-heading-2">Contoh proyek per jenjang</h2>
            <ul className="grid-3" style={{ listStyle: 'none', padding: 0, marginTop: 12 }}>
              {j.proyek.map((p) => <li key={p.jenjang} className="card"><span className="badge badge-kind">{p.jenjang}</span><h3 className="t-title" style={{ marginTop: 8 }}>{p.judul}</h3><p className="t-body-sm" style={{ marginTop: 4 }}>{p.isi}</p></li>)}
            </ul>
          </section>
          <section aria-labelledby="latihan">
            <h2 id="latihan" className="t-heading-2">Latihan di Art Lab</h2>
            <p className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 8 }}>{j.lab.map((l) => <Link key={l.slug} className="chip" href={`/art-lab/${l.slug}`}>{l.label}</Link>)}</p>
          </section>
          <section aria-labelledby="karya">
            <h2 id="karya" className="t-heading-2">Pilihan karya akhir</h2>
            <p className="t-body-sm muted">Guru dapat memilih karya ini saat menyusun modul ajar.</p>
            <ul className="stack" style={{ paddingLeft: 20, marginTop: 8, gap: 6 }}>
              {j.karya.map((id) => { const k = karyaById(id); return <li key={id}><strong>{k.label}</strong>: {k.langkah.join(' → ')}</li>; })}
            </ul>
          </section>
          <section aria-labelledby="etika" className="notice">
            <strong id="etika">Berkarya dengan bertanggung jawab</strong>
            <ul style={{ paddingLeft: 20, marginTop: 4 }}>{j.etika.map((e) => <li key={e}>{e}</li>)}</ul>
          </section>
          <section aria-labelledby="refleksi">
            <h2 id="refleksi" className="t-heading-2">Refleksi</h2>
            <ul style={{ paddingLeft: 20, marginTop: 8 }}>{j.refleksi.map((r) => <li key={r}>{r}</li>)}</ul>
          </section>
          <p>Ikuti juga <Link href="/karya/tantangan">tantangan kreatif</Link>, atau lanjut ke jalur <Link href={`/${lain.slug}`}>{lain.judul}</Link>.</p>
        </div>
      </main>
      <Footer />
    </>
  );
}
