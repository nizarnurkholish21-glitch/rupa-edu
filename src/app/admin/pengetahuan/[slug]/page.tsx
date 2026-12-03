import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ItemForm, type ItemFormValue } from '@/components/ItemForm';
import { getCurrentUser, isStaff } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Ubah entri', robots: { index: false } };

export default async function EditItem({ params }: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser();
  if (!user || !isStaff(user)) redirect('/ruang');
  const { slug } = await params;
  const db = await createServerSupabase();
  const dasar = 'slug,title,summary,body,kind,topics,min_grade,source_name,source_url,license,region,culture_category,extra_sources,image_credit,published';
  const q = (cols: string) => db.from('public_items').select(cols).eq('slug', slug).maybeSingle();
  let r = await q(`${dasar},image_url,image_page,image_author,image_license,image_alt`);
  if (r.error) r = await q(dasar); // migrasi 18 belum dijalankan
  const data = r.data as unknown as ItemFormValue | null;
  if (!data) notFound();
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48, maxWidth: 900 }}>
        <p className="t-body-sm"><Link href="/admin/pengetahuan">Kelola pengetahuan</Link> / {data.title}</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 24px' }}>Ubah entri</h1>
        <ItemForm v={data as ItemFormValue} />
      </main>
      <Footer />
    </>
  );
}
