import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { getCurrentUser } from '@/lib/auth';
import { formatDateTime, isPast } from '@/lib/lms/format';
import { createServerSupabase } from '@/lib/supabase/server';
import { markAllRead } from '@/app/kelas/actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Notifikasi', robots: { index: false } };

export default async function NotifikasiPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/masuk');
  const db = await createServerSupabase();
  const [{ data: items }, { data: rem }] = await Promise.all([
    db.from('notifications').select('id,kind,title,body,created_at,read_at').order('created_at', { ascending: false }).limit(100),
    db.rpc('my_reminders'),
  ]);
  const list = (items ?? []) as { id: number; kind: string; title: string; body: string; created_at: string; read_at: string | null }[];
  const reminders = (rem ?? []) as { kind: string; id: string; class_id: string; class_name: string; title: string; due_at: string }[];
  const unread = list.filter((n) => !n.read_at).length;
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48, paddingBottom: 48, maxWidth: 820 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
          <h1 className="t-heading-1">Notifikasi</h1>
          {unread ? <form action={markAllRead}><button className="btn btn-secondary" type="submit">Tandai semua dibaca ({unread})</button></form> : null}
        </div>
        {reminders.length ? (
          <section className="card" style={{ marginTop: 24 }} aria-labelledby="judul-ingat">
            <h2 id="judul-ingat" className="t-title">Pengingat tenggat</h2>
            <ul className="list-plain" style={{ marginTop: 8 }}>{reminders.map((r) => (
              <li key={r.id}><Link href={`/kelas/${r.class_id}/${r.kind === 'kuis' ? 'kuis' : 'tugas'}/${r.id}`}>{r.kind === 'kuis' ? 'Kuis' : 'Tugas'}: {r.title}</Link>
                <span className="muted"> · {r.class_name} · {isPast(r.due_at) ? 'tenggat lewat' : 'tenggat'} {formatDateTime(r.due_at)}</span></li>
            ))}</ul>
          </section>
        ) : null}
        {list.length === 0 ? <p className="muted" style={{ marginTop: 24 }}>Belum ada notifikasi.</p> : (
          <ul className="list-plain stack" style={{ marginTop: 24, gap: 8 }}>{list.map((n) => (
            <li key={n.id} className="card" style={{ padding: 12, borderColor: n.read_at ? undefined : 'var(--indigo)' }}>
              <Link href={`/notifikasi/buka/${n.id}`}><strong>{n.title}</strong></Link>{n.read_at ? null : <span className="badge badge-ok" style={{ marginLeft: 8 }}>Baru</span>}
              {n.body ? <p className="t-body-sm" style={{ marginTop: 4 }}>{n.body}</p> : null}
              <p className="t-body-sm muted">{formatDateTime(n.created_at)}</p>
            </li>
          ))}</ul>
        )}
        <p className="t-body-sm muted" style={{ marginTop: 24 }}>Notifikasi hanya tampil di aplikasi. Email dan WhatsApp belum dikonfigurasi.</p>
      </main>
      <Footer />
    </>
  );
}
