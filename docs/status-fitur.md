# Status fitur (diperbarui 30 Nov 2026, Tahap A keamanan)

Label: **Teruji** = dibangun dan lulus tes otomatis/manual yang dicatat · **Belum diverifikasi** = dibangun, belum diuji terhadap layanan sungguhan · **Menunggu kredensial** · **Direncanakan** · **Tidak dikerjakan**.

## Gerbang Fase 1: isolasi peran dan tenant — LULUS

`npm run test:db`: **38/38 lulus** di PostgreSQL 16 (27 Nov 2026). Tes pertama menemukan satu bug nyata (staf tidak bisa menulis konten publik karena izin fungsi `topics_text`); sudah diperbaiki dan diberi tes.

## Matriks

| Fitur | Status | Bukti |
| --- | --- | --- |
| Skema database Fase 1 (sekolah, profil, peran, tahun ajaran, kelas, guru kelas, pendaftaran, wali, persetujuan, audit, konten publik) | Teruji | Migration diterapkan bersih ke PostgreSQL 16 |
| Row-Level Security per peran (anon, siswa, guru, wali, admin sekolah, super admin) | Teruji | `tests/db/rls.test.ts` |
| Jejak audit hanya-tambah lewat `log_event()` | Teruji | `tests/db/rls.test.ts` |
| Pencatatan persetujuan oleh wali terverifikasi | Teruji (database) | `tests/db/rls.test.ts`; antarmukanya Fase 4 |
| Pencarian publik tanpa login (full-text Bahasa Indonesia + toleransi salah ketik) | Teruji | Tes RLS (versi database) + `tests/unit/search.test.ts` (versi demo lokal) |
| Saran ejaan ("Mungkin maksud Anda") dan alasan relevansi | Teruji | Tes unit + pemeriksaan visual |
| Halaman beranda, hasil cari, detail pengetahuan, cakupan, privasi, status, 404, galat | Teruji (manual) | Semua rute 200/404 sesuai; tangkapan layar desktop & HP, terang & gelap; tanpa luapan horizontal di 390px |
| Design system (token, font, logo) terpasang dari satu sumber | Teruji | `design/tokens.json` → `src/styles/tokens.css` |
| Tema terang/gelap mengikuti perangkat + tombol ganti | Teruji (manual) | Tangkapan layar |
| Navigasi keyboard: tautan "Lompat ke konten", fokus terlihat | Teruji (manual) | Tab pertama = "Lompat ke konten" |
| Header keamanan (nosniff, frame DENY, referrer, permissions, HSTS) | Teruji | `curl -I` |
| Tidak ada rahasia di bundle browser | Teruji | `npm run check:secrets` |
| Ketahanan bila Supabase tidak terjangkau (pencarian jatuh ke demo berlabel, /ruang dialihkan ke /masuk) | Teruji (manual) | Dijalankan dengan URL Supabase palsu |
| Login email + kata sandi, keluar, perlindungan /ruang | Teruji (manual, produksi) | Dipakai super admin, guru, siswa, wali uji (28 Nov–1 Des 2026) |
| Ruang per peran (/ruang) | Belum diverifikasi | Menampilkan peran dan rencana fitur, tanpa tombol palsu |
| Skrip akun demo | Belum diverifikasi | Perlu proyek Supabase + service role key |
| CI GitHub Actions (lint, tipe, tes unit, tes RLS, build, cek rahasia) | Teruji | Run pertama di GitHub lulus semua langkah (27 Nov 2026) |
| Claude API | Menunggu kredensial | Dipakai mulai Fase 3 |
| Pencarian semantik (embedding) | Direncanakan | Penyedia belum dipilih |
| Autocomplete, riwayat pencarian, command palette | Direncanakan | Fase 6 (riwayat hanya dengan kontrol privasi) |
| Pemulihan kata sandi lewat email | Direncanakan | Butuh layanan email |
| Audit aksesibilitas otomatis (axe), Core Web Vitals | Sebagian | axe: lihat bagian Keamanan & aksesibilitas; Core Web Vitals belum diukur |
| Content-Security-Policy ketat | Teruji | `next.config.ts` (Tahap B) |
| Admin UI untuk membuat sekolah, kelas, dan akun | Teruji (manual, produksi) | Sekolah oleh super admin, kelas oleh guru, akun lewat kode guru/kelas/wali |

## Fase 2a · Perpustakaan — gerbang LULUS

Gerbang Master Prompt Fase 2 (perpustakaan): *satu buku nyata diproses dan dicari*. `tests/db/real-book.test.ts` dengan buku siswa *Dasar-Dasar Seni Rupa X Semester 2*: **6/6 lulus** (metadata, 3 bab pada hlm 1/53/109, pencarian "arsiran hatching" → hlm 17–18, "proyeksi ortogonal" → Bab 2, akses publik/privat). Tes ini butuh berkas buku dan hanya dijalankan lokal (`REAL_BOOK=…`), bukan di CI.

| Fitur | Status | Bukti |
| --- | --- | --- |
| Skema perpustakaan (buku, akses sekolah, halaman, bab, potongan) + RLS | Teruji | `tests/db/library.test.ts` 24/24 |
| Buku privat (non-Kementerian): isi hanya untuk siswa/guru/admin sekolah ber-akses, buku berstatus siap | Teruji | `library.test.ts` |
| Metadata & daftar bab publik; buku tertutup/draf tidak terlihat publik | Teruji | `library.test.ts` |
| Status "siap" wajib ditinjau manusia (constraint database) | Teruji | `library.test.ts` |
| Pemroses buku: halaman, nomor halaman cetak (arab/romawi, selisih bergeser), metadata & mapel, bab/unit (termasuk halaman pembuka unit), potongan | Teruji | `tests/unit/ingest.test.ts` 22/22 + 17 buku nyata (lihat `docs/perpustakaan.md`) |
| Pencarian isi buku (full-text Indonesia, cuplikan bertanda, halaman cetak) | Teruji | `library.test.ts` + uji buku nyata |
| Impor lewat skrip (`npm run import:books`) | Teruji | 17 buku (termasuk Prakarya Kerajinan X–XII) diimpor ke PostgreSQL lokal tanpa galat; pencarian anonim diuji |
| Ekstraksi PDF di browser (pdf.js) | Teruji (algoritma) | `scripts/pdf-browser-sim.ts` meniru unggahan persis (kode `pdf-lines.ts` yang sama). 5 PDF: struktur bab benar setelah perbaikan 29 Nov (buang teks berlapis ganda, "B a b", pertanyaan pemantik, subjudul "A." di daftar isi). `tests/unit/pdf-lines.test.ts` |
| Hapus buku (staf, konfirmasi "HAPUS", tercatat di audit; halaman/bab/potongan/akses ikut terhapus) | Teruji | `library.test.ts` (non-staf tidak bisa menghapus) |
| Isi buku publik per buku (anon membaca & mencari; draf/buku privat tetap tertutup) | Teruji | `library.test.ts` (24 tes) |
| Pencarian isi menyertakan bab; pencarian judul bab | Teruji | `library.test.ts` + uji pada 14 buku (mis. "makrame" → Bab 4 SD V; "perspektif dua titik" → Bab Gambar Teknik) |
| Pengelompokan hasil Buku → Bab → halaman | Teruji | `tests/unit/group.test.ts` |
| Halaman Perpustakaan (cari semua buku), Jelajah bab, detail buku, pembaca per halaman + sumber/SIBI | Teruji (manual, produksi) | 28 Nov 2026 di rupa-edu.vercel.app: pengunjung tanpa login mencari "arsiran" → Bab 1 buku Dasar-Dasar Seni Rupa X Sem 2 |
| Kelola buku: daftar, tinjau bab/metadata/akses, terbitkan, unggah | Teruji (manual, produksi) | 28 Nov 2026: super admin mengunggah PDF (200 hlm, 97% nomor halaman), mengoreksi 1 bab palsu ("Menggambar Proyeksi", dari ekstraksi PDF), menerbitkan. Akses per sekolah belum dicoba (belum ada sekolah) |
| Hasil buku di pencarian umum (isi untuk yang berhak, kartu metadata untuk umum) | Belum diverifikasi | Butuh Supabase |
| OCR PDF pindaian | Direncanakan | Unggahan tanpa teks ditolak dengan pesan jelas |
| Gambar/halaman asli buku | Direncanakan | Menunggu keputusan penyimpanan & lisensi |
| Penyedia embedding & pencarian semantik | Direncanakan | Fase 3 |

