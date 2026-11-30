import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { ClassShell } from '@/components/lms/ClassShell';
import { RubricFields } from '@/components/lms/RubricFields';
import { loadClass } from '@/lib/lms/load';
import { classModules } from '@/lib/lms/queries';
import { createAssignment } from '../../../actions';

export const metadata: Metadata = { title: 'Buat tugas', robots: { index: false } };

export default async function TugasBaruPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { cls, role, isTeacher } = await loadClass(id);
  if (!isTeacher) redirect(`/kelas/${id}?tab=tugas`);
  const mods = await classModules(id);
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48 }}>
        <ClassShell cls={cls} role={role} tab="tugas">
          <h2 className="t-heading-2" style={{ marginBottom: 16 }}>Buat tugas</h2>
          <div style={{ maxWidth: 820 }}>
            <ActionForm action={createAssignment} submit="Simpan sebagai draf" resetOnOk={false}>
              <input type="hidden" name="class_id" value={id} />
              <div className="field"><label htmlFor="title">Judul tugas</label><input id="title" name="title" required maxLength={160} placeholder="Sketsa daun dengan teknik arsir" /></div>
              <div className="field"><label htmlFor="instructions">Petunjuk</label><textarea id="instructions" name="instructions" maxLength={8000} style={{ minHeight: 160 }} /></div>
              <div className="row">
                <div className="field"><label htmlFor="module_id">Modul pekan</label>
                  <select id="module_id" name="module_id" defaultValue=""><option value="">Tanpa modul</option>{mods.map((m) => <option key={m.id} value={m.id}>Pekan {m.week_no}: {m.title}</option>)}</select></div>
                <div className="field"><label htmlFor="due_at">Tenggat (WIB)</label><input id="due_at" name="due_at" type="datetime-local" /></div>
                <div className="field" style={{ flex: '0 0 120px' }}><label htmlFor="max_points">Skor maks</label><input id="max_points" name="max_points" inputMode="decimal" defaultValue="100" /></div>
                <div className="field" style={{ flex: '0 0 140px' }}><label htmlFor="max_images">Foto maks</label>
                  <select id="max_images" name="max_images" defaultValue="3">{[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n === 0 ? 'Tanpa foto' : `${n} foto`}</option>)}</select></div>
              </div>
              <RubricFields />
            </ActionForm>
            <p className="t-body-sm muted" style={{ marginTop: 12 }}>Tugas tersimpan sebagai draf. Terbitkan dari halaman tugas agar siswa bisa melihat dan mengumpulkan.</p>
          </div>
          <p style={{ marginTop: 32 }}><Link href={`/kelas/${id}?tab=tugas`}>← Kembali ke daftar tugas</Link></p>
        </ClassShell>
      </main>
      <Footer />
    </>
  );
}
