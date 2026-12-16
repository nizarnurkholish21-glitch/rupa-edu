# Panduan setup gratis (untuk non-developer)

Panduan ini membawa RUPA EDU online dengan layanan gratis. Tidak perlu memasang apa pun di komputer. Waktu: sekitar 30–45 menit.

> Tampilan situs Vercel dan Supabase bisa berubah sedikit dari waktu ke waktu. Jika nama tombol berbeda, cari menu dengan arti yang sama.

## Bagian A — Situs online di Vercel (tanpa database)

Hasil: situs bisa dibuka dari mana saja; pencarian berjalan dengan 12 artikel demo; login menampilkan "belum dikonfigurasi".

1. Buka https://vercel.com dan pilih **Sign Up** → **Continue with GitHub**. Pilih paket **Hobby** (gratis).
2. Klik **Add New… → Project**, lalu **Import** repositori `rupa-edu`. Jika repositori tidak muncul, klik *Adjust GitHub App Permissions* dan beri akses ke `rupa-edu`.
3. Framework akan terdeteksi otomatis sebagai **Next.js**. Jangan ubah pengaturan build.
4. Klik **Deploy**. Tunggu 1–3 menit sampai muncul tautan seperti `rupa-edu-xxxx.vercel.app`.
5. Buka tautan itu. Coba cari "warna komplementer" dan "batik".

Setiap kali kode baru masuk ke cabang `main` di GitHub, Vercel memperbarui situs secara otomatis.

## Bagian B — Database & login di Supabase

Hasil: login aktif, peran (siswa/guru/wali/admin) bekerja, aturan privasi ditegakkan database.

### B1. Buat proyek

1. Buka https://supabase.com → **Start your project** → masuk dengan GitHub.
2. **New project**. Isi:
   - Name: `rupa-edu`
   - Database Password: klik *Generate*, lalu **simpan di pengelola kata sandi** (jangan dikirim lewat chat).
   - Region: pilih **Southeast Asia (Singapore)** agar cepat dari Indonesia.
   - Plan: **Free**.
3. Tunggu sampai proyek siap (±2 menit).

### B2. Buat tabel dan aturan akses (sekali salin-tempel)

1. Di GitHub, buka berkas **`supabase/setup-lengkap.sql`**, lalu klik tombol **Copy raw file** (ikon dua kotak di kanan atas isi berkas).
2. Di Supabase, buka **SQL Editor** (ikon `>_` di menu kiri) → **New query**.
3. Klik area kosong, tekan **Ctrl+V** (Mac: Cmd+V), lalu klik **Run** (kanan bawah).
4. Harus muncul **"Success. No rows returned"**. Jika muncul peringatan tentang *destructive operation*, klik **Run this query**.

Berkas ini berisi semua tabel, aturan privasi, perpustakaan, dan 12 artikel demo. Jalankan **hanya sekali** di proyek yang masih kosong.

### B3. Pengaturan pendaftaran (untuk fitur Kelas)

Guru dan siswa mendaftar sendiri **dengan kode** (kode guru dari admin, kode kelas dari guru). Akun tanpa kode hanya bisa melihat konten publik.

1. **Authentication → Sign In / Providers**.
2. Nyalakan **Allow new users to sign up**.
3. Matikan **Confirm email** (layanan email gratis Supabase hanya mengirim beberapa email per jam), lalu **Save**.
4. Pastikan provider **Email** aktif.

### B4. Hubungkan ke Vercel

1. Di Supabase: **Project Settings → API** (atau *Data API*). Salin:
   - **Project URL**
   - **anon public** key
2. Di Vercel: buka proyek `rupa-edu` → **Settings → Environment Variables**. Tambahkan:
   - `NEXT_PUBLIC_SUPABASE_URL` = Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = anon public key
3. **Deployments** → titik tiga pada deployment teratas → **Redeploy**.
4. Buka `/status` di situs Anda: Supabase harus berstatus **Terhubung**.

> **Jangan** memasukkan *service_role key* ke Vercel. Kunci itu bisa melewati semua aturan privasi dan hanya dipakai untuk skrip akun demo.

## Bagian C — Jadikan akun Anda super admin

Akun pertama dibuat dari dashboard Supabase, lalu diberi peran super admin agar bisa mengunggah buku dan mengatur sekolah.

