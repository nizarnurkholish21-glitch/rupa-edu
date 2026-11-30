import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ClassShell, Paragraphs } from '@/components/lms/ClassShell';
import { loadClass } from '@/lib/lms/load';
import { chapterInfo, classModules } from '@/lib/lms/queries';
import { createServerSupabase } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Materi', robots: { index: false } };

export default async function MateriPage({ params }: { params: Promise<{ id: string; lid: string }> }) {
  const { id, lid } = await params;
  const { cls, role } = await loadClass(id);
  const db = await createServerSupabase();
  const { data: l } = await db.from('lessons').select('id,module_id,title,body,chapter_id,page_from').eq('id', lid).eq('class_id', id).maybeSingle();
  if (!l) notFound();
  const mod = (await classModules(id)).find((m) => m.id === l.module_id);
  const ch = l.chapter_id ? (await chapterInfo([l.chapter_id as string])).get(l.chapter_id as string) : undefined;
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48 }}>
        <ClassShell cls={cls} role={role}>
          <p className="t-body-sm">{mod ? <Link href={`/kelas/${id}/modul/${mod.id}`}>Pekan {mod.week_no}: {mod.title}</Link> : null}</p>
          <h2 className="t-heading-2" style={{ marginTop: 8 }}>{l.title as string}</h2>
          {ch ? (
            <div className="card" style={{ marginTop: 16, maxWidth: '68ch' }}>
              <p className="t-body-sm muted">Bacaan dari buku</p>
              <p className="t-title" style={{ marginTop: 4 }}>{ch.book_title}</p>
              <p style={{ marginTop: 4 }}>{ch.kind === 'unit' ? 'Unit' : 'Bab'} {ch.ordinal}: {ch.title}</p>
              <p style={{ marginTop: 8 }}><Link className="btn btn-primary" href={`/perpustakaan/${ch.book_slug}/${(l.page_from as number ?? ch.start_index) + 1}`}>Buka di Perpustakaan</Link></p>
            </div>
          ) : null}
          <div style={{ marginTop: 24 }}>{(l.body as string) ? <Paragraphs text={l.body as string} /> : null}</div>
        </ClassShell>
      </main>
      <Footer />
    </>
  );
}
