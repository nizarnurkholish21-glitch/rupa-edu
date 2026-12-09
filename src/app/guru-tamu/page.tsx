import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { NotConfigured } from '@/components/NotConfigured';
import { ActionForm } from '@/components/lms/ActionForm';
import { supabaseConfig } from '@/lib/config';
import { ajukanGuruTamu } from './actions';

export const metadata: Metadata = { title: 'Akun guru tamu', description: 'Guru Seni Rupa dari sekolah mana pun dapat mengajukan akun untuk memakai Bank Soal dan Pembuat LKPD RUPA EDU.', alternates: { canonical: '/guru-tamu' } };

export default function GuruTamuPage() {
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48, paddingBottom: 48, maxWidth: 680 }}>
        <h1 className="t-heading-1">Akun guru tamu</h1>
        <p className="muted" style={{ marginTop: 8 }}>Untuk guru Seni Rupa dari sekolah mana pun. Akun guru tamu dapat memakai <strong>Bank Soal</strong> (soal HOTS per bab dari buku Kemendikbud, lengkap dengan kisi-kisi, kunci, dan pembahasan) dan <strong>Pembuat LKPD</strong>, gratis.</p>
        <ol className="t-body-sm" style={{ paddingLeft: 20, margin: '16px 0 24px' }}>
          <li>Isi formulir di bawah.</li>
          <li>Pengelola RUPA EDU meninjau permintaan Anda.</li>
          <li>Bila disetujui, Anda menerima <strong>kode guru tamu</strong> lewat kontak yang Anda tulis.</li>
          <li>Buat akun di halaman <Link href="/daftar">Daftar</Link> dan masukkan kode itu (sekali pakai).</li>
        </ol>
        <div className="notice" style={{ marginBottom: 24 }}><strong>Batasan akun guru tamu</strong>Guru tamu tidak membuat kelas, tidak mengunggah foto karya siswa, dan tidak berpameran di Galeri.</div>
        {supabaseConfig() ? (
          <ActionForm action={ajukanGuruTamu} submit="Kirim permintaan" pendingLabel="Mengirim…">
            <div className="field"><label htmlFor="nama">Nama lengkap dan gelar</label><input id="nama" name="nama" required maxLength={100} autoComplete="name" /></div>
            <div className="field"><label htmlFor="kontak">Surel atau nomor WhatsApp</label><input id="kontak" name="kontak" required maxLength={120} /><span className="hint">Hanya untuk mengirim kode. Tidak ditampilkan di mana pun.</span></div>
            <div className="field"><label htmlFor="sekolah">Nama sekolah</label><input id="sekolah" name="sekolah" required maxLength={160} /></div>
            <div className="row" style={{ gap: 12 }}>
              <div className="field"><label htmlFor="jenjang">Jenjang</label><select id="jenjang" name="jenjang" defaultValue="SD">{['SD', 'SMP', 'SMA', 'SMK', 'Lainnya'].map((j) => <option key={j}>{j}</option>)}</select></div>
              <div className="field" style={{ flex: 1 }}><label htmlFor="kota">Kota/kabupaten</label><input id="kota" name="kota" required maxLength={80} /></div>
            </div>
            <div className="field"><label htmlFor="alasan">Untuk apa Anda memakai RUPA EDU? (opsional)</label><textarea id="alasan" name="alasan" rows={3} maxLength={600} /></div>
            <div style={{ position: 'absolute', left: '-9999px' }} aria-hidden="true"><label htmlFor="situs">Jangan diisi</label><input id="situs" name="situs" tabIndex={-1} autoComplete="off" /></div>
            <label className="t-body-sm" style={{ display: 'flex', gap: 8 }}><input type="checkbox" name="setuju" required /> Saya setuju nama, sekolah, dan kontak ini disimpan untuk meninjau permintaan dan mengirim kode (lihat <Link href="/privasi">kebijakan privasi</Link>).</label>
          </ActionForm>
        ) : <NotConfigured what="Permintaan akun guru tamu" />}
      </main>
      <Footer />
    </>
  );
}
