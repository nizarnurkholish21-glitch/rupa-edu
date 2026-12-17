import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { SearchForm } from '@/components/SearchForm';
import { TextReveal } from '@/components/fx/TextReveal';
import { Ilustrasi } from '@/components/ilustrasi/Ilustrasi';
import { LabArt } from '@/components/fx/LabArt';
import { POPULAR_TOPICS } from '@/lib/search';
import { LABS } from '@/lib/artlab/labs';

const Arrow = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
const I = ({ d }: { d: string }) => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

const DOORS = [
  { art: 'cari', href: '/cari?q=warna', title: 'Cari sesuatu', body: 'Konsep, teknik, tokoh, dan sejarah seni, lengkap dengan sumber dan lisensinya. Tanpa login.', go: 'Coba cari “warna”', icon: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5' },
  { art: 'kelas', href: '/masuk', title: 'Lanjutkan belajar', body: 'Siswa dan guru masuk untuk membuka kelas, materi, tugas, dan kuis. Bergabung memakai kode dari guru.', go: 'Masuk ke ruang belajar', icon: 'M4 5h16v12H4zM8 21h8M12 17v4' },
  { art: 'artlab', href: '/art-lab', title: 'Mulai berkarya', body: 'Main kuis, tarik tambang, teka-teki, dan coba studio praktik di Art Lab.', go: 'Buka Art Lab', icon: 'M12 3a9 9 0 1 0 0 18c1 0 1.5-.7 1.5-1.5 0-1.2-1-1.5-1-2.5S13.4 15 15 15h2a4 4 0 0 0 4-4c0-4.4-4-8-9-8zM7.5 11.5h.01M10.5 7.5h.01M15.5 8.5h.01' },
];

const JELAJAHI = [
  { art: 'perpustakaan', href: '/perpustakaan', title: 'Perpustakaan', body: 'Buku Seni Rupa SD–SMA, bisa dicari per kata.' },
  { art: 'nusantara', href: '/nusantara', title: 'Warna Nusantara', body: 'Motif, kriya, dan rumah adat 38 provinsi.' },
  { art: 'galeri', href: '/galeri', title: 'Galeri', body: 'Karya siswa yang sudah dikurasi.' },
];

const GURU = [
  { title: 'Modul ajar → Canvas', body: 'RUPA menyiapkan paket untuk Claude. Hasilnya kembali menjadi slide interaktif, kuis latihan, dan berkas impor Canvas (halaman + New Quizzes).', icon: 'M4 4h12l4 4v12H4zM16 4v4h4M8 13h8M8 17h5' },
  { title: 'Administrasi guru dalam Word', body: 'CP & TP, ATP, minggu efektif, Prota, Promes, dan Silabus disusun dari kalender sekolah dan CP resmi, memakai kop sekolah.', icon: 'M6 3h9l5 5v13H6zM15 3v5h5M9 13h6M9 17h6' },
  { title: 'Kelas, tugas, dan absensi', body: 'Bagikan materi per pertemuan, kumpulkan tugas, catat kehadiran, lalu ekspor rekap untuk Excel.', icon: 'M8 7V3M16 7V3M4 9h16M5 5h14v15H5zM9 14l2 2 4-4' },
  { title: 'Jejak Karya dan Galeri', body: 'Proses karya siswa tercatat dari sketsa sampai jadi. Karya tayang di Galeri hanya setelah dikurasi guru dan disetujui wali.', icon: 'M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5M15 9h.01' },
];

export default function Beranda() {
  const featured = LABS.slice(0, 8);
  return (
    <>
      <Header showSearch={false} />
      <main id="konten">
        {/* -------------------------------------------------- hero */}
        <section className="hero" aria-labelledby="judul-beranda">
          <div className="hero-wordmark" aria-hidden="true" data-parallax="0.08">RUPA</div>
          <div className="container hero-grid">
            <div>
              <p className="eyebrow fade-load">Seni rupa untuk sekolah</p>
              <TextReveal as="h1" id="judul-beranda" className="hero-title on-load" text="Belajar. Menemukan. Berkarya." />
              <p className="t-body muted fade-load" style={{ marginTop: 20, maxWidth: '54ch', fontSize: 18, lineHeight: '28px', '--d': '250ms' } as React.CSSProperties}>
                Tanyakan apa saja dengan bahasa sehari-hari. Setiap jawaban menyebut <span className="hl">sumbernya</span>, dan kamu tidak perlu login untuk mencari.
              </p>
              <div className="fade-load" style={{ marginTop: 28, maxWidth: 620, '--d': '350ms' } as React.CSSProperties}>
                <SearchForm hero />
              </div>
              <div style={{ marginTop: 16, display: 'flex', flexWrap: 'wrap', gap: 8 }} aria-label="Topik yang sering dicari" className="fade-load">
                {POPULAR_TOPICS.map((t) => (
                  <Link key={t} href={`/cari?q=${encodeURIComponent(t)}`} className="chip">{t}</Link>
                ))}
              </div>
            </div>

            <div className="hero-art" aria-hidden="true">
              <div className="blur-blob" style={{ width: 340, height: 340, right: '6%', top: '4%', background: 'var(--indigo)', opacity: 0.35 }} />
              <div className="blur-blob" style={{ width: 260, height: 260, left: '4%', bottom: '6%', background: 'var(--kunyit)', opacity: 0.35 }} />
              <div className="navy-panel" style={{ position: 'absolute', inset: '8% 10% 10% 14%', borderRadius: 'var(--radius-xl)' }} data-parallax="0.05">
                <svg viewBox="0 0 300 300" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => {
                    const a0 = (i * 30 - 90) * (Math.PI / 180), a1 = ((i + 1) * 30 - 90) * (Math.PI / 180);
                    const fills = ['var(--kunyit)', 'var(--terakota)', 'var(--langit)', 'var(--indigo)', 'var(--daun)', 'var(--on-navy)'];
                    return <path key={i} d={`M150 150 L${150 + 92 * Math.cos(a0)} ${150 + 92 * Math.sin(a0)} A92 92 0 0 1 ${150 + 92 * Math.cos(a1)} ${150 + 92 * Math.sin(a1)} Z`} fill={fills[i % 6]} opacity={0.92} />;
                  })}
                  <circle cx="150" cy="150" r="38" fill="var(--navy)" />
                </svg>
              </div>
              <div className="float-card glass" style={{ left: 0, top: '10%', width: 210 }} data-parallax="0.18">
                <p className="t-label" style={{ color: 'var(--indigo)' }}>LAB WARNA</p>
                <p className="t-title" style={{ marginTop: 6 }}>Komplementer, analog, triadik</p>
              </div>
              <div className="float-card glass" style={{ right: 0, top: '46%', width: 230 }} data-parallax="0.26">
                <p className="t-label" style={{ color: 'var(--daun)' }}>✓ BERSUMBER</p>
                <p className="t-body-sm" style={{ marginTop: 6 }}>Jawaban menyebut judul buku, bab, dan halaman.</p>
              </div>
              <div className="float-card" style={{ left: '8%', bottom: 0, background: 'var(--indigo)', color: 'var(--on-indigo)', width: 190 }} data-parallax="0.14">
                <p style={{ fontSize: 40, lineHeight: '44px', fontWeight: 800, letterSpacing: '-0.03em' }}>{LABS.length}</p>
                <p className="t-body-sm">lab interaktif, tanpa login</p>
              </div>
            </div>
          </div>
        </section>

        {/* -------------------------------------------------- tiga pintu */}
        <section className="container" aria-labelledby="judul-tiga-pintu">
          <div className="navy-panel" style={{ padding: 'clamp(28px, 5vw, 64px)' }} data-reveal>
            <div className="blur-blob" style={{ width: 420, height: 420, right: -120, top: -160, background: 'var(--indigo)', opacity: 0.55 }} aria-hidden="true" />
            <p className="eyebrow" style={{ color: 'var(--on-navy-muted)' }}>Mulai dari mana?</p>
            <TextReveal id="judul-tiga-pintu" className="section-title" text="Tiga pintu, satu ruang belajar." />
            <div className="grid-3" style={{ marginTop: 40, position: 'relative' }} data-stagger>
              {DOORS.map((d) => (
                <Link key={d.title} href={d.href} className="door">
                  <span className="door-art"><Ilustrasi nama={d.art} /></span>
                  <span className="t-heading-2">{d.title}</span>
                  <span className="t-body-sm" style={{ color: 'var(--on-navy-muted)' }}>{d.body}</span>
                  <span className="go">{d.go} <Arrow /></span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* -------------------------------------------------- jelajahi */}
        <section className="section container" aria-labelledby="judul-jelajahi">
          <p className="eyebrow" data-reveal>Jelajahi</p>
          <TextReveal id="judul-jelajahi" className="section-title" text="Buku, budaya, dan karya." />
          <ul className="pic-grid" style={{ marginTop: 28 }} data-stagger>
            {JELAJAHI.map((j) => (
              <li key={j.href}>
                <Link href={j.href} className="pic-card">
                  <span className="pic"><Ilustrasi nama={j.art} /></span>
                  <strong>{j.title}</strong>
                  <span className="t-body-sm muted">{j.body}</span>
                  <span className="go">Buka →</span>
                </Link>
              </li>))}
          </ul>
        </section>

        {/* -------------------------------------------------- untuk guru */}
        <section className="section container" aria-labelledby="judul-guru">
          <div className="sticky-split">
            <div className="sticky-col">
              <p className="eyebrow" data-reveal>Untuk guru</p>
              <TextReveal id="judul-guru" className="section-title" text="Persiapan mengajar, lebih ringan." />
              <p className="muted" style={{ marginTop: 16, maxWidth: '46ch', fontSize: 18, lineHeight: '28px' }} data-reveal>
                Dari rancangan modul sampai berkas yang tinggal diunggah ke Canvas. Guru tetap memeriksa dan memutuskan; RUPA menyiapkan alurnya.
              </p>
              <p style={{ marginTop: 24 }} data-reveal><Link className="btn btn-primary" href="/ruang">Buka ruang guru <Arrow /></Link></p>
            </div>
            <ul className="list-plain" style={{ gap: 20 }} data-stagger>
              {GURU.map((g) => (
                <li key={g.title} className="card feature-card" style={{ padding: 28 }}>
                  <span className="icon-tile"><I d={g.icon} /></span>
                  <div>
                    <h3 className="t-heading-2">{g.title}</h3>
                    <p className="muted" style={{ marginTop: 8 }}>{g.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* -------------------------------------------------- art lab */}
        <section className="container" aria-labelledby="judul-lab">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
            <div>
              <p className="eyebrow" data-reveal>Art Lab</p>
              <TextReveal id="judul-lab" className="section-title" text="Coba, amati, buktikan sendiri." />
            </div>
            <Link className="btn btn-secondary" href="/art-lab" data-reveal>Semua {LABS.length} lab <Arrow /></Link>
          </div>
          <ul className="lab-grid" style={{ marginTop: 36 }}>
            {featured.map((l, i) => (
              <li key={l.slug}>
                <Link href={`/art-lab/${l.slug}`} className="lab-tile" data-img-reveal style={{ '--d': `${(i % 4) * 90}ms` } as React.CSSProperties}>
                  <div className="art media"><LabArt seed={l.slug} /></div>
                  <strong className="t-title">{l.title}</strong>
                  <span className="t-body-sm muted">{l.topics}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* -------------------------------------------------- ajakan */}
        <section className="section container" aria-labelledby="judul-ajakan">
          <div className="glass cta-band" style={{ borderRadius: 'var(--radius-xl)', position: 'relative', overflow: 'hidden' }} data-reveal>
            <div className="blur-blob" style={{ width: 380, height: 380, left: -120, bottom: -200, background: 'var(--langit)' }} aria-hidden="true" />
            <div className="blur-blob" style={{ width: 300, height: 300, right: -80, top: -140, background: 'var(--kunyit)', opacity: 0.35 }} aria-hidden="true" />
            <TextReveal id="judul-ajakan" className="section-title" text="Siap memulai?" />
            <p className="muted" style={{ marginTop: 12, maxWidth: '52ch', marginInline: 'auto', position: 'relative' }}>Siswa bergabung memakai kode kelas dari guru. Guru dan sekolah yang ingin memakai RUPA dapat menghubungi pengelola.</p>
            <div style={{ marginTop: 28, display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center', position: 'relative' }}>
              <Link className="btn btn-primary" href="/gabung">Gabung dengan kode</Link>
              <Link className="btn btn-secondary" href="/perpustakaan">Jelajahi perpustakaan</Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
