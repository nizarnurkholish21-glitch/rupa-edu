import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { ClassShell } from '@/components/lms/ClassShell';
import { loadClass } from '@/lib/lms/load';
import { classModules } from '@/lib/lms/queries';
import { createQuiz } from '../../../actions';

export const metadata: Metadata = { title: 'Buat kuis', robots: { index: false } };

export default async function KuisBaruPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { cls, role, isTeacher } = await loadClass(id);
  if (!isTeacher) redirect(`/kelas/${id}?tab=kuis`);
  const mods = await classModules(id);
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48 }}>
        <ClassShell cls={cls} role={role} tab="kuis">
          <h2 className="t-heading-2" style={{ marginBottom: 16 }}>Buat kuis</h2>
          <div style={{ maxWidth: 820 }}>
            <ActionForm action={createQuiz} submit="Lanjut ke penulisan soal" resetOnOk={false}>
              <input type="hidden" name="class_id" value={id} />
              <div className="field"><label htmlFor="title">Judul kuis</label><input id="title" name="title" required maxLength={160} /></div>
              <div className="field"><label htmlFor="instructions">Petunjuk</label><textarea id="instructions" name="instructions" maxLength={4000} /></div>
              <div className="row">
                <div className="field"><label htmlFor="module_id">Modul pekan</label>
                  <select id="module_id" name="module_id" defaultValue=""><option value="">Tanpa modul</option>{mods.map((m) => <option key={m.id} value={m.id}>Pekan {m.week_no}: {m.title}</option>)}</select></div>
                <div className="field"><label htmlFor="due_at">Tenggat (WIB)</label><input id="due_at" name="due_at" type="datetime-local" /></div>
                <div className="field" style={{ flex: '0 0 160px' }}><label htmlFor="max_attempts">Kesempatan</label>
                  <select id="max_attempts" name="max_attempts" defaultValue="1">{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} kali</option>)}</select></div>
              </div>
              <label style={{ display: 'flex', gap: 8 }}><input type="checkbox" name="show_answers" defaultChecked /> Tampilkan kunci dan pembahasan setelah siswa selesai mengerjakan</label>
            </ActionForm>
          </div>
          <p style={{ marginTop: 32 }}><Link href={`/kelas/${id}?tab=kuis`}>← Kembali ke daftar kuis</Link></p>
        </ClassShell>
      </main>
      <Footer />
    </>
  );
}
