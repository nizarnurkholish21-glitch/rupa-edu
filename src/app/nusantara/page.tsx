import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { NotConfigured } from '@/components/NotConfigured';
import { supabaseConfig } from '@/lib/config';
import { CULTURE_LABEL, NASIONAL, WILAYAH, isDaerah } from '@/lib/nusantara';
import { createServerSupabase } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Warna Nusantara',
  description: 'Ensiklopedia seni, motif, kriya, dan budaya dari 38 provinsi Indonesia. Setiap entri bersumber dan bisa diperiksa.',
  alternates: { canonical: '/nusantara' },
};

type Item = { slug: string; title: string; summary: string; region: string | null; culture_category: string ; image_url: string | null; image_alt: string | null };

function href(k?: string, d?: string) {
  const p = new URLSearchParams();
  if (k) p.set('k', k);
  if (d) p.set('d', d);
  const s = p.toString();
  return s ? `/nusantara?${s}` : '/nusantara';
}

export default async function NusantaraPage({ searchParams }: { searchParams: Promise<{ k?: string; d?: string }> }) {
  const sp = await searchParams;
  const k = sp.k && sp.k in CULTURE_LABEL ? sp.k : undefined;
  const d = isDaerah(sp.d) ? sp.d : undefined;
  if (!supabaseConfig()) return <><Header /><main id="konten" className="container" style={{ paddingTop: 48 }}><h1 className="t-heading-1">Warna Nusantara</h1><NotConfigured what="Warna Nusantara" /></main><Footer /></>;

  const db = await createServerSupabase();
  const q = (cols: string) => db.from('public_items').select(cols).eq('published', true).not('culture_category', 'is', null).order('title');
  // Kolom foto ada setelah migrasi 18; bila belum dijalankan, daftar tetap tampil tanpa foto.
  let r = await q('slug,title,summary,region,culture_category,image_url,image_alt');
  if (r.error) r = await q('slug,title,summary,region,culture_category');
  const data = r.data as unknown as Item[] | null;
  const all = (data ?? []) as Item[];
  const items = all.filter((i) => (!k || i.culture_category === k) && (!d || i.region === d));
  const perDaerah = new Map<string, number>();
  for (const i of all) if (i.region) perDaerah.set(i.region, (perDaerah.get(i.region) ?? 0) + 1);
  const provinsiTerisi = WILAYAH.flatMap((w) => w.provinsi).filter((p) => perDaerah.has(p)).length;

  return (
    <>
      <Header />
      <main id="konten">
        <section className="container" style={{ paddingTop: 40 }}>
          <div className="dash-hero" data-reveal>
            <div className="stack" style={{ gap: 12 }}>
              <p className="t-label muted">Ensiklopedia budaya</p>
              <h1 className="t-heading-1">Warna Nusantara</h1>
              <p style={{ maxWidth: '64ch' }}>Seni, motif, kriya, tekstil, arsitektur, pertunjukan, museum, dan tokoh dari seluruh Indonesia. Setiap entri ditulis ulang dengan kata-kata kami dan mencantumkan sumber yang bisa Anda periksa. Foto tidak kami salin; buka tautan sumber untuk melihatnya.</p>
            </div>
            <dl className="stack" style={{ gap: 8, alignSelf: 'center' }}>
              <div><dt className="t-label muted">Entri</dt><dd className="t-heading-2">{all.length}</dd></div>
              <div><dt className="t-label muted">Provinsi terwakili</dt><dd className="t-heading-2">{provinsiTerisi} / 38</dd></div>
            </dl>
          </div>
        </section>

        <section className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
          <form method="get" action="/nusantara" className="row" style={{ gap: 12, alignItems: 'end', flexWrap: 'wrap' }}>
            {k ? <input type="hidden" name="k" value={k} /> : null}
            <div className="field">
              <label htmlFor="daerah">Daerah</label>
              <select id="daerah" name="d" defaultValue={d ?? ''}>
                <option value="">Semua daerah</option>
                <option value={NASIONAL}>Nasional ({perDaerah.get(NASIONAL) ?? 0})</option>
                {WILAYAH.map((w) => (
                  <optgroup key={w.nama} label={w.nama}>
                    {w.provinsi.map((p) => <option key={p} value={p}>{p} ({perDaerah.get(p) ?? 0})</option>)}
                  </optgroup>
                ))}
              </select>
            </div>
            <button type="submit" className="btn btn-secondary">Tampilkan</button>
            {d ? <Link className="t-body-sm" href={href(k)}>Hapus filter daerah</Link> : null}
          </form>

          <nav className="row" style={{ gap: 8, marginTop: 16, flexWrap: 'wrap' }} aria-label="Kategori">
            <Link className={`chip${!k ? ' chip-active' : ''}`} href={href(undefined, d)} aria-current={!k ? 'page' : undefined}>Semua</Link>
            {Object.entries(CULTURE_LABEL).map(([id, l]) => <Link key={id} className={`chip${k === id ? ' chip-active' : ''}`} href={href(id, d)} aria-current={k === id ? 'page' : undefined}>{l}</Link>)}
          </nav>

          <p className="t-body-sm muted" style={{ marginTop: 16 }} aria-live="polite">{items.length} entri{d ? ` dari ${d}` : ''}{k ? ` dalam kategori ${CULTURE_LABEL[k]}` : ''}.</p>

          {all.length === 0 ? (
            <p className="muted" style={{ marginTop: 24 }}>Belum ada entri. Jika Anda admin, jalankan SQL migrasi 15 (lihat docs/panduan-setup-gratis.md).</p>
          ) : items.length === 0 ? (
            <p className="muted" style={{ marginTop: 24 }}>Belum ada entri untuk pilihan ini.</p>
          ) : (
            <ul className="grid-3" style={{ listStyle: 'none', padding: 0, marginTop: 16 }} data-stagger>{items.map((i) => (
              <li key={i.slug} className="card stack" style={{ gap: 6 }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- foto Commons; kredit di halaman entri */}
                {i.image_url ? <img src={i.image_url} alt={i.image_alt ?? ''} loading="lazy" width={400} height={220} style={{ width: '100%', height: 160, objectFit: 'cover', borderRadius: 8 }} /> : null}
                <span className="badge badge-kind" style={{ alignSelf: 'flex-start' }}>{CULTURE_LABEL[i.culture_category] ?? i.culture_category}</span>
                <h2 className="t-title"><Link href={`/pengetahuan/${i.slug}`}>{i.title}</Link></h2>
                {i.region ? <p className="t-body-sm muted">{i.region}</p> : null}
                <p className="t-body-sm">{i.summary}</p>
              </li>))}</ul>
          )}
          <p className="t-body-sm muted" style={{ marginTop: 32, maxWidth: '68ch' }}>Menemukan kekeliruan atau punya sumber yang lebih kuat? Sampaikan kepada admin sekolah. Entri diperiksa staf RUPA EDU sebelum diubah.</p>
        </section>
      </main>
      <Footer />
    </>
  );
}