**Catatan keamanan pengujian:** saya mencoba menjalankan layanan Supabase (auth + API) secara lokal untuk menguji antarmuka login, tetapi menjalankan program unduhan ditolak oleh pengaman lingkungan kerja. Antarmuka berlogin akan diuji begitu proyek Supabase Anda tersambung.

## Fase 2b · Kelas (LMS) — gerbang LULUS (database + manual di produksi)

Gerbang: *guru membuat tugas → siswa mengumpulkan → guru menilai*, ditegakkan di database. `tests/db/lms.test.ts`: **21/21 lulus** (30 Nov 2026; total `test:db` 81 lulus, 6 dilewati karena butuh berkas buku). **Uji manual produksi 30 Nov 2026 (rupa-edu.vercel.app, pemilik):** super admin membuat Sekolah Demo → guru uji daftar dengan kode guru → buat kelas → buat tugas berubrik dan terbitkan → siswa uji daftar dengan kode kelas di HP → unggah foto + teks → guru menilai per kriteria + umpan balik → siswa melihat nilai di halaman tugas dan Ruang saya. Semua berhasil. Lanjutan hari yang sama: kuis 3 jenis soal dikerjakan siswa di HP (skor + pembahasan), modul Pekan 1 + materi bertaut bab buku, pengumuman, dan kalender tampil untuk siswa. Tes menemukan satu celah nyata sebelum rilis: siswa bisa membaca kode guru di tabel `schools`; ditutup dengan izin per kolom dan diberi tes.

| Fitur | Status | Bukti |
| --- | --- | --- |
| Sekolah & kode guru (super admin membuat sekolah; admin sekolah melihat/mengganti kode) | Teruji (database) | `lms.test.ts`: hanya super admin yang bisa membuat sekolah; kode guru tidak terbaca siswa/guru |
| Daftar dengan kode (kode guru → peran guru; kode kelas → siswa + terdaftar di kelas); gabung untuk akun yang sudah ada | Teruji (database + manual) | Kode salah/ditutup ditolak; guru tidak bisa masuk sebagai siswa; anon tidak bisa memakai kode |
| Kelas: buat, kode kelas (buka/tutup/ganti), daftar anggota (nama saja) | Teruji (database + manual) | Anggota hanya terlihat oleh pengampu |
| Modul pekanan + materi (teks, tautan bab buku perpustakaan) | Teruji (database + manual) | Hanya yang diterbitkan terlihat siswa; guru lain tidak melihat apa pun |
| Pengumuman (siswa dan wali melihat) | Teruji (database + manual siswa) | |
| Tugas dengan rubrik (skor 0–100, jumlah kriteria = skor maks), pengumpulan foto (≤5, dikecilkan di browser, EXIF dibuang) + teks | Teruji (database + manual, unggah foto dari HP) | Alur lengkap; siswa tidak bisa memindah/memalsukan pengumpulan; foto di bucket privat, jalur diperiksa database |
| Penilaian per kriteria + umpan balik; wali melihat nilai anaknya, teman sekelas tidak | Teruji (database + manual) | Skor di atas maks ditolak; guru kelas lain tidak bisa menilai |
| Kuis buatan guru (pilihan ganda, benar/salah, isian), dinilai di server, batas percobaan, pembahasan setelah mengerjakan | Teruji (database + manual) | Kunci jawaban di tabel terpisah yang tak terbaca siswa; skor 3/4 dihitung server |
| Kalender (tenggat tugas/kuis, mulai modul, WIB) dan buku nilai | Teruji (unit + manual) | `tests/unit/lms.test.ts` |
| Ruang saya: kelas, tugas belum dikumpulkan, perlu dinilai, nilai terbaru | Teruji (manual) | Nilai terbaru tampil untuk siswa uji, 30 Nov 2026 |
| Notifikasi email/WA, absensi QR, impor CSV siswa | Direncanakan | Fase 5 |

## Fase 4a · Art Lab — LULUS (otomatis + uji browser)

Empat lab interaktif di `/art-lab`, tanpa login dan tanpa data ke server (skor terbaik dan catatan refleksi hanya di `localStorage` perangkat). Tiap lab: tujuan, cara bermain, pilihan jenjang SD/SMP/SMA-SMK, jelajah, tantangan dengan umpan balik dan skor, ulang, refleksi. Tanpa papan peringkat (Master Prompt §10).

| Fitur | Status | Bukti |
| --- | --- | --- |
| Lab Warna: roda RYB 12 warna, primer/sekunder/tersier, campur warna, harmoni (komplementer, analog, triadik, split), monokromatik; 5 soal per ronde | Teruji | `tests/unit/artlab.test.ts` (teori campuran & harmoni, setiap soal punya tepat satu jawaban); uji browser HP: 5 soal sampai skor tersimpan |
| Lab Perspektif: jelajah satu/dua titik (geser titik hilang & horizon, kedalaman), tantangan menebak titik hilang dengan toleransi per jenjang | Teruji | Unit (titik hilang di horizon, garis petunjuk mengarah ke sana, toleransi); uji browser klik + periksa |
| Lab Komposisi: keseimbangan asimetris (titik berat), titik sepertiga, irama; seret atau tombol panah; garis bantu | Teruji | Unit (posisi awal belum lulus, arah perbaikan, bentuk bertumpuk ditolak); uji browser seret + periksa |
| Lab Pola: editor motif 5×5, susunan berulang, berselang-seling, simetris, memancar, setengah turun; tantangan mengenali susunan | Teruji | Unit (motif tidak simetris, susunan ubin benar) |
| Aksesibilitas dasar: semua unsur bisa dipakai dengan keyboard, label untuk pembaca layar, nama warna disebut (tidak hanya mengandalkan warna) | Belum diverifikasi | Belum diaudit dengan pembaca layar sungguhan |
| Gelombang 2 (30 Nov): Lab Membatik (nyorek–nyanting–nyelup–nglorod, tutup-celup bertingkat, unduh), Lab Cetak Cukil (hasil cetak tercermin, tantangan huruf), Lab Gelap-Terang (arah cahaya, zona, bayangan jatuh, skala nada), Lab Anyaman (tunggal/kepang/silang, rancang sendiri, uji benang lepas), Mozaik & Simetri (unduh), Tebak Warna (campur cat, ΔE) | Teruji | `tests/unit/artlab2.test.ts` 11 tes (campuran subtraktif, pola anyaman, cermin cetak, gelap-terang, celup batik); uji browser: gores, celup, lorod, cukil + cetak, tanpa galat konsol |
| Gelombang 3 (30 Nov): Tipografi & Poster (pemeriksaan hierarki, kontras WCAG, margin; unduh PNG), Proporsi & Anatomi (satuan kepala anak–dewasa, wajah, manekin bergerak, tantangan patokan), Gambar Bentuk (elips vs garis mata), Lukis (palet campur, plakat/aquarel/pointilis/sapuan kering), Patung (pahat/butsir kubus isometrik, putar, tantangan siluet), Detektif & Ingat Rupa (unsur/prinsip, kartu memori), Panggung (tata cahaya aditif & suasana, blocking 9 area) | Teruji | `tests/unit/artlab3.test.ts` 8 tes; uji browser 7 lab tanpa galat konsol |

