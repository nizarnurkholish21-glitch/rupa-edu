import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { curationQueue, imageUrls } from '@/lib/jejak/queries';
import { formatDateTime } from '@/lib/lms/format';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Antrean kurasi', robots: { index: false } };

export default async function KurasiPage() {
  const queue = await curationQueue();
  const urls = await imageUrls(queue.map((q) => q.images[0]).filter(Boolean) as string[]);
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <p className="t-body-sm"><Link href="/karya">Jejak Karya</Link> / Antrean kurasi</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 8px' }}>Antrean kurasi</h1>
        <p className="muted" style={{ maxWidth: '68ch' }}>Karya siswa Anda yang diajukan ke Galeri publik. Periksa: tidak ada wajah atau nama asli di foto, nama tampilan aman, isi pantas. Karya baru tayang setelah orang tua/wali juga menyetujui.</p>
        {queue.length === 0 ? <p className="muted" style={{ marginTop: 24 }}>Tidak ada karya yang menunggu.</p> : (
          <ul className="art-grid" style={{ marginTop: 24 }}>
            {queue.map((q) => (
              <li key={q.id} className="card stack" style={{ gap: 8, padding: 12 }}>
                <Link href={`/karya/${q.id}`} className="art-thumb" aria-label={q.title}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {urls.get(q.images[0] ?? '') ? <img src={urls.get(q.images[0] ?? '')} alt="" /> : <span className="muted t-body-sm">Tanpa foto</span>}
                </Link>
                <p className="t-title"><Link href={`/karya/${q.id}`}>{q.title}</Link></p>
                <p className="t-body-sm muted">{q.owner_name} · diajukan {formatDateTime(q.updated_at)}</p>
                <p className="t-body-sm">{q.guardian_ok ? 'Wali sudah setuju' : 'Wali belum menyetujui'}</p>
              </li>
            ))}
          </ul>
        )}
      </main>
      <Footer />
    </>
  );
}
