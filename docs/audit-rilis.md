# Audit rilis RUPA EDU (Prompt 12) — 1 Desember 2026

Matriks persyaratan Master Prompt dibandingkan dengan implementasi dan bukti. Status yang dipakai:
**Selesai** (berfungsi dan teruji, termasuk uji manual di produksi) · **Teruji otomatis** (tes lulus, uji manual menunggu) · **Sebagian** · **Belum dikonfigurasi** (butuh kunci/kredensial) · **Ditunda** (keputusan pemilik) · **Butuh tinjauan hukum** · **Belum dibangun**.

Hasil tes saat audit: `npm test` 121 lulus; `npm run test:db` 120 lulus, 6 dilewati (butuh berkas PDF buku asli yang tidak disimpan di repo); lint 0; typecheck 0; build lulus; `check:secrets` bersih; `npm audit --omit=dev` 0 kerentanan; audit aksesibilitas otomatis (axe, WCAG 2.2 AA) 26 halaman 0 pelanggaran. CI GitHub hijau.

## Matriks per prompt eksekusi

| Prompt | Persyaratan | Status | Bukti / catatan |
| --- | --- | --- | --- |
| 1 Fondasi | Design system, shell responsif, halaman publik, autentikasi, RBAC, batas sekolah (tenant), migrasi, data demo berlabel, log audit | Selesai | `tests/db/rls.test.ts`, `keamanan.test.ts` (semua tabel ber-RLS, otomatis tiap CI) |
| 2 LMS | Kelas, pendaftaran berkode, modul pekanan, materi, tugas berubrik, pengumpulan foto, kuis, buku nilai, kalender, pengumuman, dasbor guru/siswa | Selesai | `lms.test.ts` + uji manual produksi 30 Nov |
| 3 Perpustakaan PDF | Unggah aman, metadata, pembaca, ekstraksi bab/halaman, tinjauan, indeks, pencarian, akses, status | Sebagian | 22 buku diproses di browser; OCR untuk PDF hasil pindai dan pencarian semantik (embedding) belum ada. Izin tertulis Pusat Perbukuan belum ada |
| 4 AI & kuis | Adapter, RAG bersitasi, tutor, ringkasan, glosarium, generator kuis, evaluasi | Ditunda | Keputusan pemilik (biaya). Kuis buatan guru: Selesai. Generator kuis: tidak dibangun (keputusan 17) |
| 5 Lesson Studio | Modul ajar pekanan, LKPD, rubrik, asesmen, diferensiasi, refleksi, remedial/pengayaan, sunting, kirim ke LMS, ekspor | Teruji otomatis | Tanpa AI: kerangka + templat, Word, "Salin untuk Claude" (Canvas). `modul.test.ts` |
| 6 Art Lab & Play | Simulasi warna, komposisi, perspektif, tipografi, desain grafis, pola, permainan; instruksi, umpan balik, progres, jenjang | Selesai (17 lab) | Tes unit artlab ×3, uji browser & aksesibilitas. Progres hanya di perangkat |
| 7 Absensi, pengingat, analitik | QR dinamis, koreksi guru beraudit, rekap, pusat notifikasi, pengingat, analitik nilai; tanpa keputusan otomatis | Teruji otomatis | `absensi.test.ts`, `analytics.test.ts`. Email/WA: Belum dikonfigurasi. Umpan balik AI: Ditunda |
| 8 Portofolio, galeri, budaya, komunitas | Portofolio proses, kurasi, galeri berprivasi, ensiklopedia bersumber, proyek sosial, moderasi | Teruji otomatis | `jejak.test.ts`, `moderasi.test.ts`, `nusantara.test.ts`. Komentar publik sengaja tidak dibuka (keputusan 27). Proyek sosial: lewat tantangan kreatif |
| 9 Pencarian publik & AI Explore | Adapter, registri sumber, indeks legal, hybrid, filter, saran ejaan, jawaban AI bersitasi | Sebagian | Pencarian koleksi sendiri (teks penuh + salah ketik), buku, bab, Art Lab, Galeri. Sumber eksternal: Belum dikonfigurasi. AI: Ditunda. Tidak diklaim setara mesin pencari umum |
| 10 Marketplace | Listing, penjual, lisensi, keranjang, pesanan, pembayaran sandbox, persetujuan wali/sekolah | Butuh tinjauan hukum | Sengaja tidak dibangun. Pameran non-transaksional sudah ada (Galeri, pameran) |
| 11 Keamanan, aksesibilitas, kinerja | Threat model, audit RBAC, isolasi sekolah, privasi, pemindaian dependensi, WCAG 2.2 AA, HP, jaringan lambat, uji beban, latihan pemulihan | Sebagian | Otomatis: RBAC/RLS, dependensi, axe, CSP, 2FA pengelola. Belum: pembaca layar manual, uji beban, uji jaringan lambat, latihan pemulihan, threat model tertulis |
| 12 Audit rilis | Matriks ini, tes otomatis, e2e, monitoring, rollback, checklist | Sebagian | Tes e2e otomatis di browser belum di CI (uji browser manual/skrip lokal). Monitoring: Vercel/Supabase bawaan |

## Modul visi yang belum dibangun

Knowledge Atlas/Graph, Time Machine, Knowledge Frontier, Future Horizons, AI Knowledge Companion, Virtual Lab non-seni, Creation & Research Studio, Personal Knowledge Journey, multibahasa (antarmuka baru Bahasa Indonesia). Semuanya butuh sumber data berizin dan/atau AI; dicatat sebagai rencana, bukan janji.

