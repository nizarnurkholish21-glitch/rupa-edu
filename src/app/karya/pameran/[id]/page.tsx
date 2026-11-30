import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ArtworkCard } from '@/components/jejak/ArtworkCard';
import { Paragraphs } from '@/components/lms/ClassShell';
import { getCurrentUser } from '@/lib/auth';
import { imageUrls, schoolArtworks } from '@/lib/jejak/queries';
import type { Artwork } from '@/lib/jejak/types';
import { createServerSupabase } from '@/lib/supabase/server';
import { deleteExhibition, exhibitionItem, updateExhibition } from '../../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Pameran', robots: { index: false } };

export default async function PameranDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ galat?: string }> }) {
  const { id } = await params;
  const { galat } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect('/masuk');
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await createServerSupabase();
  const { data: e } = await db.from('exhibitions').select('id,school_id,title,description,visibility,published').eq('id', id).maybeSingle();
  if (!e) notFound();
  const manage = user.memberships.some((m) => m.school_id === e.school_id && (m.role === 'teacher' || m.role === 'school_admin')) || user.memberships.some((m) => m.role === 'super_admin');
  const { data: items } = await db.from('exhibition_items').select('artwork_id,position').eq('exhibition_id', id).order('position');
  const ids = (items ?? []).map((i) => i.artwork_id as string);
  const { data: arts } = ids.length ? await db.from('artworks').select('*').in('id', ids) : { data: [] };
  const shown = ((arts ?? []) as Artwork[]).filter((a) => e.visibility !== 'publik' || a.published_at || manage);
  const candidates = manage ? (await schoolArtworks([e.school_id as string], '00000000-0000-0000-0000-000000000000')).filter((a) => !ids.includes(a.id)) : [];
  const urls = await imageUrls([...shown, ...candidates].map((a) => a.images[0]).filter(Boolean) as string[]);
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <p className="t-body-sm"><Link href="/karya">Jejak Karya</Link> / <Link href="/karya/pameran">Pameran</Link> / {e.title}</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 4px' }}>{e.title}</h1>
        <p className="muted">{e.visibility === 'publik' ? 'Pameran publik' : 'Pameran sekolah'} · {e.published ? 'dibuka' : 'draf (belum terlihat siswa)'}
          {e.visibility === 'publik' && e.published ? <> · <Link href={`/galeri/pameran/${e.id}`}>Lihat di Galeri</Link></> : null}</p>
        {e.description ? <div style={{ marginTop: 12, maxWidth: '68ch' }}><Paragraphs text={e.description as string} /></div> : null}
        {galat ? <div className="notice notice-danger" role="alert" style={{ marginTop: 16 }}><strong>Belum berhasil</strong>{galat}</div> : null}
        {manage ? (
          <div className="row" style={{ gap: 8, marginTop: 16 }}>
            <form action={updateExhibition}><input type="hidden" name="id" value={id} /><input type="hidden" name="published" value={e.published ? '0' : '1'} />
              <button className="btn btn-primary" type="submit">{e.published ? 'Tutup pameran' : 'Buka pameran'}</button></form>
            <form action={updateExhibition}><input type="hidden" name="id" value={id} /><input type="hidden" name="visibility" value={e.visibility === 'publik' ? 'sekolah' : 'publik'} />
              <button className="btn btn-secondary" type="submit">Jadikan {e.visibility === 'publik' ? 'pameran sekolah' : 'pameran publik'}</button></form>
            <form action={deleteExhibition}><input type="hidden" name="id" value={id} /><button className="btn btn-danger" type="submit">Hapus pameran</button></form>
          </div>
        ) : null}
        {e.visibility === 'publik' && manage ? <p className="t-body-sm muted" style={{ marginTop: 8 }}>Di Galeri hanya tampil karya yang sudah dikurasi dan disetujui wali (berlabel &ldquo;Tayang di Galeri&rdquo;).</p> : null}

        <h2 className="t-heading-2" style={{ marginTop: 32 }}>Karya dalam pameran ({shown.length})</h2>
        {shown.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Belum ada karya.</p> : (
          <ul className="art-grid" style={{ marginTop: 12 }}>{shown.map((a) => (
            <ArtworkCard key={a.id} a={a} url={urls.get(a.images[0] ?? '')}>
              {manage ? <form action={exhibitionItem}><input type="hidden" name="exhibition_id" value={id} /><input type="hidden" name="artwork_id" value={a.id} /><input type="hidden" name="op" value="hapus" /><button className="btn btn-secondary" type="submit">Keluarkan</button></form> : null}
            </ArtworkCard>
          ))}</ul>
        )}
        {manage ? (
          <details className="panel" style={{ marginTop: 32 }} open={shown.length === 0}>
            <summary>Tambah karya dari sekolah ({candidates.length} tersedia)</summary>
            <p className="t-body-sm muted" style={{ marginTop: 8 }}>Hanya karya yang dibagikan pemiliknya untuk sekolah atau publik. Karya pribadi tidak bisa dipamerkan.</p>
            <ul className="art-grid" style={{ marginTop: 12 }}>{candidates.map((a) => (
              <ArtworkCard key={a.id} a={a} url={urls.get(a.images[0] ?? '')}>
                <form action={exhibitionItem}><input type="hidden" name="exhibition_id" value={id} /><input type="hidden" name="artwork_id" value={a.id} /><button className="btn btn-primary" type="submit">Masukkan</button></form>
              </ArtworkCard>
            ))}</ul>
          </details>
        ) : null}
      </main>
      <Footer />
    </>
  );
}
