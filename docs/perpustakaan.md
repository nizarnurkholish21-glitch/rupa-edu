# Perpustakaan buku

## Kebijakan

- **Buku Kementerian: isi lengkap untuk umum** (keputusan pemilik, 27 Nov 2026). Buku yang pemegang hak ciptanya Kementerian otomatis diusulkan *isi publik*: siapa pun dapat membaca dan mencari isinya tanpa login, setelah buku ditinjau ("siap"). Setiap halaman menampilkan **sumber** (judul, penulis, tahun, pemegang hak cipta) dan tautan ke versi resmi di SIBI.
- **Buku lain: privat secara bawaan.** Isi hanya untuk siswa, guru, dan admin sekolah yang diberi akses. Wali hanya membaca buku publik.
- **Sakelar per buku.** Staf dapat mengubah "Isi buku dapat dibaca umum" di layar tinjauan kapan saja (mis. bila Kementerian meminta).
- **Catatan hukum.** Buku Kurikulum Merdeka mencantumkan *"Hak Cipta pada Kementerian… Dilindungi Undang-Undang"* tanpa izin tertulis untuk diterbitkan ulang (berbeda dengan buku BSE 2008–2009 yang mencantumkan izin menggandakan). Rekomendasi: kirim permohonan izin tertulis ke Pusat Perbukuan (buku@kemdikbud.go.id, alamat yang tercantum di buku) dan simpan balasannya.
- **AI tidak memproses buku** sebelum staf mencentang "Izinkan diproses AI" (dipakai mulai Fase 3).
- **Berkas PDF asli tidak disimpan.** Yang disimpan hanya teks per halaman untuk dibaca dan dicari. Gambar, tabel, dan tata letak asli tidak ditampilkan; pembaca diarahkan ke buku aslinya untuk kutipan resmi.
- Bukan nasihat hukum. Tinjau kebijakan ini bersama konsultan sebelum peluncuran publik.

## Alur kerja staf

1. **Unggah** di `/admin/buku/unggah`: pilih berkas `.pdf` (disarankan) atau `.txt` hasil ekspor PDF. Berkas dibaca di browser; yang terkirim hanya teks.
2. Sistem membaca otomatis: metadata (judul, jenjang, kelas, penulis, ISBN, pemegang hak cipta), **nomor halaman cetak** dari header/footer berjalan, **struktur bab** dari daftar isi dan judul halaman, lalu memotong teks untuk pencarian.
3. **Tinjau** di `/admin/buku/<buku>`:
   - Bab bertanda **periksa**: judulnya tidak ditemukan di halaman awal yang diusulkan. Buka tautan "lihat", lalu koreksi nomor halaman awal atau judulnya.
   - Periksa metadata dan catatan lisensi; isi tautan sumber resmi bila ada.
   - Centang sekolah yang boleh membaca isi.
4. **Tandai siap.** Tanpa langkah ini, buku tidak terlihat oleh siswa (ditegakkan database).

Untuk developer: `npm run import:books -- <berkas…>` dengan `DATABASE_URL` mengimpor lewat koneksi database langsung; `npm run ingest:report -- <masukan> <keluaran>` membuat laporan mutu tanpa menyentuh database. Keluaran berisi teks buku: jangan di-commit.

## Mutu pemrosesan otomatis (22 buku, 29 Nov 2026)

Koleksi: 14 buku Seni Rupa/Dasar-Dasar Seni Rupa (SD–SMK), 3 Buku Panduan Guru *Prakarya dan Kewirausahaan: Kerajinan* SMA/MA X–XII, dan 5 buku SMK Kelas X: *Dasar-Dasar Desain dan Produksi Kriya* (siswa, guru) dan *Dasar-Dasar Desain Komunikasi Visual* (siswa Semester 1 & 2, guru).

