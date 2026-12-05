import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { NotConfigured } from '@/components/NotConfigured';
import { ArtworkCard } from '@/components/jejak/ArtworkCard';
import { getCurrentUser } from '@/lib/auth';
import { supabaseConfig } from '@/lib/config';
import { artworksOf, curationQueue, imageUrls, myArtworks, myChildren, schoolArtworks } from '@/lib/jejak/queries';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Jejak Karya', robots: { index: false } };

const OK: Record<string, string> = {
  wali: 'Akun Anda sudah terhubung sebagai orang tua/wali. Karya dan permintaan persetujuan anak Anda tampil di bawah.',
  dihapus: 'Karya sudah dihapus beserta fotonya.',
};

export default async function KaryaPage({ searchParams }: { searchParams: Promise<{ ok?: string; galat?: string }> }) {
  if (!supabaseConfig()) return <><Header /><main id="konten" className="container" style={{ paddingTop: 48 }}><NotConfigured what="Jejak Karya" /></main><Footer /></>;
  const user = await getCurrentUser();
  if (!user) redirect('/masuk');
  const { ok, galat } = await searchParams;
  const roles = new Set(user.memberships.map((m) => m.role));
  const schools = [...new Set(user.memberships.map((m) => m.school_id).filter(Boolean))] as string[];
  const [mine, children, queue, others] = await Promise.all([
    myArtworks(user.id),
    roles.has('guardian') ? myChildren() : Promise.resolve([]),
    roles.has('teacher') || roles.has('school_admin') || roles.has('super_admin') ? curationQueue() : Promise.resolve([]),
    schoolArtworks(schools, user.id),
  ]);
  const kidsWorks = await artworksOf(children.map((c) => c.student_id));
  const all = [...mine, ...kidsWorks, ...others];
  const urls = await imageUrls([...new Set(all.map((a) => a.images[0]).filter(Boolean))] as string[]);
  const kidName = new Map(children.map((c) => [c.student_id, c.display_name]));
  const needsMe = kidsWorks.filter((a) => a.visibility === 'publik' && !a.guardian_ok_at);
  const isStaff = roles.has('teacher') || roles.has('school_admin');
  const othersShown = others.filter((a) => !kidName.has(a.owner_id));

  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48, paddingBottom: 48 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start' }}>
          <div>
            <h1 className="t-heading-1">Jejak Karya</h1>
            <p className="muted" style={{ marginTop: 8, maxWidth: '64ch' }}>Portofolio karya: foto, sketsa, proses, dan refleksi. Pribadi secara bawaan; tampil di Galeri hanya bila dipilih siswa, dikurasi guru, dan disetujui orang tua/wali.</p>
          </div>
          <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link className="btn btn-primary" href="/karya/baru">Tambah karya</Link>
            <a className="btn btn-secondary" href="/karya/portofolio" download>Unduh portofolio (PDF)</a>
            <Link className="btn btn-secondary" href="/karya/pameran">Pameran</Link>
            <Link className="btn btn-secondary" href="/karya/tantangan">Tantangan</Link>
            <Link className="btn btn-secondary" href="/galeri">Galeri publik</Link>
          </span>
        </div>
        {ok && OK[ok] ? <div className="notice" role="status" style={{ marginTop: 24 }}><strong>Berhasil</strong>{OK[ok]}</div> : null}
        {galat ? <div className="notice notice-danger" role="alert" style={{ marginTop: 24 }}><strong>Belum berhasil</strong>{galat === 'salin' ? 'Pengumpulan tugas tidak bisa disalin.' : 'Terjadi kesalahan.'}</div> : null}

        <div style={{ display: 'grid', gap: 40, marginTop: 32 }}>
          {isStaff || roles.has('super_admin') ? (
            <section aria-labelledby="judul-kurasi" className="card">
              <h2 id="judul-kurasi" className="t-title">Antrean kurasi: {queue.length} karya</h2>
              <p className="t-body-sm muted" style={{ marginTop: 4 }}>Karya siswa Anda yang diajukan ke Galeri publik. <Link href="/karya/kurasi">Buka antrean</Link> · <Link href="/karya/moderasi">Laporan Galeri</Link></p>
            </section>
          ) : null}

          {children.length ? (
            <section aria-labelledby="judul-anak">
              <h2 id="judul-anak" className="t-heading-2">Karya anak Anda</h2>
              {needsMe.length ? <div className="notice" style={{ marginTop: 12 }}><strong>{needsMe.length} karya menunggu persetujuan Anda</strong>Buka karyanya, periksa foto dan nama tampilannya, lalu pilih setuju atau tidak.</div> : null}
              {kidsWorks.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>{children.map((c) => c.display_name).join(', ')} belum menyimpan karya.</p> : (
                <ul className="art-grid" style={{ marginTop: 12 }}>{kidsWorks.map((a) => <ArtworkCard key={a.id} a={a} url={urls.get(a.images[0] ?? '')} sub={kidName.get(a.owner_id)} />)}</ul>
              )}
            </section>
          ) : null}

          <section aria-labelledby="judul-saya">
            <h2 id="judul-saya" className="t-heading-2">Karyaku</h2>
            {mine.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Belum ada karya. Tambahkan karya baru, atau simpan pengumpulan tugas lewat tombol &ldquo;Simpan ke Jejak Karya&rdquo; di halaman tugas.</p> : (
              <ul className="art-grid" style={{ marginTop: 12 }}>{mine.map((a) => <ArtworkCard key={a.id} a={a} url={urls.get(a.images[0] ?? '')} guardianRule={roles.has('student')} />)}</ul>
            )}
          </section>

          {othersShown.length ? (
            <section aria-labelledby="judul-sekolah">
              <h2 id="judul-sekolah" className="t-heading-2">Karya warga sekolah</h2>
              <p className="t-body-sm muted" style={{ marginTop: 4 }}>Karya yang dibagikan pemiliknya untuk sekolah.</p>
              <ul className="art-grid" style={{ marginTop: 12 }}>{othersShown.map((a) => <ArtworkCard key={a.id} a={a} url={urls.get(a.images[0] ?? '')} />)}</ul>
            </section>
          ) : null}
        </div>
      </main>
      <Footer />
    </>
  );
}
