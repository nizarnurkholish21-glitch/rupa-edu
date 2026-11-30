# Cadangan dan pemulihan

Paket gratis Supabase **tidak** menyertakan cadangan otomatis dan menjeda proyek yang tidak aktif ±7 hari. Repo ini punya alur kerja GitHub Actions **"Cadangan & jaga-aktif"** (`.github/workflows/backup.yml`):

- **Jaga-aktif** tiap 3 hari: satu permintaan baca ke API publik agar proyek tidak dijeda.
- **Cadangan** tiap Minggu 02.17 WIB: `pg_dump` skema `public`, `auth`, `storage` (metadata), dienkripsi AES-256, disimpan sebagai *artifact* selama 35 hari.

Repo ini publik, jadi cadangan **selalu dienkripsi**. Tanpa kata sandi cadangan, berkasnya tidak bisa dibuka.

## Yang tidak ikut tercadang

Berkas foto di Supabase Storage (foto tugas dan Jejak Karya). Yang tercadang hanya datanya (alamat foto). Unduh foto penting secara berkala dari dasbor Supabase → Storage bila diperlukan.

## Menyiapkan (sekali saja, oleh pemilik)

1. Supabase → **Project Settings → Database → Connection string → Session pooler**. Salin URI (port 5432), ganti `[YOUR-PASSWORD]` dengan kata sandi database. **Jangan kirim ke siapa pun, termasuk ke Claude.**
2. GitHub repo → **Settings → Secrets and variables → Actions**:
   - tab **Secrets** → *New repository secret*: `SUPABASE_DB_URL` = URI tadi; `BACKUP_PASSPHRASE` = kata sandi panjang baru (catat di tempat aman, mis. pengelola kata sandi).
   - tab **Variables** → *New repository variable*: `SUPABASE_URL` = alamat proyek; `SUPABASE_ANON_KEY` = publishable key (sama dengan di Vercel).
3. Tab **Actions → Cadangan & jaga-aktif → Run workflow** untuk mencoba. Hasil hijau = berhasil; berkas ada di bagian *Artifacts*.

## Memulihkan (latihan atau darurat)

1. Unduh artifact, ekstrak, lalu dekripsi: `gpg -d rupa-edu-YYYYMMDD.dump.gpg > cadangan.dump` (masukkan BACKUP_PASSPHRASE).
2. Buat proyek Supabase baru (atau gunakan proyek uji), jalankan `supabase/setup-lengkap.sql` hanya bila memulihkan ke proyek kosong tanpa data.
3. Pulihkan data: `pg_restore --no-owner --no-privileges --data-only -d "<URI proyek tujuan>" cadangan.dump`.
4. Periksa: masuk sebagai super admin, buka Perpustakaan, Kelas, Jejak Karya.

Latih pemulihan ke proyek uji minimal sekali per semester; catat tanggalnya di `docs/status-fitur.md`.
