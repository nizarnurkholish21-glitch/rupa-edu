import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { imageUrls } from '@/lib/jejak/queries';
import { formatDateTime } from '@/lib/lms/format';
import { createServerSupabase } from '@/lib/supabase/server';
import { resolveReports } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Moderasi Galeri', robots: { index: false } };
const REASON: Record<string, string> = { data_pribadi: 'Data pribadi anak', hak_cipta: 'Hak cipta', tidak_pantas: 'Tidak pantas', lainnya: 'Lainnya' };

export default async function ModerasiPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { ok } = await searchParams;
  const db = await createServerSupabase();
  const { data } = await db.rpc('moderation_queue');
  const rows = (data ?? []) as { artwork_id: string; title: string; images: string[]; owner_name: string; hidden: boolean; reasons: string[]; notes: string[]; reports: number; first_at: string }[];
  const urls = await imageUrls(rows.map((r) => r.images[0]).filter(Boolean) as string[]);
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <p className="t-body-sm"><Link href="/karya">Jejak Karya</Link> / Moderasi</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 8px' }}>Laporan karya di Galeri</h1>
        <p className="muted" style={{ maxWidth: '68ch' }}>Laporan data pribadi anak didahulukan dan karyanya sudah otomatis disembunyikan. Tinjau fotonya: tayangkan kembali bila aman, atau turunkan dengan catatan untuk siswa.</p>
        {ok ? <div className="notice" role="status" style={{ marginTop: 16 }}><strong>Tersimpan</strong>Keputusan dicatat di jejak audit.</div> : null}
        {rows.length === 0 ? <p className="muted" style={{ marginTop: 24 }}>Tidak ada laporan terbuka.</p> : (
          <ul className="list-plain stack" style={{ marginTop: 24, gap: 16 }}>{rows.map((r) => (
            <li key={r.artwork_id} className="card" style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              <Link href={`/karya/${r.artwork_id}`} className="art-thumb" style={{ width: 200 }} aria-label={r.title}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {urls.get(r.images[0] ?? '') ? <img src={urls.get(r.images[0] ?? '')} alt="" /> : <span className="muted t-body-sm">Tanpa foto</span>}
              </Link>
              <div className="stack" style={{ gap: 6, flex: '1 1 280px' }}>
                <p className="t-title"><Link href={`/karya/${r.artwork_id}`}>{r.title}</Link> <span className={`badge ${r.hidden ? 'badge-off' : 'badge-ok'}`}>{r.hidden ? 'Disembunyikan' : 'Masih tayang'}</span></p>
                <p className="t-body-sm muted">{r.owner_name} · {r.reports} laporan sejak {formatDateTime(r.first_at)}</p>
                <p className="t-body-sm">Alasan: {r.reasons.map((x) => REASON[x] ?? x).join(', ')}</p>
                {r.notes.length ? <ul className="t-body-sm" style={{ paddingLeft: 20 }}>{r.notes.slice(0, 5).map((n, i) => <li key={i}>{n}</li>)}</ul> : null}
                <form action={resolveReports} className="stack" style={{ gap: 6 }}>
                  <input type="hidden" name="id" value={r.artwork_id} />
                  <div className="field"><label htmlFor={`c-${r.artwork_id}`}>Catatan untuk siswa (wajib bila diturunkan)</label><input id={`c-${r.artwork_id}`} name="catatan" maxLength={500} /></div>
                  <div className="row" style={{ gap: 8 }}>
                    <button className="btn btn-secondary" type="submit" name="keputusan" value="tayang">Aman, tayangkan kembali</button>
                    <button className="btn btn-danger" type="submit" name="keputusan" value="turun">Turunkan dari Galeri</button>
                  </div>
                </form>
              </div>
            </li>
          ))}</ul>
        )}
      </main>
      <Footer />
    </>
  );
}