## Daftar layanan eksternal dan kredensial

| Layanan | Untuk | Biaya saat ini | Status |
| --- | --- | --- | --- |
| Vercel Hobby | Hosting web | Gratis | Aktif |
| Supabase Free | Database, login, penyimpanan foto | Gratis (tanpa cadangan bawaan; dijeda bila tak aktif ±7 hari) | Aktif |
| GitHub Actions | CI, cadangan mingguan, jaga-aktif | Gratis (repo publik) | Cadangan: Belum dikonfigurasi (secret pemilik) |
| API Claude | AI tutor, Lesson Studio, umpan balik | Berbayar per pemakaian | Ditunda |
| Email/WhatsApp resmi | Pengingat di luar aplikasi | Berbayar/berizin | Belum dikonfigurasi |
| Payment gateway | Marketplace | Berbayar + KYC | Butuh tinjauan hukum |

## Daftar periksa sebelum dipakai siswa sungguhan

- [ ] Semua migrasi dijalankan dan semua fitur diuji manual (panduan D3–D5).
- [ ] 2FA aktif di semua akun super admin & admin sekolah.
- [ ] Cadangan mingguan berjalan dan **latihan pemulihan** sekali ke proyek uji.
- [ ] Kebijakan privasi & formulir persetujuan wali tertulis (UU PDP No. 27/2022), disetujui sekolah.
- [ ] Keputusan status proyek (pribadi atau resmi Yayasan) dan perjanjian pemrosesan data dengan sekolah.
- [ ] Izin tertulis Pusat Perbukuan untuk pemuatan isi buku.
- [ ] Tinjau ulang paket gratis: kapasitas penyimpanan 1 GB foto, jeda proyek; pertimbangkan Supabase Pro bila data nyata.
- [ ] Uji dengan pembaca layar (TalkBack/NVDA) dan HP kelas menengah di jaringan lambat.
- [ ] Prosedur penurunan karya & kontak pengaduan dicantumkan di halaman Privasi.

## Rencana mundur (rollback)

- Kode: Vercel → Deployments → pilih deploy sebelumnya → *Promote to Production* (instan).
- Database: migrasi bersifat tambahan; bila perlu, pulihkan cadangan ke proyek baru (`docs/cadangan-dan-pemulihan.md`) lalu arahkan variabel Vercel ke proyek itu.

---

# Audit akhir — 3 Desember 2026 (tampilan baru + Administrasi Guru gelombang 2–4)

Diperiksa ulang tanpa menganggap pekerjaan sebelumnya benar. Lingkungan: build produksi lokal (`next start`), Chrome headless, tanpa kunci Supabase (halaman berakun menampilkan "belum dikonfigurasi"; isinya diuji lewat tes unit dan tes database, bukan lewat browser).

| Pemeriksaan | Hasil terverifikasi |
| --- | --- |
| Lint, typecheck, build, `check:secrets` | Lulus (0 galat, 0 peringatan, tidak ada rahasia di bundle klien) |
| Tes unit / tes database | 164 lulus / 129 lulus, 6 dilewati (butuh PDF buku asli) |
| `npm audit` (termasuk dev) | 0 kerentanan (sebelumnya 4: vitest/tinypool kritis, cross-spawn sedang; vitest dinaikkan ke 4.1.12) |
| Tautan internal (39 halaman ditelusuri) | 0 tautan rusak (sebelumnya `/pengetahuan` 404 → kini dialihkan ke `/cari`) |
| Gulir horizontal di 390 / 820 / 1440 px | 0 halaman |
| Galat konsol / CSP | 0 |
| axe WCAG 2.2 AA + best practice, tema terang & gelap, 390 & 1440 px, gerak dikurangi | 0 pelanggaran (sebelumnya: id bagian Art Lab berisi spasi sehingga `aria-labelledby` rusak; urutan judul Lab Warna) |
| Kinerja (HP disimulasikan: CPU 4× lebih lambat, jaringan ~1,6 Mbps) | LCP beranda 1,3 dtk (sebelum perbaikan 2,6), halaman lain 0,6–0,7 dtk; CLS 0 di 5 halaman; JS ±107–120 KB, CSS 5 KB |
| SEO | `sitemap.xml` (8 halaman + 17 lab), `robots.txt` (halaman berakun tidak diindeks), `metadataBase`, Open Graph, deskripsi per halaman publik |
| Header keamanan | CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy aktif di semua rute termasuk sitemap |

Perbaikan yang dilakukan dalam audit ini: menu navigasi HP (sebelumnya tautan utama tersembunyi di layar kecil), padding bagian beranda di HP, konten layar pertama tampil lewat CSS (tidak menunggu JavaScript), huruf judul dimuat lebih awal, kotak cari HP.

**Belum diverifikasi** (jujur): skor Google Lighthouse (pemasangan alat Lighthouse ditolak lingkungan kerja; angka di atas diukur langsung lewat Performance API); tampilan halaman berakun (Ruang saya bergaya dasbor, Data Kelas) di browser dengan akun sungguhan; impor QTI bank soal ke Canvas sungguhan; unggah CSV Canvas sungguhan. `script-src 'unsafe-inline'` masih dipakai (Next.js tanpa nonce) — risiko XSS dikendalikan oleh sanitasi dan React, tetapi CSP berbasis nonce lebih kuat.
