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
