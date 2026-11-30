import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ItemForm } from '@/components/ItemForm';
import { getCurrentUser, isStaff } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Kelola pengetahuan', robots: { index: false } };

export default async function AdminPengetahuan({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const user = await getCurrentUser();
  if (!user || !isStaff(user)) redirect('/ruang');
  const { ok } = await searchParams;
  const db = await createServerSupabase();
  const { data } = await db.from('public_items').select('slug,title,published,is_demo,culture_category,source_url').order('updated_at', { ascending: false });
  const rows = (data ?? []) as { slug: string; title: string; published: boolean; is_demo: boolean; culture_category: string | null; source_url: string | null }[];
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <h1 className="t-heading-1">Kelola pengetahuan & Warna Nusantara</h1>
        {ok ? <div className="notice" role="status" style={{ marginTop: 16 }}><strong>Tersimpan</strong><Link href={`/pengetahuan/${ok}`}>Lihat entri</Link></div> : null}
        <table className="table" style={{ marginTop: 16 }}><thead><tr><th>Judul</th><th>Status</th><th>Kategori budaya</th><th>Sumber</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.slug}><td><Link href={`/admin/pengetahuan/${r.slug}`}>{r.title}</Link>{r.is_demo ? ' (demo)' : ''}</td><td>{r.published ? 'Terbit' : 'Draf'}</td><td>{r.culture_category ?? '—'}</td><td>{r.source_url ? 'Bertautan' : 'Tanpa tautan'}</td></tr>)}</tbody></table>
        <section className="card" style={{ marginTop: 32, maxWidth: 860 }}><h2 className="t-heading-2" style={{ marginBottom: 12 }}>Entri baru</h2><ItemForm /></section>
      </main>
      <Footer />
    </>
  );
}