1. Supabase → **Authentication → Users → Add user → Create new user**. Isi email Anda dan kata sandi yang kuat; centang *Auto Confirm User*.
2. Buka **SQL Editor → New query**, tempel perintah berikut, ganti email-nya, lalu **Run**:

   ```sql
   insert into public.memberships (user_id, role)
   select id, 'super_admin' from auth.users where email = 'email-anda@contoh.com';
   ```

3. Masuk di situs Anda (`/masuk`). Menu **Perpustakaan → Kelola buku** sekarang tersedia.

## Bagian D — Memasukkan buku

Ikuti [panduan perpustakaan](perpustakaan.md): unggah tiap buku di **Kelola buku → Unggah buku**, tinjau bab, pilih sekolah, lalu tandai siap. Untuk mencoba sebagai guru/siswa, buat dulu sekolah demo (Bagian E).

## Bagian D2 — Memperbarui database (proyek yang sudah berjalan)

Jika `setup-lengkap.sql` sudah pernah dijalankan, **jangan** menjalankannya lagi. Jalankan hanya migrasi baru:

| Tanggal | Berkas | Isi |
| --- | --- | --- |
| 30 Nov 2026 | `supabase/migrations/20261130000004_lms.sql` | Fitur Kelas: sekolah, kode, modul, tugas, foto karya, nilai, kuis |
| 30 Nov 2026 | `supabase/migrations/20261130000005_jejak_karya.sql` | Jejak Karya: kode wali, portofolio, kurasi, persetujuan wali, pameran, Galeri |
| 30 Nov 2026 | `supabase/migrations/20261130000006_absensi_notifikasi.sql` | Absensi (kode/QR berganti), notifikasi, pengingat |
| 30 Nov 2026 | `supabase/migrations/20261130000007_modul_ajar.sql` | Modul ajar per bab |
| 1 Des 2026 | `supabase/migrations/20261201000008_keamanan.sql` | Verifikasi dua langkah untuk pengelola |
| 1 Des 2026 | `supabase/migrations/20261201000009_moderasi_tantangan.sql` | Laporan & moderasi Galeri, tantangan kreatif |
| 1 Des 2026 | `supabase/migrations/20261201000010_nusantara.sql` | Warna Nusantara + pencarian Galeri |
| 1 Des 2026 | `supabase/migrations/20261201000011_paket_claude.sql` | Paket Claude → Canvas (kolom paket di modul ajar) |
| 2 Des 2026 | `supabase/migrations/20261202000012_administrasi_guru.sql` | Administrasi Guru: akses per sekolah, kop, kalender, CP, Data Kelas |
| 2 Des 2026 | `supabase/migrations/20261202000013_kop_cp.sql` | Kop mengikuti contoh sekolah (akreditasi, warna) + CP Fase F Seni Rupa |
| 3 Des 2026 | `supabase/migrations/20261203000014_asesmen_nilai.sql` | Bank soal (harian, sumatif, STS, SAS), nilai dari Canvas, dan tautan rombel ke kelas RUPA |
| 4 Des 2026 | `supabase/migrations/20261204000015_nusantara_isi.sql` | Isi Warna Nusantara: 75 entri dari 38 provinsi + nasional (aman dijalankan meski migrasi 10 terlewat) |
| 3 Des 2026 | `supabase/migrations/20261204000016_cp_fase_e_f.sql` | CP Seni Rupa Fase E (dokumen sekolah) dan Fase F (Panduan Guru XII Edisi Revisi 2025, mengutip 046/H/KR/2025) |
| 4 Des 2026 | `supabase/migrations/20261204000017_arena_kelas.sql` | Arena kelas: set soal buatan guru |
| 4 Des 2026 | `supabase/migrations/20261204000018_gambar_berlisensi.sql` | Kolom foto berlisensi terbuka (Wikimedia Commons) untuk entri Nusantara |
| 5 Des 2026 | `supabase/migrations/20261205000019_daftar_siswa.sql` | Daftar siswa berkode pribadi (kartu kode): siswa bergabung ke kelas dengan kode 10 karakter |
| 9 Des 2026 | `supabase/migrations/20261209000021_guru_tamu_bank_soal.sql` | Akun guru tamu (permintaan → persetujuan → kode) dan Bank Soal per bab |
| 6 Des 2026 | `supabase/migrations/20261206000020_masuk_siswa_kunjungan.sql` | Login siswa dengan kode + PIN 4 angka tanpa email (nama asli tidak disimpan); rekap pengunjung umum anonim |
| 11 Des 2026 | `supabase/migrations/20261211000022_pameran_3d.sql` | Ruang Pameran 3D (Fase 6a): pengajuan pameran oleh guru/umum, kurator tunjukan lewat email, jadwal & arsip, daftar hadir pengunjung, wadah berkas `pameran3d` |

