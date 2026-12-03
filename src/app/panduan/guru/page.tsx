import type { Metadata } from 'next';
import Link from 'next/link';
import { HalamanPanduan, Langkah } from '@/components/legal/Halaman';

export const metadata: Metadata = { title: 'Panduan guru', description: 'Langkah singkat memakai RUPA EDU untuk kelas Seni Rupa.', alternates: { canonical: '/panduan/guru' } };

export default function PanduanGuru() {
  return (
    <HalamanPanduan judul="Untuk guru">
      <h1 className="t-heading-1">Panduan singkat untuk guru</h1>
      <div className="notice"><strong>Sebelum siswa bergabung</strong>Pastikan sekolah sudah menyetujui <Link href="/privasi">kebijakan privasi</Link> dan setiap siswa sudah menyerahkan <Link href="/panduan/persetujuan-wali">formulir persetujuan wali</Link> yang ditandatangani.</div>
      <h2 className="t-heading-2">Menyiapkan kelas</h2>
      <Langkah items={[
        ['Daftar', <>Buka <Link href="/daftar">/daftar</Link>, isi surel dan nama, masukkan <strong>kode guru</strong> dari admin. Aktifkan verifikasi dua langkah di <Link href="/akun/keamanan">Keamanan akun</Link>.</>],
        ['Buat kelas', <>Di <Link href="/kelas">Kelas</Link>, buat kelas (mis. &ldquo;X-1 Seni Rupa&rdquo;). Buka tab <strong>Anggota</strong> untuk melihat <strong>kode kelas</strong>.</>],
        ['Bagikan kode kelas', 'Tulis kode kelas di papan atau slide hanya untuk siswa yang sudah menyerahkan formulir persetujuan. Tutup pendaftaran kelas setelah semua bergabung.'],
        ['Kode wali', 'Di tab Anggota, buat kode wali untuk setiap siswa dan serahkan langsung kepada orang tua/wali yang benar (kode sekali pakai, berlaku 14 hari).'],
      ]} />
      <h2 className="t-heading-2">Setiap pertemuan</h2>
      <Langkah items={[
        ['Absensi', 'Tab Absensi → buka sesi. Tampilkan kode/QR yang berganti; siswa memasukkannya dari HP. Tutup sesi di akhir jam pelajaran, lalu koreksi status bila perlu.'],
        ['Materi dan tugas', 'Buat modul pekan, materi, dan tugas berubrik (tab Tugas). Hanya yang diterbitkan terlihat siswa.'],
        ['Kuis dan Arena', 'Buat kuis di tab Kuis. Untuk permainan, buka tab Arena: tulis soal dalam format sederhana (contoh tersedia), lalu terbitkan.'],
        ['Menilai', 'Buka tugas → pilih siswa → isi skor tiap kriteria rubrik dan komentar. Nilai terlihat siswa dan walinya.'],
      ]} />
      <h2 className="t-heading-2">Karya dan pameran</h2>
      <Langkah items={[
        ['Kurasi', <>Karya siswa yang diajukan tampil di <Link href="/karya/kurasi">Kurasi</Link>. Setujui atau kembalikan dengan catatan.</>],
        ['Persetujuan wali', 'Karya baru tayang di Galeri publik setelah wali menyetujuinya di akun wali. Tanpa persetujuan, karya tetap privat.'],
      ]} />
      <h2 className="t-heading-2">Perangkat ajar</h2>
      <p>Susun modul ajar di <Link href="/guru/modul">Modul ajar</Link> dan administrasi (TP, Prota, Promes, jurnal, paket supervisi) di <Link href="/guru/administrasi">Administrasi Guru</Link>.</p>
      <h2 className="t-heading-2">Jaga privasi</h2>
      <ul style={{ paddingLeft: 20 }}>
        <li>Jangan menulis data kesehatan, keluarga, keuangan, atau catatan konseling siswa di komentar atau catatan. Pakai inisial bila perlu.</li>
        <li>Pastikan foto karya tidak menampilkan wajah, seragam bernama, atau dokumen pribadi siswa.</li>
        <li>Laporkan segera kepada admin bila ada akun atau data yang mencurigakan.</li>
      </ul>
    </HalamanPanduan>
  );
}
