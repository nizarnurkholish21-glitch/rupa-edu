import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ArtworkCard } from '@/components/jejak/ArtworkCard';
import { Paragraphs } from '@/components/lms/ClassShell';
import { getCurrentUser } from '@/lib/auth';
import { imageUrls, myArtworks } from '@/lib/jejak/queries';
import type { Artwork } from '@/lib/jejak/types';
import { formatDate } from '@/lib/lms/format';
import { createServerSupabase } from '@/lib/supabase/server';
import { joinChallenge, toggleChallenge } from '../../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Tantangan', robots: { index: false } };

export default async function TantanganDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ galat?: string }> }) {
  const { id } = await params;
  const { galat } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect('/masuk');
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await createServerSupabase();
  const { data: c } = await db.from('challenges').select('id,title,brief,starts_on,ends_on,published,school_id').eq('id', id).maybeSingle();
  if (!c) notFound();
  const { data: manage } = await db.rpc('manages_challenge', { p_school: c.school_id });
  const { data: ents } = await db.from('challenge_entries').select('artwork_id').eq('challenge_id', id);
  const ids = (ents ?? []).map((e) => e.artwork_id as string);
  const { data: arts } = ids.length ? await db.from('artworks').select('*').in('id', ids) : { data: [] };
  const shown = (arts ?? []) as Artwork[];
  const mine = (await myArtworks(user.id)).filter((a) => a.visibility !== 'pribadi' && !ids.includes(a.id));
  const urls = await imageUrls(shown.map((a) => a.images[0]).filter(Boolean) as string[]);
  const today = new Date().toISOString().slice(0, 10), open = c.published && c.starts_on <= today && c.ends_on >= today;
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <p className="t-body-sm"><Link href="/karya/tantangan">Tantangan</Link> / {c.title}</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 4px' }}>{c.title}</h1>
        <p className="muted">{formatDate(c.starts_on as string)}–{formatDate(c.ends_on as string)} · {open ? 'dibuka' : c.published ? 'tidak sedang dibuka' : 'draf'}</p>
        {c.brief ? <div style={{ marginTop: 12, maxWidth: '68ch' }}><Paragraphs text={c.brief as string} /></div> : null}
        {galat ? <div className="notice notice-danger" role="alert" style={{ marginTop: 16 }}><strong>Belum berhasil</strong>{galat}</div> : null}
        {manage ? <form action={toggleChallenge} style={{ marginTop: 16 }}><input type="hidden" name="id" value={id} /><input type="hidden" name="published" value={c.published ? '0' : '1'} /><button className="btn btn-secondary" type="submit">{c.published ? 'Tarik (jadikan draf)' : 'Terbitkan'}</button></form> : null}
        {open ? (
          <section className="card" style={{ marginTop: 24 }} aria-labelledby="judul-ikut">
            <h2 id="judul-ikut" className="t-title">Ikutkan karyamu</h2>
            {mine.length === 0 ? <p className="t-body-sm muted" style={{ marginTop: 4 }}>Belum ada karya yang bisa diikutkan. Karya harus terlihat untuk Sekolah atau Publik. <Link href="/karya/baru">Tambah karya</Link></p> : (
              <form action={joinChallenge} className="row" style={{ gap: 8, marginTop: 8, alignItems: 'flex-end' }}>
                <input type="hidden" name="challenge_id" value={id} />
                <div className="field"><label htmlFor="artwork_id">Karya</label><select id="artwork_id" name="artwork_id">{mine.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</select></div>
                <button className="btn btn-primary" type="submit">Ikutkan</button>
              </form>
            )}
          </section>
        ) : null}
        <h2 className="t-heading-2" style={{ marginTop: 32 }}>Karya peserta ({shown.length})</h2>
        {shown.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Belum ada karya yang bisa Anda lihat.</p> : (
          <ul className="art-grid" style={{ marginTop: 12 }}>{shown.map((a) => (
            <ArtworkCard key={a.id} a={a} url={urls.get(a.images[0] ?? '')}>
              {a.owner_id === user.id || manage ? <form action={joinChallenge}><input type="hidden" name="challenge_id" value={id} /><input type="hidden" name="artwork_id" value={a.id} /><input type="hidden" name="op" value="keluar" /><button className="btn btn-secondary" type="submit">Keluarkan</button></form> : null}
            </ArtworkCard>))}</ul>
        )}
      </main>
      <Footer />
    </>
  );
}
