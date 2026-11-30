import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { getCurrentUser } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { createExhibition } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Pameran', robots: { index: false } };

export default async function PameranPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/masuk');
  const db = await createServerSupabase();
  const { data } = await db.from('exhibitions').select('id,title,description,visibility,published,school_id').order('created_at', { ascending: false });
  const list = (data ?? []) as { id: string; title: string; description: string; visibility: string; published: boolean; school_id: string }[];
  const staffSchools = user.memberships.filter((m) => (m.role === 'teacher' || m.role === 'school_admin') && m.school_id);
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <p className="t-body-sm"><Link href="/karya">Jejak Karya</Link> / Pameran</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 8px' }}>Pameran</h1>
        <p className="muted" style={{ maxWidth: '68ch' }}>Pameran tematik, kelas, atau proyek yang dikurasi guru. Pameran sekolah dilihat warga sekolah; pameran publik hanya menampilkan karya yang sudah lolos kurasi dan disetujui wali.</p>
        {list.length === 0 ? <p className="muted" style={{ marginTop: 24 }}>Belum ada pameran.</p> : (
          <ul className="grid-3" style={{ listStyle: 'none', padding: 0, marginTop: 24 }}>
            {list.map((e) => <li key={e.id} className="card stack" style={{ gap: 4 }}>
              <p className="t-title"><Link href={`/karya/pameran/${e.id}`}>{e.title}</Link></p>
              <p className="t-body-sm muted">{e.visibility === 'publik' ? 'Publik' : 'Sekolah'} · {e.published ? 'dibuka' : 'draf'}</p>
              {e.description ? <p className="t-body-sm">{e.description.slice(0, 160)}</p> : null}
            </li>)}
          </ul>
        )}
        {staffSchools.length ? (
          <section className="card" style={{ marginTop: 40, maxWidth: 640 }} aria-labelledby="judul-baru">
            <h2 id="judul-baru" className="t-heading-2" style={{ marginBottom: 12 }}>Pameran baru</h2>
            <ActionForm action={createExhibition} submit="Buat pameran">
              {staffSchools.length > 1 ? <div className="field"><label htmlFor="school_id">Sekolah</label><select id="school_id" name="school_id">{staffSchools.map((m) => <option key={m.school_id} value={m.school_id!}>{m.school_name}</option>)}</select></div>
                : <input type="hidden" name="school_id" value={staffSchools[0]!.school_id!} />}
              <div className="field"><label htmlFor="title">Judul</label><input id="title" name="title" required maxLength={120} placeholder="Pameran Sketsa Flora Kelas 7" /></div>
              <div className="field"><label htmlFor="description">Pengantar kuratorial</label><textarea id="description" name="description" maxLength={2000} /></div>
              <div className="field"><label htmlFor="visibility">Untuk</label><select id="visibility" name="visibility"><option value="sekolah">Warga sekolah</option><option value="publik">Publik (Galeri)</option></select></div>
            </ActionForm>
          </section>
        ) : null}
      </main>
      <Footer />
    </>
  );
}
