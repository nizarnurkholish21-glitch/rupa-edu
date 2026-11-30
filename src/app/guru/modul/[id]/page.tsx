import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { PlanEditor } from '@/components/modul/PlanEditor';
import { getCurrentUser } from '@/lib/auth';
import { Plan } from '@/lib/modul/types';
import { myClasses } from '@/lib/lms/queries';
import { createServerSupabase } from '@/lib/supabase/server';
import { deletePlan, sendPlan } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Sunting modul ajar', robots: { index: false } };

export default async function ModulDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { id } = await params;
  const { ok } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect('/masuk');
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await createServerSupabase();
  const { data: row } = await db.from('lesson_plans').select('id,title,data,owner_id,sent_class_id,sent_module_id').eq('id', id).maybeSingle();
  if (!row) notFound();
  const plan = Plan.safeParse(row.data);
  if (!plan.success) return <><Header /><main id="konten" className="container" style={{ paddingTop: 48 }}><div className="notice notice-danger"><strong>Data modul rusak</strong>Modul tidak bisa dibuka.</div></main><Footer /></>;
  const mine = row.owner_id === user.id;
  const { data: taught } = await db.from('class_teachers').select('class_id').eq('user_id', user.id);
  const tids = new Set((taught ?? []).map((t) => t.class_id as string));
  const classes = (await myClasses()).filter((c) => tids.has(c.id));
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48, maxWidth: 1000 }}>
        <p className="t-body-sm"><Link href="/guru/modul">Modul ajar</Link> / {row.title}</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 16px' }}>{row.title}</h1>
        {ok === 'baru' ? <div className="notice" role="status" style={{ marginBottom: 16 }}><strong>Kerangka modul tersusun</strong>Tinjau setiap bagian. Bagian bertanda perlu diisi (CP, kesiapan murid, perangkat tiap pertemuan), lalu simpan.</div> : null}
        {mine ? <PlanEditor id={row.id} initialTitle={row.title} initial={plan.data} /> : <div className="notice"><strong>Baca saja</strong>Modul ini milik guru lain. Anda bisa mengunduh Word-nya. <a href={`/guru/modul/${row.id}/docx`}>Unduh</a></div>}
        {mine ? (
          <section className="card" style={{ marginTop: 40 }} aria-labelledby="judul-kirim">
            <h2 id="judul-kirim" className="t-heading-2">Kirim ke kelas</h2>
            <p className="t-body-sm muted" style={{ marginTop: 4 }}>Membuat satu modul pekanan, satu materi per pertemuan (tujuan, kegiatan murid, LKPD, tautan bab buku), dan satu tugas karya dengan rubrik. Semuanya draf: periksa lalu terbitkan di kelas. Simpan perubahan terlebih dahulu.</p>
            {row.sent_module_id && row.sent_class_id ? <p className="t-body-sm" style={{ marginTop: 8 }}>Sudah pernah dikirim: <Link href={`/kelas/${row.sent_class_id}/modul/${row.sent_module_id}`}>lihat modul di kelas</Link>. Mengirim lagi akan membuat salinan baru.</p> : null}
            {classes.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Anda belum mengampu kelas. <Link href="/kelas">Buat kelas</Link>.</p> : (
              <ActionForm action={sendPlan} submit="Kirim sebagai draf ke kelas" pendingLabel="Mengirim…">
                <input type="hidden" name="id" value={row.id} />
                <div className="row">
                  <div className="field"><label htmlFor="class_id">Kelas</label><select id="class_id" name="class_id">{classes.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.subject}</option>)}</select></div>
                  <div className="field" style={{ flex: '0 0 120px' }}><label htmlFor="week_no">Pekan ke-</label><input id="week_no" name="week_no" inputMode="numeric" defaultValue="1" /></div>
                  <div className="field"><label htmlFor="starts_on">Tanggal mulai</label><input id="starts_on" name="starts_on" type="date" /></div>
                  <div className="field"><label htmlFor="due_at">Tenggat karya (WIB)</label><input id="due_at" name="due_at" type="datetime-local" /></div>
                </div>
              </ActionForm>
            )}
          </section>
        ) : null}
        {mine ? (
          <details className="panel" style={{ marginTop: 24 }}><summary>Hapus modul</summary>
            <form action={deletePlan} className="stack" style={{ marginTop: 8 }}><input type="hidden" name="id" value={row.id} />
              <div className="field"><label htmlFor="konfirmasi">Ketik HAPUS</label><input id="konfirmasi" name="konfirmasi" autoComplete="off" /></div>
              <div><button className="btn btn-danger" type="submit">Hapus</button></div></form></details>
        ) : null}
      </main>
      <Footer />
    </>
  );
}
