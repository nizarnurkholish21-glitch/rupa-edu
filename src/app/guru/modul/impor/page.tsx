import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { getCurrentUser } from '@/lib/auth';
import { KARYA, KATEGORI_KARYA } from '@/lib/modul/karya';
import { imporModul } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Impor modul ajar sekolah', robots: { index: false } };

export default async function ImporModul() {
  const user = await getCurrentUser();
  if (!user) redirect('/masuk');
  if (!user.memberships.some((m) => ['teacher', 'school_admin', 'super_admin'].includes(m.role))) redirect('/guru/modul');
  const y = new Date().getFullYear(), mo = new Date().getMonth();
  const ta = mo >= 6 ? `${y}/${y + 1}` : `${y - 1}/${y}`;
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48, maxWidth: 820 }}>
        <p className="t-body-sm"><Link href="/guru/modul">Modul ajar</Link> / Impor modul sekolah</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 16px' }}>Impor modul ajar dari dokumen sekolah</h1>
        <p>Unggah berkas <strong>Modul Ajar (.docx)</strong> yang memakai susunan umum: A. Identitas, B. Identifikasi, Desain Pembelajaran (C. Tujuan, D. Topik, E. Kerangka, F. Langkah per pertemuan, G. Asesmen). RUPA membaca isinya menjadi modul ajar yang bisa disunting, diunduh Word, dan masuk paket supervisi beserta LKPD.</p>
        <div className="notice" style={{ margin: '16px 0' }}><strong>Privat untuk akun Anda</strong>Isi modul disimpan sebagai modul ajar milik Anda, tidak tampil untuk umum. Bagian yang tidak ditemukan di berkas diisi templat RUPA dan disebutkan setelah impor.</div>
        <ActionForm action={imporModul} submit="Impor modul" pendingLabel="Membaca berkas…">
          <div className="field"><label htmlFor="berkas">Berkas modul (.docx, boleh beberapa sekaligus, maks. 12 berkas, 2 MB per berkas)</label>
            <input id="berkas" name="berkas" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" multiple required /></div>
          <div className="row">
            <div className="field"><label htmlFor="karya">Karya akhir (bisa diubah per modul)</label>
              <select id="karya" name="karya" defaultValue="otomatis"><option value="otomatis">Otomatis: usulan sesuai judul tiap unit</option>{KATEGORI_KARYA.map((k) => <optgroup key={k} label={k}>{KARYA.filter((x) => x.kategori === k).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>)}</select></div>
            <div className="field"><label htmlFor="tahun_ajaran">Tahun ajaran</label><input id="tahun_ajaran" name="tahun_ajaran" defaultValue={ta} maxLength={20} /></div>
          </div>
        </ActionForm>
        <p className="hint" style={{ marginTop: 16 }}>Kelas, fase, semester, dan alokasi waktu dibaca dari bagian Identitas di berkas. Periksa kembali setiap modul setelah diimpor, terutama semester dan jumlah pertemuan.</p>
      </main>
      <Footer />
    </>
  );
}
