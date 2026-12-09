import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { KontakData } from '@/components/legal/Kontak';

export const metadata: Metadata = { title: 'Kebijakan privasi', description: 'Data apa yang dikumpulkan RUPA EDU, untuk apa, di mana disimpan, berapa lama, dan hak Anda.', alternates: { canonical: '/privasi' } };
export const dynamic = 'force-dynamic';

export default function PrivasiPage() {
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48, paddingBottom: 48 }}>
        <article className="prose stack">
          <h1 className="t-heading-1">Kebijakan privasi</h1>
          <div className="notice">
            <strong>Menunggu persetujuan tertulis sekolah. Belum ditinjau ahli hukum.</strong>
            Disusun mengacu pada UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP). Data siswa sungguhan baru dimasukkan
            setelah kebijakan ini disetujui tertulis oleh sekolah; tinjauan konsultan hukum tetap disarankan. Versi 5 Desember 2026.
          </div>

          <h2 className="t-heading-2">1. Siapa yang bertanggung jawab</h2>
          <p>RUPA EDU adalah proyek pribadi, bukan layanan resmi sekolah atau yayasan. Penanggung jawab data: <KontakData />.
            Sekolah yang memakai RUPA EDU menentukan kelas dan siswa mana yang ikut, dan menjadi pihak pertama yang Anda hubungi untuk urusan kelas.</p>

          <h2 className="t-heading-2">2. Data yang disimpan</h2>
          <ul style={{ paddingLeft: 20 }}>
            <li><strong>Tanpa login:</strong> tidak ada akun. Penyedia hosting dapat mencatat alamat halaman (termasuk kata pencarian) dalam log teknis sementara untuk keamanan.</li>
            <li><strong>Semua akun:</strong> alamat surel, nama tampilan, peran (guru, siswa, wali, admin), dan sekolah/kelas.</li>
            <li><strong>Siswa:</strong> keanggotaan kelas, kehadiran, tugas yang dikumpulkan (teks dan foto karya), nilai dan komentar guru, hasil kuis, serta portofolio karya.</li>
            <li><strong>Wali:</strong> tautan ke anak dan catatan persetujuan (misalnya persetujuan menampilkan karya di Galeri publik).</li>
            <li><strong>Guru:</strong> data kelas, perangkat ajar, bank soal, dan nilai yang diimpor dari Canvas.</li>
            <li><strong>Pemohon akun guru tamu:</strong> nama, sekolah, jenjang, kota, alasan, dan kontak (surel atau WhatsApp). Kontak hanya dilihat pengelola untuk mengirim kode dan tidak ditampilkan di mana pun.</li>
            <li><strong>Catatan keamanan:</strong> jejak audit tindakan penting (perubahan nilai, absensi, publikasi karya).</li>
          </ul>
          <p>Kami <strong>tidak</strong> meminta atau menyimpan: NIK, alamat rumah, nomor telepon siswa, lokasi presisi, data kesehatan, data biometrik, atau riwayat penjelajahan di luar RUPA EDU. Skor dan catatan Art Lab hanya tersimpan di perangkat pengguna. Tidak ada pelacak iklan.</p>

          <h2 className="t-heading-2">3. Untuk apa data dipakai</h2>
          <p>Hanya untuk menjalankan pembelajaran Seni Rupa: kelas, tugas, penilaian, kehadiran, portofolio, dan pameran karya. Data tidak dijual, tidak dipakai untuk iklan, dan tidak dipakai untuk melatih kecerdasan buatan.</p>

          <h2 className="t-heading-2">4. Data anak dan persetujuan wali</h2>
          <p>Sesuai Pasal 25 UU PDP, pemrosesan data pribadi anak wajib mendapat persetujuan orang tua dan/atau wali. Siswa hanya didaftarkan setelah sekolah menerima <Link href="/panduan/persetujuan-wali">formulir persetujuan wali</Link> yang ditandatangani. Karya siswa tampil di Galeri publik hanya setelah dikurasi guru dan disetujui wali di aplikasi; persetujuan itu dapat dicabut kapan saja.</p>

          <h2 className="t-heading-2">5. Siapa yang bisa melihat</h2>
          <p>Siswa hanya melihat datanya sendiri; guru hanya kelas yang diampu; wali hanya data anaknya; admin sekolah hanya sekolahnya. Aturan ini ditegakkan langsung di database (row-level security) dan diuji otomatis. Akun pengelola memakai verifikasi dua langkah.</p>

          <h2 className="t-heading-2">6. Di mana data disimpan</h2>
          <p>Database dan berkas foto disimpan di Supabase pada server Singapura; situs dijalankan oleh Vercel. Artinya data pribadi ditransfer ke luar wilayah Indonesia, yang diatur Pasal 56 UU PDP. Keduanya memakai paket gratis: <strong>tidak ada cadangan otomatis</strong> dan ada batas kapasitas. Sebagai gantinya guru/admin mengunduh cadangan manual secara berkala dan menyimpannya di penyimpanan sekolah. Hal ini perlu disetujui sekolah sebelum dipakai.</p>

          <h2 className="t-heading-2">7. Berapa lama disimpan</h2>
          <p>Usulan untuk disetujui sekolah: data kelas disimpan sampai akhir tahun ajaran berjalan, lalu dihapus atau diserahkan kepada sekolah dalam 30 hari. Karya di Galeri publik diturunkan bila persetujuan wali dicabut. Jejak audit disimpan selama data terkait masih ada.</p>

          <h2 className="t-heading-2">8. Hak Anda</h2>
          <p>Anda (atau wali untuk anak) berhak meminta salinan data, memperbaiki data yang salah, menarik persetujuan, dan meminta penghapusan. Kirim permintaan kepada guru atau admin sekolah, atau langsung ke penanggung jawab data di atas. UU PDP menetapkan batas waktu tanggapan untuk beberapa permintaan; kami berusaha menanggapi secepatnya.</p>

          <h2 className="t-heading-2">9. Bila terjadi kebocoran</h2>
          <p>Bila terjadi kegagalan pelindungan data, penanggung jawab data memberi tahu sekolah dan pihak yang terdampak secara tertulis, berisi data apa yang terungkap, kapan, dan langkah penanganannya, sesuai ketentuan UU PDP.</p>

          <h2 className="t-heading-2">10. Perubahan kebijakan</h2>
          <p>Perubahan dicatat dengan tanggal versi di bagian atas halaman ini dan diberitahukan kepada sekolah.</p>
        </article>
      </main>
      <Footer />
    </>
  );
}