## Fase 4b · Jejak Karya, kurasi, persetujuan wali, pameran, Galeri — LULUS (database + manual di produksi 1 Des 2026: simpan dari tugas → publik → kurasi guru → setuju wali → tampil di /galeri dengan nama samaran)

Migrasi `20261130000005_jejak_karya.sql`. `tests/db/jejak.test.ts`: **16/16 lulus** (total `test:db` 97 lulus, 6 dilewati).

| Fitur | Status | Bukti |
| --- | --- | --- |
| Kode wali sekali pakai (dibuat guru kelas, 14 hari) → akun wali terverifikasi tertaut ke siswa | Teruji (database + manual) | Dipakai sekali; guru kelas lain tidak bisa membuat; tabel kode tak terbaca langsung |
| Karya: judul, teknik, alat & bahan, tanggal, cerita proses/refleksi, ≤8 foto (sketsa → jadi), dari nol atau disalin dari pengumpulan tugas | Teruji (database + manual) | Pemilik diisi database; foto hanya dari folder karya itu; pengumpulan siswa lain ditolak. Uji produksi 1 Des 2026 menemukan galat kolom `created_at` saat menyalin pengumpulan; diperbaiki, ditambah `scripts/column_check.py` |
| Visibilitas pribadi / sekolah / publik; lingkar pribadi = pemilik, wali, guru siswa, admin sekolah | Teruji (database) | Matriks 9 peran: teman, guru kelas lain, sekolah lain, umum, anon tidak melihat karya pribadi |
| Tayang publik butuh 3 syarat: siswa memilih publik + kurasi guru/admin + persetujuan wali terverifikasi; siswa tanpa wali tidak bisa tayang | Teruji (database + manual) | Tiap syarat diuji terpisah; mengubah isi menurunkan karya sampai ditinjau ulang; pencabutan wali tercatat di `consent_records` |
| Galeri publik tanpa identitas siswa (tanpa nama asli, sekolah, id) | Teruji (database + manual) | Anon hanya lewat fungsi berkolom aman; akses langsung tabel ditolak; foto publik terbaca anon |
| Umpan balik (komentar) di lingkar pribadi | Teruji (database) | Teman sekolah ditolak |
| Pameran sekolah/publik oleh guru; karya pribadi tak bisa dipamerkan; pameran publik hanya menampilkan karya yang lolos 3 syarat | Teruji (database) | |
| Antrean kurasi guru | Teruji (database + manual) | Hanya karya siswa yang bisa ia kurasi. Karya salinan dari tugas tersimpan Pribadi; baru masuk antrean setelah siswa memilih Publik |
| Tombol laporkan untuk publik, moderasi komunitas, tantangan kreatif | Teruji (database) · Belum diverifikasi (produksi) | Lihat bagian Moderasi & tantangan |

## Fase 5a · Absensi dan notifikasi — gerbang database LULUS, uji manual menunggu

Migrasi `20261130000006_absensi_notifikasi.sql`. `tests/db/absensi.test.ts`: **7/7 lulus**.

| Fitur | Status | Bukti |
| --- | --- | --- |
| Sesi absensi dibuka guru; kode 6 angka + QR berganti tiap 30 detik; siswa hadir dengan kode (toleransi satu jendela) | Teruji (database) · Belum diverifikasi (antarmuka, pindai QR di HP) | Kode salah/kedaluwarsa ditolak; rahasia sesi tak terbaca siswa; siswa kelas lain ditolak |
| Status hadir / terlambat (otomatis setelah batas menit) / izin / sakit / tidak hadir | Teruji | Database + unit rekap |
| Koreksi guru beraudit (status lama → baru), tidak tertimpa kode siswa; tutup sesi + tandai sisanya tidak hadir; buka lagi | Teruji (database) | |
| Rekap per kelas (H/T/I/S/A, % kehadiran) dan unduh CSV untuk Excel | Teruji (unit CSV) · Belum diverifikasi (antarmuka) | |
| Siswa melihat catatannya, wali melihat anaknya, guru kelas lain tidak | Teruji (database) | |
| Notifikasi dalam aplikasi: tugas/kuis/materi terbit, pengumuman (+wali), nilai (+wali), keputusan kurasi, permintaan persetujuan wali; tanpa duplikat | Teruji (database) | Terbit-tarik-terbit tetap satu notifikasi; pengguna tak bisa membuat/mengubah notifikasi |
| Pengingat tenggat (≤3 hari, atau lewat ≤7 hari dan belum dikumpulkan) | Teruji (database) | Dihitung saat dibuka, tanpa penjadwal |
| Notifikasi email/WhatsApp | Belum dikonfigurasi | Butuh penyedia resmi dan persetujuan (Master Prompt §11) |
| Analitik nilai (distribusi, butir sulit) | Direncanakan | |

## Modul ajar per bab (permintaan pemilik 30 Nov) — gerbang database LULUS, uji manual menunggu

Migrasi `20261130000007_modul_ajar.sql`. `tests/db/modul.test.ts` 3 kasus; `tests/unit/modul.test.ts` 7 tes.