Jalankan berurutan dari atas; masing-masing hanya sekali.

Caranya sama dengan B2: buka berkasnya di GitHub → **Copy raw file** → Supabase **SQL Editor → New query** → tempel → **Run**.

## Bagian D3 — Mencoba fitur Kelas

1. Masuk sebagai super admin → **Ruang saya → Kelola sekolah dan kode guru** → buat "Sekolah Demo". Salin **kode guru**.
2. Di jendela penyamaran (incognito), buka `/daftar`, daftar dengan email guru uji dan kode guru → buat kelas di **Kelas** → salin **kode kelas** di tab **Anggota**.
3. Di jendela penyamaran lain, daftar sebagai siswa uji dengan kode kelas.
4. Guru: buat tugas dan terbitkan. Siswa: unggah foto + teks. Guru: nilai dengan rubrik. Siswa: lihat nilai.

Gunakan nama dan email uji saja, jangan data siswa sungguhan.

## Bagian D4 — Mencoba Jejak Karya dan Galeri

1. Guru: kelas → tab **Anggota** → **Buat kode wali** di baris Siswa Uji. Catat kodenya.
2. Daftar akun ketiga (mis. `nama+wali@gmail.com`) di `/daftar` dengan kode wali itu.
3. Siswa: buka tugas yang sudah dikumpulkan → **Simpan ke Jejak Karya** → lengkapi → pilih **Publik (galeri)** → simpan.
4. Guru: **Karya → Antrean kurasi** → buka karya → **Layak tampil** → simpan.
5. Wali: **Karya** → buka karya anak → **Saya setuju**. Karya muncul di `/galeri` (coba buka di jendela tanpa login).

## Bagian D5 — Mencoba absensi

1. Guru (laptop): kelas → tab **Absensi** → **Buka sesi dan tampilkan kode**. Layar menampilkan QR dan 6 angka.
2. Siswa (HP): pindai QR dengan kamera, lalu tekan **Saya hadir**. Atau buka kelas → Absensi → ketik kodenya.
3. Guru: koreksi status bila perlu (izin/sakit), lalu **Tutup**. Rekap dan **Unduh CSV** ada di tab Absensi.

## Bagian E — Akun demo lewat skrip (opsional)

Skrip `scripts/seed-demo-users.mjs` membuat satu sekolah demo beserta admin, guru, dua siswa, dan satu wali. Skrip ini perlu dijalankan oleh seseorang yang bisa memakai terminal (Node.js 20+). Jika belum ada, minta bantuan saya di sesi berikutnya atau mitra teknis Anda.

```bash
npm ci
NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... DEMO_PASSWORD='minimal-12-karakter' npm run seed:demo-users
```

Lalu login di `/masuk` dengan `guru@demo.rupa.edu`, `siswa1@demo.rupa.edu`, dan seterusnya.

## Yang perlu diingat soal paket gratis

| Layanan | Batas yang relevan |
| --- | --- |
| Vercel Hobby | Hanya untuk pemakaian pribadi/non-komersial ([kebijakan](https://vercel.com/docs/platform/fair-use-policy)) |
| Supabase Free | Database 500 MB, proyek dijeda setelah 1 minggu tidak aktif, tanpa backup otomatis ([harga](https://supabase.com/pricing)) |

Jika proyek Supabase dijeda, buka dashboard Supabase dan klik **Restore**. Sebelum ada data siswa sungguhan atau transaksi, tinjau ulang paket bersama mitra teknis dan konsultan hukum.

## Kontak penanggung jawab data (untuk uji coba)

Di Vercel → Project → Settings → Environment Variables, tambahkan `KONTAK_DATA_NAMA` (nama Anda) dan `KONTAK_DATA_EMAIL` (surel Anda), lalu Redeploy. Keduanya tampil di `/privasi` dan formulir persetujuan wali. Bila kosong, halaman menampilkan "belum dikonfigurasi". Daftar periksa uji coba lengkap ada di `docs/uji-coba-kelas.md`.
