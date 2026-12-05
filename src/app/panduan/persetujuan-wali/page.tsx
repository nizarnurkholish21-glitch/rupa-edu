import type { Metadata } from 'next';
import Link from 'next/link';
import { HalamanPanduan } from '@/components/legal/Halaman';
import { KontakData } from '@/components/legal/Kontak';
import { CetakButton } from '@/components/legal/CetakButton';

export const metadata: Metadata = { title: 'Formulir persetujuan wali', description: 'Formulir persetujuan orang tua/wali untuk keikutsertaan siswa dalam pembelajaran Seni Rupa dengan RUPA EDU.', alternates: { canonical: '/panduan/persetujuan-wali' } };
export const dynamic = 'force-dynamic';

const garis = '........................................................................';

export default function Persetujuan() {
  return (
    <HalamanPanduan judul="Formulir persetujuan wali">
      <div className="notice no-print"><strong>Draf, wajib ditinjau sekolah</strong>Cetak satu lembar per siswa. Sekolah menyimpan lembar yang sudah ditandatangani. Isi bertanda [ ] dilengkapi sekolah sebelum dicetak. <CetakButton /></div>
      <h1 className="t-heading-2" style={{ textAlign: 'center' }}>FORMULIR PERSETUJUAN ORANG TUA/WALI<br />Keikutsertaan dalam Pembelajaran Seni Rupa dengan RUPA EDU</h1>
      <p>Yang bertanda tangan di bawah ini:</p>
      <table className="table"><tbody>
        <tr><td style={{ width: '35%' }}>Nama orang tua/wali</td><td>{garis}</td></tr>
        <tr><td>Hubungan dengan siswa</td><td>Ayah / Ibu / Wali lain: {garis.slice(0, 30)}</td></tr>
        <tr><td>Nama siswa</td><td>{garis}</td></tr>
        <tr><td>Kelas / sekolah</td><td>{garis.slice(0, 30)} / [nama sekolah]</td></tr>
      </tbody></table>
      <p>Saya telah membaca penjelasan berikut dan kebijakan privasi di <strong>rupa-edu.vercel.app/privasi</strong>:</p>
      <ol style={{ paddingLeft: 20 }}>
        <li>RUPA EDU adalah platform belajar Seni Rupa yang dipakai guru Seni Rupa [nama sekolah] pada tahun ajaran [....../......] atas persetujuan sekolah. RUPA EDU dikelola oleh guru tersebut, bukan oleh penyedia layanan komersial.</li>
        <li>Data anak yang disimpan: surel, nama tampilan, kelas, kehadiran, tugas dan foto karya, nilai dan komentar guru, hasil kuis, serta portofolio karya. Tidak diminta NIK, alamat rumah, nomor telepon, data kesehatan, atau data biometrik.</li>
        <li>Data dipakai hanya untuk pembelajaran; tidak dijual, tidak untuk iklan, dan tidak untuk melatih kecerdasan buatan.</li>
        <li>Data disimpan di server penyedia layanan di Singapura (di luar Indonesia) dengan paket gratis tanpa cadangan otomatis; guru/admin menyimpan cadangan manual berkala di penyimpanan sekolah.</li>
        <li>Hanya anak, guru kelas, admin sekolah, dan saya sebagai wali yang dapat melihat data anak. Karya baru tampil di Galeri publik bila dipilih guru <strong>dan</strong> saya setujui terpisah di aplikasi.</li>
        <li>Saya dapat meminta salinan, perbaikan, atau penghapusan data, dan menarik persetujuan kapan saja melalui guru/sekolah atau penanggung jawab data: <KontakData />. [Sekolah menegaskan: penarikan persetujuan tidak memengaruhi nilai anak.]</li>
      </ol>
      <p>Dengan ini saya (beri tanda centang):</p>
      <p>☐ <strong>Menyetujui</strong> anak saya memakai RUPA EDU dan datanya diproses seperti dijelaskan di atas (sesuai Pasal 25 UU No. 27 Tahun 2022).</p>
      <p>☐ <strong>Tidak menyetujui.</strong> [Sekolah menyediakan kegiatan pengganti yang setara tanpa akun RUPA EDU.]</p>
      <table className="table" style={{ marginTop: 24 }}><tbody>
        <tr><td style={{ width: '50%', height: 110, verticalAlign: 'bottom' }}>[kota], ...................... 20....<br /><br /><br />(..............................................)<br />Orang tua/wali</td>
          <td style={{ verticalAlign: 'bottom' }}>Diterima sekolah tanggal ...................<br /><br /><br />(..............................................)<br />Guru/petugas sekolah</td></tr>
      </tbody></table>
      <p className="t-body-sm no-print"><Link href="/privasi">Baca kebijakan privasi lengkap</Link></p>
    </HalamanPanduan>
  );
}