| Fitur | Status | Bukti |
| --- | --- | --- |
| Pilih bab buku → kerangka 4/5 pertemuan × JP (default 1 JP = 40 menit: pembukaan 5, inti 30, penutup 5); subbab A., B., C. dibaca otomatis dan dibagi ke pertemuan materi; dua pertemuan terakhir selalu merancang lalu menyelesaikan karya + apresiasi | Teruji (unit) · Belum diverifikasi (produksi) | Total menit tepat; tanpa subbab tetap tersusun |
| Struktur mengikuti komponen Perencanaan Pembelajaran Mendalam 2025 (identifikasi, desain, pengalaman belajar memahami-mengaplikasi-merefleksi, asesmen awal-proses-akhir) dan komponen modul ajar (informasi umum, inti, lampiran: LKPD, bahan bacaan, glosarium, pustaka), plus rubrik karya, diferensiasi, remedial/pengayaan, refleksi | Teruji (unit, validasi skema) | CP resmi wajib diisi guru (tidak dikarang) |
| Tiap pertemuan: doa sebelum belajar, pretest, slide aktivitas hari ini, video pemantik, slide materi, referensi karya, permainan (Art Lab), instruksi, posttest 5–10 soal, doa penutup | Teruji (unit) | |
| Penyunting di web (semua bagian, cek total menit & total rubrik, tambah/hapus/urutkan pertemuan) | Teruji (browser, halaman uji sementara) | |
| Unduh Word (.docx) | Teruji (unit: isi dokumen) | |
| "Salin untuk Claude" | Digantikan | Lihat bagian Paket Claude → Canvas |
| Kirim ke kelas sebagai draf: 1 modul pekanan, 1 materi per pertemuan (bertaut bab buku), 1 tugas karya berubrik | Belum diverifikasi | Butuh migrasi + uji manual |
| Hak akses: hanya guru yang menyusun; modul milik penyusun; admin sekolahnya bisa membaca; kirim hanya ke kelas yang diampu | Teruji (database) | |

## Administrasi Guru · gelombang 1 Perencanaan (permintaan pemilik 2 Des 2026) — teruji otomatis, uji manual menunggu

Lingkup: guru Seni Rupa SMA Alfa Centauri; sekolah lain dibuka super admin. Migrasi `20261202000012_administrasi_guru.sql`; `tests/db/administrasi.test.ts` 5 kasus (semua peran); `tests/unit/administrasi.test.ts` 10 tes.

| Fitur | Status | Bukti / catatan |
| --- | --- | --- |
| Akses per sekolah (`school_features`), dibuka/ditutup super admin; guru sekolah lain mendapat pesan "hubungi super admin" | Teruji (database) | |
| Data Kelas Saya: tahun ajaran, kelas X/XI/XII (fase otomatis E/F), rombel paralel (`X-1..6`), JP/minggu, menit/JP, nama & NIP guru | Teruji (database + unit) · Belum diverifikasi (produksi) | Admin sekolah membaca (supervisi); siswa/wali/guru lain tidak |
| Kop sekolah (nama resmi, yayasan, NPSN, akreditasi, warna, alamat, kontak, kota, kepala sekolah) + logo & contoh format; status "Tersimpan" + pratinjau; simpan yang tersaring RLS kini memberi pesan | Teruji (database + render PDF) · Belum diverifikasi (produksi) | Tata letak kop meniru SK MPLS sekolah (logo kiri, teks berwarna, garis ganda) |
| Kalender akademik: unggah berkas → paket Claude (atau data siap tempel) → tabel minggu (koreksi per minggu) → konfirmasi; kegiatan khusus tingkat (TKA XII, study tour XI) hanya mengurangi minggu kelas itu | Teruji (unit: minggu efektif ≥3 hari, bulan menurut Kamis, koreksi) · Belum diverifikasi (produksi) | |
| CP resmi Seni Rupa Fase E/F (super admin, sumber wajib, tanda "diperiksa") | Teruji (database) · **Fase F termuat (belum diperiksa), Fase E menunggu** | Fase F dari dokumen sekolah berjudul 032/H/KR/2024 (migrasi 13); acuan berlaku 046/H/KR/2025, perlu dicocokkan pemilik |
| Paket Claude TP & ATP dari CP resmi + JP tersedia; tempel RUPA-PERENCANAAN (kode unik, elemen dicocokkan dengan CP) | Teruji (unit) | Tanpa CP, paket melarang Claude menulis CP dari ingatan |
| Dokumen Word: CP & TP, ATP, Rincian Minggu Efektif, Prota, Promes S1/S2 (JP per minggu, minggu tidak efektif diarsir), Silabus; kop + identitas + tanda tangan; unduh semua (.zip) atau per rombel | Teruji (unit + dirender ke PDF dengan LibreOffice dan diperiksa visual) | Bagian yang belum lengkap tercetak "(… belum …)" |
| Gelombang berikutnya (LKPD, soal harian/QTI, sumatif, STS/SAS, nilai, jurnal, deskripsi rapor, rekap e-Rapor, paket supervisi) | Direncanakan | Ditampilkan sebagai teks, bukan tombol |

## Administrasi Guru · gelombang 2 Modul Ajar + LKPD (3 Des 2026) — teruji otomatis, uji manual menunggu

| Fitur | Status | Catatan |
|---|---|---|
| Modul Ajar (Word) format Perencanaan Pembelajaran Mendalam: Identitas, Identifikasi, Desain Pembelajaran, Pengalaman Belajar per pertemuan, Asesmen + rubrik, Diferensiasi/Remedial/Refleksi, tanda tangan, lampiran soal dengan kunci | Teruji (unit: XML valid, isi kunci) · dirender ke PDF dan diperiksa visual | Sumber: modul ajar per bab milik guru + paket Claude (doa Arab/latin/arti, rincian langkah, alat, permainan, soal). Kop & identitas dari Data Kelas. Bagian kosong tercetak "(belum diisi)" |
| LKPD (Word): satu bagian per pertemuan, isian nama/kelas/tanggal, tujuan, alat, langkah kerja, ruang berkarya, refleksi, kriteria yang dinilai | Teruji (unit) · dirender dan diperiksa visual | Langkah dari instruksi paket; bila tidak ada, dari kolom LKPD rancangan |
| Daftar modul di halaman Data Kelas dengan tombol Modul Ajar dan LKPD | Teruji (typecheck/build) · **Belum diuji dengan akun sungguhan** | RLS: hanya modul milik guru yang bisa diunduh |

## Administrasi Guru · gelombang 3 Soal Harian, Sumatif, STS, SAS (3 Des 2026) — teruji otomatis, uji manual menunggu

| Fitur | Status | Catatan |
|---|---|---|
| Paket soal untuk Claude: pilih jenis, semester, TP, jumlah PG/BS/isian/uraian, waktu | Teruji (unit prompt) | Bawaan per jenis: harian 10/5/0/2, sumatif 15/5/5/3, STS 25/5/5/5, SAS 30/5/5/5 |
| Tempel RUPA-SOAL: kunci divalidasi ketat (PG wajib huruf, uraian wajib pedoman); TP asing dicatat; maks. 40 set per Data Kelas | Teruji (unit + database: hanya pemilik menulis, admin sekolah membaca) | Perlu SQL migrasi 14; tanpa itu halaman menampilkan pemberitahuan, tidak rusak |
| Naskah soal (Word, tanpa kunci, dikelompokkan PG → B/S → isian → uraian) | Teruji (unit) | |
| Kisi-kisi, kunci, pembahasan, pedoman penskoran, sebaran per TP & level (Word) | Teruji (unit) | |
| QTI untuk Canvas (New Quizzes), termasuk uraian (essay) dengan poin sesuai skor | Teruji (unit: XML valid) · **Belum diimpor ke Canvas sungguhan** | Harian: kesempatan tak terbatas; sumatif/STS/SAS: 1 kesempatan |

