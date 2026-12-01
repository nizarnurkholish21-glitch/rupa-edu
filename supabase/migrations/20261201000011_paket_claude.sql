-- RUPA EDU — Paket Claude → Canvas (permintaan pemilik 1 Des 2026).
-- Guru menempel hasil Claude (RUPA-PAKET, JSON) ke modul ajarnya. Dari situ RUPA membuat slide interaktif khusus guru,
-- kuis latihan di Kelas RUPA, dan berkas impor Canvas. Tidak ada tabel baru: dua kolom di lesson_plans, jadi seluruh
-- policy lesson_plans berlaku (hanya pemilik yang menulis; pemilik, admin sekolahnya, dan super admin yang membaca;
-- siswa dan wali tidak bisa membaca, termasuk kunci jawaban di dalam paket).
alter table public.lesson_plans
  add column paket   jsonb check (paket is null or (jsonb_typeof(paket) = 'object' and pg_column_size(paket) < 900000)),
  add column applied jsonb check (applied is null or (jsonb_typeof(applied) = 'object' and pg_column_size(applied) < 20000));

comment on column public.lesson_plans.paket is 'RUPA-PAKET dari Claude (divalidasi aplikasi): doa, pretest/posttest + kunci, aktivitas, video, slide materi, referensi, permainan, instruksi, tautan Canva per pertemuan.';
comment on column public.lesson_plans.applied is 'Catatan penerapan ke Kelas RUPA: kelas, modul, dan id kuis latihan per pertemuan.';

grant update (paket, applied) on public.lesson_plans to authenticated;
