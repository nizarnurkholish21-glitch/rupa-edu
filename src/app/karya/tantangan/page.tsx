import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { getCurrentUser } from '@/lib/auth';
import { formatDate } from '@/lib/lms/format';
import { createServerSupabase } from '@/lib/supabase/server';
import { createChallenge } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Tantangan kreatif', robots: { index: false } };

export default async function TantanganPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/masuk');
  const db = await createServerSupabase();
  const { data } = await db.from('challenges').select('id,title,brief,starts_on,ends_on,published,school_id').order('ends_on', { ascending: false });
  const list = (data ?? []) as { id: string; title: string; brief: string; starts_on: string; ends_on: string; published: boolean; school_id: string | null }[];
  const staff = user.memberships.filter((m) => (m.role === 'teacher' || m.role === 'school_admin') && m.school_id);
  const superAdmin = user.memberships.some((m) => m.role === 'super_admin');
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <p className="t-body-sm"><Link href="/karya">Jejak Karya</Link> / Tantangan</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 8px' }}>Tantangan kreatif</h1>
        <p className="muted" style={{ maxWidth: '68ch' }}>Tema berkarya berbatas waktu. Ikutkan karya dari Jejak Karya (minimal terlihat untuk sekolah). Tanpa peringkat; yang dirayakan adalah proses dan ragam gagasan.</p>
        {list.length === 0 ? <p className="muted" style={{ marginTop: 24 }}>Belum ada tantangan.</p> : (
          <ul className="grid-3" style={{ listStyle: 'none', padding: 0, marginTop: 24 }}>{list.map((c) => (
            <li key={c.id} className="card stack" style={{ gap: 4 }}>
              <p className="t-title"><Link href={`/karya/tantangan/${c.id}`}>{c.title}</Link></p>
              <p className="t-body-sm muted">{c.school_id ? 'Sekolah' : 'Seluruh RUPA EDU'} · {formatDate(c.starts_on)}–{formatDate(c.ends_on)} · {!c.published ? 'draf' : c.ends_on < today ? 'selesai' : 'dibuka'}</p>
              <p className="t-body-sm">{c.brief.slice(0, 140)}</p>
            </li>))}</ul>
        )}
        {staff.length || superAdmin ? (
          <section className="card" style={{ marginTop: 40, maxWidth: 640 }} aria-labelledby="judul-baru">
            <h2 id="judul-baru" className="t-heading-2" style={{ marginBottom: 12 }}>Tantangan baru</h2>
            <ActionForm action={createChallenge} submit="Buat tantangan">
              <div className="field"><label htmlFor="school_id">Untuk</label><select id="school_id" name="school_id">
                {staff.map((m) => <option key={m.school_id} value={m.school_id!}>{m.school_name}</option>)}
                {superAdmin ? <option value="platform">Seluruh RUPA EDU (publik)</option> : null}</select></div>
              <div className="field"><label htmlFor="title">Judul</label><input id="title" name="title" required maxLength={120} placeholder="Tantangan Sketsa Pasar Tradisional" /></div>
              <div className="field"><label htmlFor="brief">Penjelasan, aturan, dan contoh gagasan</label><textarea id="brief" name="brief" maxLength={4000} /></div>
              <div className="row"><div className="field"><label htmlFor="starts_on">Mulai</label><input id="starts_on" name="starts_on" type="date" defaultValue={today} /></div>
                <div className="field"><label htmlFor="ends_on">Selesai</label><input id="ends_on" name="ends_on" type="date" required /></div></div>
              <label><input type="checkbox" name="published" value="1" defaultChecked /> Langsung terbitkan (siswa diberi tahu)</label>
            </ActionForm>
          </section>
        ) : null}
      </main>
      <Footer />
    </>
  );
}