| Ukuran | Hasil |
| --- | --- |
| Buku diproses tanpa galat | 17/17 (3.974 halaman, 6.153 potongan pencarian) |
| Nomor halaman cetak terdeteksi | 93–98% per buku (sebelumnya 52–98%); sisanya disimpulkan dan ditandai "perkiraan" |
| Bab/unit yang judulnya cocok dengan halaman awalnya | 115/118 (97%); 21/22 buku tanpa koreksi bab (pembacaan PDF di browser pada 6 PDF juga benar) |
| Buku Prakarya X–XII | 13/13 unit benar, halaman awal sama dengan daftar isi |
| Perlu koreksi manual | Panduan Guru SD Kelas IV (3 judul bab). Penulis kedua DKV Semester 2 terbaca "wi Kurnia Kuiwahyuni" karena huruf di halaman hak cipta PDF-nya cacat (koreksi: Dwi Kurnia Kuswahyuni). Unggahan PDF bisa sedikit berbeda dari .txt (mis. 1 bab palsu pada Dasar-Dasar Seni Rupa X Sem 2) — selalu tinjau |
| Uji ujung ke ujung (buku siswa Dasar-Dasar Seni Rupa X Semester 2) | Metadata, 3 bab (hlm 1, 53, 109), "arsiran hatching" → hlm 17–18, "proyeksi ortogonal" → semua di Bab 2; siswa sekolah lain tidak mendapat hasil |

Cara membaca yang dipakai:
- **Nomor halaman**: selisih antara urutan halaman berkas dan nomor cetak dihitung per bagian buku (±12 halaman), karena PDF sering kehilangan atau menyisipkan halaman tanpa nomor. Halaman sisipan yang nomornya akan kembar dengan halaman lain dibiarkan **tanpa nomor** (tampil "Halaman berkas N"), bukan ditebak.
- **Bab/unit**: (1) daftar isi, (2) judul di awal halaman, dan (3) halaman pembuka bab/unit bergaya Kemendikbudristek (memuat "Penulis" dan "ISBN"; penanda "Bab/Unit/PANDUAN KHUSUS BAB" boleh menempel di baris ISBN; judul diambil dari baris yang menempel pada penanda, melewati pertanyaan pemantik, tujuan belajar, keterangan gambar, dan nomor bab; nomor bab yang dimulai ulang di Semester 2 dilanjutkan). Cara (3) dipakai bila menghasilkan lebih banyak bab yang bersih dan terverifikasi, atau sama banyak tetapi halaman awalnya lebih awal (judul berjalan di tengah bab tidak dijadikan awal bab); judul tetap diambil dari daftar isi bila maknanya sama.
- **Mata pelajaran & judul** dibaca dari baris "Buku Panduan Guru/Siswa <mapel> untuk <jenjang> Kelas …", jadi berlaku untuk mapel selain Seni Rupa.

Berkas `.txt` tidak memiliki penanda halaman resmi; pemisahnya disimpulkan dari baris kosong. Hasilnya cocok untuk buku-buku ini, tetapi bila memiliki PDF aslinya, unggah PDF agar nomor halaman lebih akurat.

## Menguji hasil unggahan PDF tanpa situs

Halaman unggah membaca PDF di browser dengan pdf.js, yang hasilnya bisa berbeda dari `pdftotext`. Untuk melihat persis apa yang akan dibaca halaman unggah:

```bash
npx tsx scripts/pdf-browser-sim.ts /tmp/hasil buku.pdf      # menulis /tmp/hasil/buku.pdf.browser.txt
npx tsx scripts/ingest-books.ts /tmp/hasil /tmp/laporan     # laporan bab, nomor halaman, peringatan
```

Buku yang terlanjur diunggah dengan pembacaan lama bisa dihapus di halaman tinjauannya (bagian **5. Hapus buku**, ketik HAPUS) lalu diunggah ulang.

## Pencarian per bab

- **Perpustakaan → kotak cari**: mencari di semua buku sekaligus. Hasil dibagi dua: *Bab yang membahas …* (judul bab yang cocok) dan *Di dalam isi buku* (dikelompokkan Buku → Bab → halaman, dengan cuplikan bertanda). Bisa disaring per jenjang.
- **Jelajah bab** (`/perpustakaan/bab`): semua bab dari semua buku, per jenjang dan kelas; klik bab untuk langsung ke halaman awalnya.
- **Halaman buku → Cari di buku ini**: hasil dikelompokkan per bab.
- **Pencarian umum** (`/cari`): ikut menampilkan bab yang cocok dan isi buku per bab.

## Belum tersedia

- OCR untuk PDF hasil pindai (tanpa lapisan teks) — unggahan seperti itu ditolak dengan pesan jelas.
- Menampilkan gambar/halaman asli (butuh penyimpanan berkas privat; menunggu keputusan lisensi).
- Pencarian semantik (makna) dan jawaban AI bersitasi dari buku — Fase 3.
- Bookmark dan catatan pribadi pembaca.
