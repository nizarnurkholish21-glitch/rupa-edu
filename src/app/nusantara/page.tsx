import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { NotConfigured } from '@/components/NotConfigured';
import { supabaseConfig } from '@/lib/config';
import { CULTURE_LABEL } from '@/lib/nusantara';
import { createServerSupabase } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Warna Nusantara', description: 'Ensiklopedia seni, motif, kriya, dan budaya Nusantara yang bersumber.' };

export default async function NusantaraPage({ searchParams }: { searchParams: Promise<{ k?: string }> }) {
  const { k } = await searchParams;
  if (!supabaseConfig()) return <><Header /><main id="konten" className="container" style={{ paddingTop: 48 }}><h1 className="t-heading-1">Warna Nusantara</h1><NotConfigured what="Warna Nusantara" /></main><Footer /></>;
  const db = await createServerSupabase();
  let q = db.from('public_items').select('slug,title,summary,region,culture_category').eq('published', true).not('culture_category', 'is', null).order('title');
  if (k && k in CULTURE_LABEL) q = q.eq('culture_category', k);
  const { data } = await q;
  const items = (data ?? []) as { slug: string; title: string; summary: string; region: string | null; culture_category: string }[];
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48, paddingBottom: 48 }}>
        <h1 className="t-heading-1">Warna Nusantara</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: '68ch' }}>Ensiklopedia seni, motif, kriya, dan budaya Nusantara. Setiap entri mencantumkan asal, konteks, dan sumber yang bisa diperiksa. Kami tidak menuliskan asal-usul motif tanpa sumber.</p>
        <nav className="row" style={{ gap: 8, marginTop: 16 }} aria-label="Kategori">
          <Link className={`chip${!k ? ' chip-active' : ''}`} href="/nusantara">Semua</Link>
          {Object.entries(CULTURE_LABEL).map(([id, l]) => <Link key={id} className={`chip${k === id ? ' chip-active' : ''}`} href={`/nusantara?k=${id}`}>{l}</Link>)}
        </nav>
        {items.length === 0 ? <p className="muted" style={{ marginTop: 24 }}>Belum ada entri di kategori ini.</p> : (
          <ul className="grid-3" style={{ listStyle: 'none', padding: 0, marginTop: 24 }}>{items.map((i) => (
            <li key={i.slug} className="card stack" style={{ gap: 6 }}>
              <span className="badge badge-kind" style={{ alignSelf: 'flex-start' }}>{CULTURE_LABEL[i.culture_category] ?? i.culture_category}</span>
              <h2 className="t-title"><Link href={`/pengetahuan/${i.slug}`}>{i.title}</Link></h2>
              {i.region ? <p className="t-body-sm muted">{i.region}</p> : null}
              <p className="t-body-sm">{i.summary}</p>
            </li>))}</ul>
        )}
        <p className="t-body-sm muted" style={{ marginTop: 32, maxWidth: '68ch' }}>Punya pengetahuan budaya daerah yang ingin dimuat? Sampaikan kepada guru atau admin; entri baru ditulis dan diperiksa staf RUPA EDU beserta sumbernya.</p>
      </main>
      <Footer />
    </>
  );
}
