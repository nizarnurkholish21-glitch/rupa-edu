# Daftar periksa uji coba satu kelas

Draf 4 Desember 2026. Dipakai sebelum data siswa sungguhan masuk ke RUPA EDU. Centang setiap butir; butir yang belum bisa dicentang adalah penghalang uji coba.

## A. Persetujuan dan dokumen (sebelum)

- [ ] Kepala sekolah/yayasan menyetujui uji coba secara tertulis: kelas mana, guru siapa, tanggal mulai dan selesai.
- [ ] Kebijakan privasi (`/privasi`) ditinjau sekolah, sebaiknya juga konsultan hukum. Bagian bertanda "usulan" (masa simpan, lokasi server, tanpa cadangan) sudah disetujui atau diubah.
- [ ] Kontak penanggung jawab data diisi: environment variable `KONTAK_DATA_NAMA` dan `KONTAK_DATA_EMAIL` di Vercel (lalu redeploy). Halaman tidak lagi menampilkan "belum dikonfigurasi".
- [ ] Formulir persetujuan wali (`/panduan/persetujuan-wali`) dilengkapi: nama sekolah, tanggal uji coba, kota, dan dua kalimat bertanda `[ ]` yang merupakan komitmen sekolah.
- [ ] Formulir dibagikan, dan **setiap** siswa peserta sudah menyerahkan formulir bertanda tangan "menyetujui". Siswa yang tidak setuju mendapat kegiatan pengganti.
- [ ] Lembar persetujuan disimpan sekolah di tempat terkunci; daftar siswa yang setuju dicatat guru.

## B. Teknis (sebelum)

- [ ] Semua migrasi sampai yang terbaru sudah dijalankan di Supabase (lihat `docs/panduan-setup-gratis.md`).
- [ ] Akun super admin, admin sekolah, dan guru memakai verifikasi dua langkah.
- [ ] Sekolah uji coba dibuat dengan `is_demo = false`; data demo dipisahkan.
- [ ] Ekspor manual cadangan database dilakukan dan disimpan (paket gratis tidak punya cadangan otomatis; lihat `docs/cadangan-dan-pemulihan.md`).
- [ ] Guru mencoba alur lengkap dengan akun uji: buat kelas → siswa uji bergabung → absensi → tugas → nilai → kode wali → wali melihat nilai.
- [ ] Kapasitas: jumlah siswa × perkiraan foto per tugas masih jauh di bawah batas penyimpanan gratis (1 GB).

## C. Hari pertama

- [ ] Guru menjelaskan tujuan uji coba dan aturan aman (panduan siswa `/panduan/siswa`).
- [ ] Kode kelas hanya dibagikan di kelas; pendaftaran kelas ditutup setelah semua peserta bergabung.
- [ ] Guru memeriksa tab Anggota: hanya siswa yang punya formulir persetujuan.
- [ ] Kode wali diserahkan langsung kepada orang tua/wali yang benar.

## D. Selama uji coba (mingguan)

- [ ] Catat kendala (login, absensi, unggah foto) dan waktu pemecahannya.
- [ ] Periksa foto karya tidak menampilkan wajah atau data pribadi; hapus bila ada.
- [ ] Tidak ada catatan kesehatan, keluarga, keuangan, atau konseling di komentar.
- [ ] Ekspor cadangan mingguan.

## E. Setelah uji coba

- [ ] Survei singkat guru, siswa, dan wali (anonim).
- [ ] Laporan uji coba: apa yang berhasil, kendala, keputusan lanjut/tidak.
- [ ] Data kelas uji coba dihapus atau diserahkan kepada sekolah dalam 30 hari setelah selesai, sesuai kebijakan privasi. Catat tanggal dan siapa yang melakukannya.
- [ ] Permintaan hak data (salinan, perbaikan, penghapusan) yang masuk sudah ditanggapi.

## Bila terjadi insiden data

1. Hentikan akses: tutup pendaftaran, ganti kata sandi/kunci yang bocor.
2. Catat apa yang terjadi, data apa, berapa siswa, kapan diketahui.
3. Beri tahu kepala sekolah segera, lalu wali yang terdampak secara tertulis sesuai UU PDP.
4. Perbaiki penyebabnya sebelum uji coba dilanjutkan.
