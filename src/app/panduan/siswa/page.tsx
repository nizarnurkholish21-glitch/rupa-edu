import type { Metadata } from 'next';
import Link from 'next/link';
import { HalamanPanduan, Langkah } from '@/components/legal/Halaman';

export const metadata: Metadata = { title: 'Panduan siswa', description: 'Cara bergabung ke kelas, absen, mengumpulkan karya, dan bermain di Arena RUPA EDU.', alternates: { canonical: '/panduan/siswa' } };

export default function PanduanSiswa() {
  return (
    <HalamanPanduan judul="Untuk siswa">
      <h1 className="t-heading-1">Panduan singkat untuk kamu</h1>
      <div className="notice"><strong>Sebelum mendaftar</strong>Pastikan orang tua/walimu sudah menandatangani formulir persetujuan dan kamu sudah menyerahkannya kepada guru.</div>
      <Langkah items={[
        ['Daftar dengan kode kelas', <>Buka <Link href="/daftar">/daftar</Link>. Isi surel dan namamu (boleh nama panggilan), lalu masukkan <strong>kode kelas</strong> dari gurumu.</>],
        ['Absen', 'Saat guru membuka absensi, buka kelasmu → Absensi, lalu ketik kode yang tampil di layar kelas. Kodenya berganti beberapa detik sekali, jadi absen saat kamu ada di kelas.'],
        ['Kerjakan tugas', 'Buka tab Tugas. Unggah foto karyamu (dan foto proses bila diminta) serta cerita singkat tentang karyamu. Foto hanya karya, jangan wajah atau data pribadi.'],
        ['Kuis dan Arena', 'Kerjakan kuis di tab Kuis. Di tab Arena ada permainan dari gurumu. Skor Arena hanya tersimpan di HP/laptopmu, tidak ada papan peringkat.'],
        ['Lihat nilai', 'Nilai dan komentar guru muncul di tab Nilai setelah dinilai.'],
        ['Simpan karya', <>Karyamu bisa dikumpulkan di <Link href="/karya">Jejak Karya</Link>. Karya hanya tampil di Galeri umum setelah dipilih guru <strong>dan</strong> disetujui orang tua/walimu.</>],
      ]} />
      <h2 className="t-heading-2">Aman di internet</h2>
      <ul style={{ paddingLeft: 20 }}>
        <li>Jangan bagikan kata sandimu ke siapa pun, termasuk teman.</li>
        <li>Jangan tulis alamat rumah, nomor HP, atau data pribadi di karya dan komentar.</li>
        <li>Kalau melihat sesuatu yang tidak pantas, beri tahu gurumu.</li>
      </ul>
      <p>Mau berlatih lagi? Coba <Link href="/art-lab">Art Lab</Link>.</p>
    </HalamanPanduan>
  );
}