## Administrasi Guru · gelombang 4 Daftar Nilai dan Daftar Hadir (3 Des 2026) — teruji otomatis, uji manual menunggu

| Fitur | Status | Catatan |
|---|---|---|
| Tautkan setiap rombel ke kelas RUPA yang diampu guru | Teruji (typecheck/build, database: hanya pemilik menulis) | Kelas yang bukan ampuan ditolak |
| Unggah CSV "Export Entire Gradebook" Canvas per rombel (maks. 2 MB, 300 siswa, 80 kolom); hanya nama dan angka disimpan | Teruji (unit: koma/titik koma, kutip, BOM, poin maksimal, siswa uji dibuang, email/ID tidak tersimpan) | Berkas baru menggantikan yang lama untuk rombel yang sama |
| Daftar Nilai (Word, lanskap): tugas & kuis RUPA + kolom Canvas + nilai akhir Canvas, rata-rata persen, peringatan nama tidak cocok | Teruji (unit) · dirender dan diperiksa visual | Nama "Belakang, Depan" Canvas dicocokkan dengan nama RUPA |
| Daftar Hadir (Word, lanskap): H/T/I/S/A per pertemuan dari absensi RUPA, rekap dan persentase | Teruji (unit) | Tabel dipecah per 18 pertemuan |
| Deskripsi rapor dan rekap e-Rapor | **Tidak dibuat** (keputusan pemilik 3 Des 2026) | |

## Paket Claude → Canvas (permintaan pemilik 1 Des 2026) — teruji otomatis; impor Canvas lolos uji manual pemilik 3 Des 2026

Migrasi `20261201000011_paket_claude.sql` (kolom `paket`, `applied` di `lesson_plans`; policy lama berlaku). `tests/db/modul.test.ts` 4 kasus; `tests/unit/paket.test.ts` 16 tes.

