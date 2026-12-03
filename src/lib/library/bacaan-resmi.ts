/**
 * Daftar bacaan resmi: buku Seni Rupa Kurikulum Merdeka di laman SIBI (static.buku.kemdikbud.go.id).
 * Setiap tautan diperiksa lewat hasil penelusuran pada 3 Des 2026. Tautan langsung ke PDF milik Kementerian;
 * RUPA EDU tidak menyalin isinya. Buku yang sudah diunggah ke Perpustakaan RUPA tampil di daftar buku di atasnya.
 */
const BASE = 'https://static.buku.kemdikbud.go.id/content/pdf/bukuteks/kurikulum21/';
export interface BacaanResmi { judul: string; jenjang: 'SD/MI' | 'SMP/MTs' | 'SMA/MA' | 'SMK/MAK'; penulis: string; tahun?: string; url: string }
export const BACAAN_RESMI: BacaanResmi[] = [
  { judul: 'Buku Panduan Guru Seni Rupa untuk SD Kelas I', jenjang: 'SD/MI', penulis: 'Rizki Raindriati, Dewi Miranti Amri', url: `${BASE}Seni%20Rupa-BG-Kls%20I.pdf` },
  { judul: 'Buku Panduan Guru Seni Rupa untuk SD Kelas III', jenjang: 'SD/MI', penulis: 'Kemendikbudristek', tahun: '2022', url: `${BASE}Seni-Rupa-BG-KLS-III.pdf` },
  { judul: 'Buku Panduan Guru Seni Rupa untuk SD Kelas IV', jenjang: 'SD/MI', penulis: 'Muhamad Faisol Mufid, Sam Indratma', url: `${BASE}SENI%20RUPA-BG-KLS%20IV.pdf` },
  { judul: 'Panduan Guru Seni Rupa untuk SD/MI Kelas IV (Edisi Revisi)', jenjang: 'SD/MI', penulis: 'Della Naradika, Rizki Raindriati', tahun: '2023', url: `${BASE}Seni_Rupa_BG_KLS_IV_Rev.pdf` },
  { judul: 'Buku Panduan Guru Seni Rupa untuk SMP Kelas VII', jenjang: 'SMP/MTs', penulis: 'Ardhana Riswarie, Vincent Albert Samoel', url: `${BASE}Seni-Rupa-BG-KLS-VII.pdf` },
  { judul: 'Panduan Guru Seni Rupa untuk SMP/MTs Kelas VII (Edisi Revisi)', jenjang: 'SMP/MTs', penulis: 'Ardhana Riswarie, Vincent Albert Samoel', url: `${BASE}Seni_Rupa_BG_KLS_VII_Rev.pdf` },
  { judul: 'Buku Panduan Guru Seni Rupa untuk SMP Kelas VIII', jenjang: 'SMP/MTs', penulis: 'Kemendikbudristek', tahun: '2021', url: `${BASE}Seni-Rupa-BG-KLS-VIII.pdf` },
  { judul: 'Buku Panduan Guru Seni Rupa untuk SMP/MTs Kelas IX', jenjang: 'SMP/MTs', penulis: 'Irma Nurul Fatimah, Fadia Alyani Kumala', url: `${BASE}Seni-Rupa-BG-KLS-IX.pdf` },
  { judul: 'Buku Panduan Guru Seni Rupa untuk SMA/SMK Kelas X', jenjang: 'SMA/MA', penulis: 'Monika Irayati, Saraswati Dewi', url: `${BASE}Seni-Rupa-BG-KLS-X.pdf` },
  { judul: 'Panduan Guru Seni Rupa untuk SMA/MA/SMK/MAK Kelas X (Edisi Revisi)', jenjang: 'SMA/MA', penulis: 'Mira Balya Amriasih, Marda Yuantika Haninggarjati', tahun: '2023', url: `${BASE}Seni_Rupa_BG_KLS_X_Rev.pdf` },
  { judul: 'Buku Panduan Guru Seni Rupa untuk SMA Kelas XI', jenjang: 'SMA/MA', penulis: 'Bambang Subarnas, Lenny Djanurlia', tahun: '2021', url: `${BASE}Seni-Rupa-BG-KLS-XI.pdf` },
  { judul: 'Buku Panduan Guru Seni Rupa untuk SMA/MA Kelas XII', jenjang: 'SMA/MA', penulis: 'Dessy Rachma Waryanti, Karen Hardini', tahun: '2022', url: `${BASE}Rupa_BG_KLS_XII.pdf` },
  { judul: 'Buku Panduan Guru Dasar-Dasar Seni Rupa SMK/MAK Kelas X', jenjang: 'SMK/MAK', penulis: 'Giriluhita Retno Cahyaningsih, Haeni Purwanto', tahun: '2023', url: `${BASE}Dasar-Seni-Rupa-BG-KLS-X.pdf` },
  { judul: 'Dasar-Dasar Seni Rupa SMK/MAK Kelas X Semester 1', jenjang: 'SMK/MAK', penulis: 'Kemendikbudristek', tahun: '2022', url: `${BASE}Seni-Rupa-KLS-X-Sem-1.pdf` },
  { judul: 'Dasar-Dasar Seni Rupa SMK/MAK Kelas X Semester 2', jenjang: 'SMK/MAK', penulis: 'Giriluhita Retno Cahyaningsih, Haeni Purwanto', tahun: '2023', url: `${BASE}Dasar-Seni-Rupa-Semester-2-BS-KLS-X.pdf` },
];
