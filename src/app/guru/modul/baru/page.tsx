import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { chapterOptions } from '@/lib/lms/queries';
import { KARYA } from '@/lib/modul/karya';
import { createPlan } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Susun modul ajar', robots: { index: false } };

export default async function BaruModul() {
  const books = await chapterOptions();
  const y = new Date().getFullYear(), m = new Date().getMonth();
  const ta = m >= 6 ? `${y}/${y + 1}` : `${y - 1}/${y}`;
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48, maxWidth: 820 }}>
        <p className="t-body-sm"><Link href="/guru/modul">Modul ajar</Link> / Susun baru</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 24px' }}>Susun modul ajar dari bab buku</h1>
        {books.length === 0 ? <div className="notice"><strong>Belum ada buku siap</strong>Unggah buku di Kelola buku terlebih dahulu.</div> : (
          <ActionForm action={createPlan} submit="Susun kerangka modul" pendingLabel="Menyusun…">
            <div className="field"><label htmlFor="chapter_id">Bab yang dibahas</label>
              <select id="chapter_id" name="chapter_id" required defaultValue="">
                <option value="" disabled>Pilih bab…</option>
                {books.map((b) => <optgroup key={b.book_id} label={b.book_title}>{b.chapters.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</optgroup>)}
              </select>
              <span className="hint">Subbab (A., B., C., …) dan halaman dibaca otomatis dari buku untuk membagi materi ke pertemuan.</span></div>
            <div className="row">
              <div className="field"><label htmlFor="pertemuan">Jumlah pertemuan</label><select id="pertemuan" name="pertemuan" defaultValue="4"><option value="4">4 pertemuan</option><option value="5">5 pertemuan</option></select></div>
              <div className="field"><label htmlFor="jp">JP per pertemuan</label><select id="jp" name="jp" defaultValue="1">{[1, 2, 3].map((n) => <option key={n} value={n}>{n} JP</option>)}</select></div>
              <div className="field"><label htmlFor="menit">Menit per JP</label><select id="menit" name="menit" defaultValue="40">{[35, 40, 45].map((n) => <option key={n} value={n}>{n} menit</option>)}</select></div>
            </div>
            <div className="field"><label htmlFor="karya">Karya akhir bab</label><select id="karya" name="karya" defaultValue="gambar">{KARYA.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></div>
            <div className="row">
              <div className="field"><label htmlFor="fase">Fase (kosongkan = dari buku)</label><input id="fase" name="fase" maxLength={2} placeholder="D" /></div>
              <div className="field"><label htmlFor="kelas">Kelas</label><input id="kelas" name="kelas" maxLength={10} placeholder="VII" /></div>
              <div className="field"><label htmlFor="semester">Semester</label><input id="semester" name="semester" maxLength={10} placeholder="1" /></div>
              <div className="field"><label htmlFor="tahun_ajaran">Tahun ajaran</label><input id="tahun_ajaran" name="tahun_ajaran" defaultValue={ta} maxLength={20} /></div>
            </div>
            <p className="hint">Tanpa AI: isinya kerangka dan templat baku yang wajib Anda tinjau dan lengkapi (terutama CP, kesiapan murid, dan perangkat tiap pertemuan).</p>
          </ActionForm>
        )}
      </main>
      <Footer />
    </>
  );
}