| Fitur | Status | Bukti |
| --- | --- | --- |
| Halaman `/guru/modul/[id]/claude`: paket satu bab dan per pertemuan, berisi instruksi, rancangan, **teks bab dari buku** (seluruh bab sekali; per pertemuan hanya subbabnya), daftar Art Lab, dan format jawaban RUPA-PAKET | Teruji (unit) · Belum diverifikasi (produksi) | Teks bab hanya untuk guru yang berhak membaca buku (RLS) |
| Tempel balik jawaban Claude: blok ```json diambil dari tengah penjelasan; pesan galat menunjuk letaknya; kunci pilihan ganda harus huruf (angka ditolak agar tidak bergeser); tautan harus https; nama Art Lab tak dikenal dikosongkan; digabung per nomor pertemuan | Teruji (unit) | |
| Paket (berisi kunci jawaban) hanya ditulis pemilik; tak terbaca siswa, wali, guru lain | Teruji (database) | |
| Slide interaktif khusus guru `/guru/modul/[id]/slide/[n]`: doa, pretest (pilih jawaban lalu tampilkan kunci + pembahasan), aktivitas dengan pengatur waktu, video, materi (poin muncul satu per satu, catatan guru N), referensi, permainan (+ Art Lab, waktu), instruksi, posttest, doa penutup; panah/klik/remote, layar penuh F | Teruji (browser + axe 0 pelanggaran di 19 slide, desktop dan HP) | Halaman uji sementara dengan data contoh, dihapus setelah uji |
| Tautan slide Canva per pertemuan (dari Claude atau diisi guru); disematkan bila tautan "view"; tautan pendek `canva.link/…` dan `canva.com/d/…` diurai di server, dan bila gagal ditolak dengan pesan (tidak lagi tersimpan diam-diam sebagai tautan yang tak tersemat) | Teruji (unit) | Prompt meminta Claude mencocokkan ulang teks setiap desain dengan JSON sebelum memberi tautan, karena pembuat desain Canva bisa mengubah teks |
| Unduh Canvas: `.imscc` (Canvas Course Export Package: 1 modul; per pertemuan halaman murid + Pretest + Posttest + Panduan guru) dan QTI 1.2 `.zip` (kuis saja); semua tidak dipublikasikan; id stabil sehingga impor ulang memperbarui | Teruji (unit: struktur, XML valid, rujukan manifest) · **Lolos uji manual di Canvas sekolah (3 Des 2026)** · Sebelum tombol unduh tampil daftar periksa: pertemuan yang belum ditempel dan yang slide Canva-nya belum tersemat | Struktur disalin dari importer dan berkas uji `instructure/canvas-lms` (dibaca, tidak dijalankan). Tidak menyertakan `course_settings.xml` agar pengaturan course tidak berubah |
| Terapkan ke Kelas RUPA: materi per pertemuan diisi ringkasan, video, slide Canva, referensi (riwayat untuk murid, tanpa kunci/catatan guru) + kuis latihan pretest/posttest (draf, 5 kesempatan, pembahasan tampil); kuis yang sudah dikerjakan tidak diubah | Teruji (unit isi) · Belum diverifikasi (produksi) | |
| Tautan https di materi kelas bisa diklik | Teruji (tipe/lint) | |

## Tahap A · Keamanan, aksesibilitas, cadangan (Prompt 11) — sebagian

| Butir | Status | Bukti |
| --- | --- | --- |
| Audit RLS otomatis: semua tabel public ber-RLS; anon tanpa hak tulis; anon hanya membaca tabel konten publik terdaftar; semua fungsi security definer ber-search_path kosong | Teruji | `tests/db/keamanan.test.ts` (berjalan tiap CI, otomatis menangkap tabel baru yang lupa RLS) |
| Verifikasi dua langkah (TOTP) untuk pengelola; setelah aktif, kewenangan super admin/admin sekolah hanya berlaku di sesi aal2 (ditegakkan database); halaman /admin meminta kode | Teruji (database) · Belum diverifikasi (produksi) | Migrasi `20261201000008_keamanan.sql`; pemilik perlu mengaktifkan 2FA |
| Header keamanan + Content-Security-Policy | Teruji | Uji browser 26 halaman tanpa pelanggaran CSP |
| Aksesibilitas otomatis (axe-core, WCAG 2.2 A/AA) di ukuran HP: 26 halaman publik/Art Lab | Teruji (otomatis) | `scripts/a11y_audit.py`: 0 pelanggaran setelah 3 perbaikan. Belum diuji dengan pembaca layar sungguhan |
| Pemindaian kerentanan dependensi | Teruji | `npm audit --omit=dev`: 0 (Next 15.5.29, postcss ≥ 8.5.34) |
| Cadangan database mingguan terenkripsi + jaga-aktif proyek | Belum dikonfigurasi | Alur kerja siap; butuh secret dari pemilik (`docs/cadangan-dan-pemulihan.md`). Foto di Storage tidak ikut |
| Uji beban, latihan pemulihan cadangan, uji jaringan lambat | Direncanakan | |

## Tahap B · Laporan, moderasi Galeri, tantangan kreatif (§12) — gerbang database LULUS, uji manual menunggu

Migrasi `20261201000009_moderasi_tantangan.sql`. `tests/db/moderasi.test.ts` 5/5.

| Fitur | Status | Bukti |
| --- | --- | --- |
| Tombol "Laporkan" di setiap karya Galeri (juga tanpa login); alasan: data pribadi anak, hak cipta, tidak pantas, lainnya | Teruji (database) | |
| Laporan data pribadi anak langsung menyembunyikan karya; alasan lain setelah 3 laporan; satu pelapor tidak dihitung dua kali; karya yang tidak tayang tidak bisa dilaporkan | Teruji (database) | |
| Antrean moderasi (guru siswa, admin sekolah, moderator, super admin), tayangkan kembali atau turunkan dengan catatan; pemilik diberi tahu; tercatat di audit | Teruji (database) | Guru kelas lain & siswa ditolak |
| Tantangan kreatif sekolah (guru/admin) dan platform (super admin, tampil di Galeri); siswa diberi tahu; ikut dengan karya non-pribadi; tanpa peringkat | Teruji (database) | |
| Diskusi/komentar publik, blokir pengguna | Tidak dibangun | Sengaja: komentar hanya di lingkar pribadi (guru, wali, pemilik) agar anak tidak berinteraksi dengan orang asing |

## Tahap C · Analitik guru (§8, §11) — teruji unit, uji manual menunggu

| Fitur | Status | Bukti |
| --- | --- | --- |
| Per tugas: jumlah mengumpulkan/terlambat/dinilai, rata-rata, median, rentang, sebaran 5 kelompok, jumlah di bawah KKTP (bisa diatur), kriteria rubrik terlemah | Teruji (unit) · Belum diverifikasi (produksi) | `tests/unit/analytics.test.ts` |
| Butir kuis: % benar dari percobaan pertama, tingkat sulit/sedang/mudah, jawaban salah tersering (petunjuk miskonsepsi) | Teruji (unit) | |
| Kehadiran per bulan (WIB) | Teruji (unit) | |
| Hanya guru kelas & admin sekolah; tanpa label otomatis untuk siswa | Teruji (akses lewat RLS yang sudah diuji) | |

## Tahap D · Warna Nusantara & Explore (§14, Prompt 9) — sebagian

| Fitur | Status | Bukti |
| --- | --- | --- |
| Warna Nusantara (`/nusantara`): entri budaya dengan kategori, asal daerah, isi, sumber utama + sumber lain, kredit gambar; filter kategori | Teruji (database) · Belum diverifikasi (produksi) | `tests/db/nusantara.test.ts` |
| 3 entri awal (Batik, Keris, Wayang) bersumber halaman UNESCO dan daftar Kemendikbud; ringkasan ditulis sendiri | Teruji (database) | Isi perlu ditinjau guru/ahli sebelum dipakai mengajar |
| Migrasi 15: 75 entri lagi, mencakup ke-38 provinsi + 9 entri nasional, 8 kategori (tekstil, seni pertunjukan, kriya, arsitektur, motif, teknik, museum, tokoh); tiap entri punya tautan sumber https dan ringkasan dengan kata-kata sendiri; tanpa foto | Teruji (database) · Belum diverifikasi (produksi) | `tests/db/nusantara.test.ts`. Fakta diambil dari halaman UNESCO, Warisan Budaya Takbenda Kemendikbud, museum, dan situs pemerintah daerah. **Perlu ditinjau guru/ahli** sebelum dipakai mengajar |
| Halaman `/nusantara`: saring per provinsi (dikelompokkan per pulau, dengan jumlah) dan per kategori; hitungan "provinsi terwakili" | Teruji (browser + axe 0 pelanggaran) | |
| Penyunting staf `/admin/pengetahuan`: entri terbit wajib punya tautan sumber https | Teruji (akses database) | |
| Pencarian terpadu `/cari`: pengetahuan & Nusantara, buku, bab, Art Lab, Galeri (hanya karya tayang) | Teruji (database untuk Galeri) | |
| Sumber eksternal (museum, jurnal, ensiklopedia terbuka), AI Explore | Belum dikonfigurasi / Ditunda | Butuh izin & kunci API; AI ditunda |
| Desain Muda, Seni Berdampak sebagai bagian terpisah | Sebagian | Tercakup Art Lab (poster/desain grafis), tantangan kreatif; halaman khusus direncanakan |

## Art Lab · Arena Permainan (4 Des 2026) — teruji otomatis + browser

| Fitur | Status | Bukti |
| --- | --- | --- |
| 7 permainan bawaan (tanpa layanan luar, tanpa akun): Kuis Kilat (poin, bonus kecepatan, beruntun, pilihan tanpa batas waktu), Kartu Memori, Kelompokkan, Urutkan, Teka-teki Silang, Cari Kata, Tebak Motif (gambar SVG buatan sendiri) | Teruji (unit 8 kasus + browser + axe 0 pelanggaran di 35 halaman) | `tests/unit/arena.test.ts`, `src/components/artlab/Arena.tsx` |
| Semua bisa dimainkan dengan papan ketik; skor hanya di perangkat, tanpa papan peringkat | Teruji (axe) | Belum diuji pembaca layar sungguhan |
| Isi soal ditulis sendiri; perlu ditinjau guru | Menunggu tinjauan | Bisa ditambah di `src/lib/artlab/arena.ts` |

## Administrasi Guru · gelombang 5 Jurnal, Administrasi Kelas, Paket Supervisi (4 Des 2026) — teruji otomatis, uji manual menunggu

| Fitur | Status | Bukti |
| --- | --- | --- |
| Jurnal Mengajar per rombel: tanggal dari sesi absensi + TP minggu itu + jumlah hadir/izin/sakit/alpa; tanpa absensi berisi kerangka per minggu efektif | Teruji (unit) | `tests/unit/kelasdoc.test.ts` |
| 6 templat kelas berkop sekolah: jadwal pelajaran, daftar piket, struktur organisasi, denah tempat duduk, buku tamu, catatan kejadian (dengan pengingat memakai inisial) | Teruji (unit) | |
| Satu tombol "Unduh paket lengkap (.zip)": daftar isi + 5 folder (perencanaan, modul & LKPD, asesmen, pelaksanaan & penilaian, administrasi kelas) dan daftar dokumen yang belum lengkap | Teruji (build) · **Belum diverifikasi** (unduhan nyata) | Fungsi server, belum diuji dengan database sungguhan |
| Daftar langkah 7 tahap dengan tanda selesai di halaman kelas administrasi | Teruji (build) | |

## Modul ajar, referensi sekolah, CP, bacaan resmi (3 Des 2026) — teruji otomatis

| Fitur | Status | Bukti |
| --- | --- | --- |
| Susun modul ajar: pilih kelas I–XII (fase A–F ditentukan otomatis, dengan keterangan fase), semester 1/2; isian divalidasi di server | Teruji (unit + build) · Belum diverifikasi (produksi) | `tests/unit/modul.test.ts` |
| Karya akhir bab: 48 pilihan dalam 8 kelompok (dua dimensi, grafis, tekstil, tiga dimensi, kriya, desain, digital, kolaboratif), disaring menurut fase; alat, langkah, rubrik, catatan keselamatan | Teruji (unit) | Isi perlu ditinjau guru |
| TP dari ATP + Prota dokumen sekolah kelas X (10 TP), XI (16), XII (9): satu tombol "Muat TP sekolah" di Administrasi Guru | Teruji (unit + build) | `tests/unit/referensi-sekolah.test.ts`. Elemen CP dikosongkan karena Prota tidak memetakannya |
| CP Fase F diganti rumusan Panduan Guru XII Edisi Revisi 2025 (mengutip 046/H/KR/2025); CP Fase E dari dokumen sekolah (032/H/KR/2024) | Teruji (database) | Keduanya belum ditandai diperiksa; Fase E belum ada rumusan 046 dari sumber resmi |
| Daftar bacaan resmi di `/perpustakaan`: 15 tautan PDF SIBI (SD–SMK) | Teruji (browser + axe) | Unggah PDF penuh lewat Kelola buku dilakukan pemilik |

## Tahap a–d (4 Des 2026) — teruji otomatis

| Fitur | Status | Bukti |
| --- | --- | --- |
| (a) Arena kelas: guru menulis set soal (kuis, memori, kelompokkan, urutkan, kata untuk TTS & cari kata) dalam format teks sederhana; siswa kelas memainkan yang terbit | Teruji (unit + database + browser dengan data uji) · Belum diverifikasi (produksi) | `tests/unit/arena-guru.test.ts`, `tests/db/rls.test.ts` (Arena) |
| (b) Kebijakan privasi diperbarui (draf, mengacu UU PDP Pasal 25 dan 56), panduan guru & siswa, formulir persetujuan wali siap cetak, daftar periksa uji coba | Draf, wajib ditinjau sekolah/konsultan hukum | `/privasi`, `/panduan`, `docs/uji-coba-kelas.md`; kontak data lewat env `KONTAK_DATA_*` |
| (c) Jalur belajar Desain Muda dan Seni Berdampak | Teruji (browser + axe) | Isi pedagogis perlu ditinjau guru |
| (d) Foto berlisensi terbuka untuk entri Nusantara: kolom, tampilan dengan kredit, penyunting staf, batasan database (hanya Commons, wajib pembuat + lisensi + teks alternatif) | Mekanisme teruji (database) · **Foto belum diisi** | Pengisian menunggu izin akses commons.wikimedia.org |

## Perangkat ajar sesuai kelas (4 Des 2026) — teruji otomatis

| Fitur | Status | Bukti |
| --- | --- | --- |
| Impor Modul Ajar sekolah (.docx) → modul ajar RUPA privat milik guru (identitas, tujuan, topik, kerangka, langkah per pertemuan dengan menit, asesmen); LKPD dan paket supervisi ikut | Teruji (unit; dicoba pada 24 modul Seni Rupa X–XII dari dokumen sekolah, semuanya valid) · Belum diverifikasi (produksi) | `tests/unit/impor-modul.test.ts`. Isi modul tidak disimpan di repo publik |
| Usulan elemen CP untuk TP tanpa elemen (dari kata kerja TP), ditandai "usulan RUPA, periksa" | Teruji (unit) | `tests/unit/rapikan.test.ts` |
| JP tiap semester disesuaikan dengan minggu efektif × JP per minggu, perbandingan antar-TP tetap; tombol "Rapikan TP" | Teruji (unit) | Perlu kalender akademik dikonfirmasi |

## Daftar siswa & portofolio PDF (5 Des 2026) — teruji otomatis

| Fitur | Status | Bukti |
| --- | --- | --- |
| Guru menempel daftar siswa (nama + rombel saja, maks. 60, tolak NIS/surel) → setiap siswa mendapat kode pribadi 10 karakter; halaman kartu kode siap cetak; ganti kode / hapus selama belum dipakai | Teruji (unit + database) · Belum diverifikasi (produksi, menunggu migrasi 19) | `tests/unit/daftar-siswa.test.ts`, `tests/db/rls.test.ts` (Daftar siswa) |
| Siswa memakai kode pribadi di Daftar/Gabung → masuk kelas, nama mengikuti daftar; kode tidak bisa dipakai akun kedua; akun guru/admin ditolak | Teruji (database) | `join_with_code` cabang 10 karakter |
| Portofolio PDF: siswa mengunduh dari Jejak Karya; guru/admin mengunduh .zip per kelas (satu PDF per siswa, maks. 3 foto per karya). Isi: judul, tanggal, teknik, bahan, cerita proses, foto, nilai & umpan balik tugas terkait. Diambil lewat sesi pengguna (RLS + Storage) | Teruji (unit) · Belum diverifikasi (produksi) | `tests/unit/portofolio-pdf.test.ts`. Huruf Helvetica: emoji/aksara non-Latin dibuang dari PDF |

## Siap dipakai sungguhan (5 Des 2026)

| Fitur | Status | Bukti |
| --- | --- | --- |
| Sekolah demo diubah menjadi **SMA Alfa Centauri** (bukan demo), kode guru diganti; akun, kelas, karya, dan foto uji dihapus; 12 entri berlabel Demo tidak diterbitkan | Selesai di produksi (SQL Editor, satu transaksi) | Diperiksa: 1 sekolah non-demo, 1 profil, kelas XII-1, 0 karya, 0 entri Demo terbit, bucket `karya` kosong |
| Konten demo lokal tidak lagi dipakai bila database terhubung (halaman entri & entri terkait dari database) | Teruji (typecheck, build) | `src/lib/search/index.ts` |
| Cadangan manual `/cadangan` (guru/admin): semua baris yang boleh dilihat, lewat RLS, satu JSON per tabel | Teruji (unit) · uji produksi setelah merge | `tests/unit/stream.test.ts` |
| Unduhan besar (paket .zip, portofolio) dialirkan agar tidak terkena batas respons Vercel 4,5 MB | Teruji (unit) | `src/lib/http/stream.ts` |
| Ping `/api/sehat` dua kali seminggu (GitHub Actions) agar Supabase gratis tidak dijeda | Menunggu merge | `.github/workflows/jaga-supabase.yml` |
| Kebijakan privasi & formulir wali: teks uji coba diganti pemakaian sekolah | **Menunggu persetujuan tertulis sekolah** | `/privasi`, `/panduan/persetujuan-wali` |

## Siswa tanpa email & rekap pengunjung (6 Des 2026) — teruji otomatis

| Fitur | Status | Bukti |
| --- | --- | --- |
| Guru membuat kode per absen (XII1-01 …) dengan PIN 4 angka acak; nama asli siswa tidak disimpan (nama tampilan = kode); kartu kode + PIN siap cetak | Teruji (database) · uji produksi setelah migrasi 20 | `tests/db/rls.test.ts` (Login siswa kode + PIN) |
| Siswa masuk di `/masuk-siswa` tanpa email: kode + PIN ditukar akun buatan (rahasia 32 karakter, tabel tanpa akses langsung); 5 kali salah → terkunci 15 menit; PIN baru dari guru membuka kunci tanpa mengubah akun | Teruji (database) | `masuk_siswa`, `klaim_kode_siswa` |
| Rekap pengunjung umum (tidak masuk) per hari & bagian, anonim; hanya super admin membaca di `/admin/kunjungan` | Teruji (unit + database) | `tests/unit/kunjungan.test.ts` |

## Guru tamu, Bank Soal, Pembuat LKPD (9 Des 2026) — teruji otomatis

| Fitur | Status | Bukti |
| --- | --- | --- |
| Guru dari sekolah lain mengajukan akun di `/guru-tamu` (tanpa login, jebakan bot, batas antrean); notifikasi ke super admin; `/admin/guru-tamu` menyetujui → kode 8 karakter sekali pakai; guru memasukkan kode di Daftar/Gabung. Guru tamu bukan anggota sekolah: tanpa kelas, foto, pameran | Teruji (database) · uji produksi setelah migrasi 21 | `tests/db/rls.test.ts` (Guru tamu dan Bank Soal) |
| Bank Soal per bab: format `rupa_banksoal` (PG A–E, PG kompleks, menjodohkan, mengurutkan, uraian; stimulus teks/tabel/gambar SVG; level 1–3, C2–C6; halaman sumber), pemeriksa ketentuan 30–50 soal, 30/50/20, 70/30; impor super admin, terbit/draf; unduh kisi-kisi guru/siswa, naskah, kunci & pembahasan (Word) | Teruji (unit + database) · konten: Kelas 1 Bab I (30 soal) | `src/lib/banksoal/`, pilot ditinjau guru |
| Pembuat LKPD (Word): identitas, tujuan, petunjuk, langkah, tabel pengamatan, refleksi, rubrik; template RUPA dari TP bab, dapat diubah | Teruji (unit) | `tests/unit/lkpd.test.ts` |

## Fase 6a · Ruang Pameran 3D: pengajuan, kurasi, daftar hadir (11 Des 2026) — gerbang database LULUS, uji produksi menunggu migrasi 22

Migrasi `20261211000022_pameran_3d.sql`. `tests/db/rls.test.ts` (Pameran 3D): **6/6 lulus** (total `test:db` 147 lulus, 6 dilewati). `tests/unit/pameran.test.ts`: 3/3.

| Fitur | Status | Bukti |
| --- | --- | --- |
| Guru/umum (akun non-siswa) menyusun pengajuan di `/pameran/ajukan`: judul, tema, pengaju, HP, pernyataan izin; karya 2D/3D dengan judul, seniman (nama panggilan untuk anak), konsep, jenis, media, tahun, ukuran asli (cm), foto (2D: 1; 3D: ≤6 sisi), model .glb opsional ≤15 MB | Teruji (database) · Belum diverifikasi (produksi) | Siswa & anon ditolak; status selalu mulai `draf`; alamat berkas hanya dari folder pameran itu |
| Minimal 20 karya + pernyataan izin untuk mengajukan; maksimal 80. Setelah diajukan pengaju tidak bisa mengubah/menambah/menghapus karya kecuali dikembalikan untuk revisi | Teruji (database) | `ajukan_pameran_3d`, pemicu `pameran_3d_karya_guard` |
| Foto diperkecil di browser (sisi terpanjang 2400 px, JPEG 0,86, ≤3 MB, tanpa EXIF); wadah privat `pameran3d` (15 MB, jpg/png/webp/glb); .glb diperiksa kepala berkasnya (glTF 2.0) | Teruji (unit) · Belum diverifikasi (produksi) | `tests/unit/pameran.test.ts` |
| Kurator: super admin + guru tunjukan lewat email (akun harus guru/admin sekolah); hanya super admin menunjuk/mencabut. `/admin/pameran`: antrean, teks kuratorial (≥50 huruf), jadwal WIB, setujui / revisi / tolak / turunkan; notifikasi ke kurator & pengaju | Teruji (database) | Kurator yang dicabut langsung kehilangan akses |
| Tampil umum sejak waktu mulai; setelah selesai menjadi arsip yang tetap bisa dibuka; tabel tidak terbaca langsung oleh anon, hanya lewat `pameran_3d_daftar` / `pameran_3d_buka` (tanpa HP pengaju) | Teruji (database) | Ruang 3D dan halaman `/pameran` menyusul (Fase 6b, 6d) |
| Karya siswa RUPA hanya lewat Jejak Karya yang lolos 3 syarat, dimasukkan guru/admin siswa itu; tampil dengan nama samaran; hilang otomatis bila karya tak lagi publik | Teruji (database) | Judul & nama dari Jejak Karya, nama asli tidak pernah disalin |
| Daftar hadir sebelum masuk: siswa = nama panggilan + sekolah + kelas (tanpa HP, UU 27/2022 Ps. 25); guru = + sekolah + HP; umum = + domisili + HP. Hanya kurator membaca; pengaju hanya jumlah; HP terhapus 90 hari setelah diisi; batas 5.000/hari/pameran | Teruji (database) | `isi_hadir_pameran_3d`, `rekap_hadir_pameran_3d` |

## Risiko tersisa

- Paket gratis: tanpa backup otomatis (diganti cadangan manual `/cadangan`). Data siswa sungguhan baru dimasukkan setelah sekolah menyetujui kebijakan privasi secara tertulis.
- Login belum diuji terhadap Supabase sungguhan; uji manual begitu proyek Supabase dibuat.
- Belum ada penanggung jawab teknis untuk pembaruan keamanan dependensi.
- Isi buku Kementerian dibuka untuk umum tanpa izin tertulis penerbitan ulang: disarankan meminta izin ke Pusat Perbukuan dan meninjaunya bersama konsultan hukum.
- Dua buku (SD IV, SMA XII) butuh koreksi struktur bab manual sebelum siap.
- Pendaftaran mandiri dibuka untuk alur kode: siapa pun bisa membuat akun, tetapi akun tanpa kode tidak punya akses selain konten publik. Konfirmasi email dimatikan (batas email gratis Supabase ±2/jam), jadi alamat email tidak terverifikasi. Tinjau sebelum data nyata.
- Foto karya disimpan di Supabase Storage gratis (1 GB). Belum ada pembersihan otomatis.
- Galeri publik menampilkan karya anak (dengan persetujuan wali). Sebelum dipakai siswa sungguhan: tinjau kebijakan privasi, formulir persetujuan tertulis sekolah, dan prosedur penurunan karya (UU PDP, perlindungan anak).
- Kode wali dibuat guru tanpa verifikasi identitas orang tua: guru wajib menyerahkan langsung kepada orang tua yang benar.
- Kartu kode siswa: siapa pun yang memegang kartu bisa memakai kodenya sekali. Guru wajib membagikan langsung, dan mengganti kode bila kartu hilang. Unduhan .zip kelas besar bisa lambat di paket gratis Vercel (batas 60 detik).
- Login siswa memakai PIN 4 angka (10.000 kemungkinan): dilindungi kunci 15 menit setelah 5 kali salah, tetapi siapa pun yang tahu kode bisa mengunci kode itu sementara. Guru membuka dengan PIN baru.
- Banyak siswa masuk bersamaan dari satu jaringan sekolah bisa terkena batas login Supabase per alamat IP; batas itu perlu dinaikkan di pengaturan Auth.
- Bank Soal disusun dengan bantuan AI dari buku sumber; setiap butir mencantumkan halaman, tetapi tetap perlu ditelaah guru sebelum dipakai untuk penilaian.
- Administrasi Guru (CP/ATP/Prota) belum tersedia untuk guru tamu karena terikat Data Kelas sekolah.
