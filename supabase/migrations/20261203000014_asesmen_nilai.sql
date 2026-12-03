-- Administrasi Guru gelombang 3–4: bank soal (harian, sumatif, STS, SAS), nilai dari Canvas, dan tautan rombel ke kelas RUPA.
-- Semua disimpan di Data Kelas milik guru, sehingga mengikuti RLS teaching_assignments:
-- hanya pemilik yang menulis; pemilik dan admin sekolahnya yang membaca (supervisi).
alter table public.teaching_assignments
  add column if not exists asesmen jsonb not null default '[]'::jsonb
    check (jsonb_typeof(asesmen) = 'array' and jsonb_array_length(asesmen) <= 40 and pg_column_size(asesmen) < 900000),
  add column if not exists nilai_canvas jsonb not null default '[]'::jsonb
    check (jsonb_typeof(nilai_canvas) = 'array' and jsonb_array_length(nilai_canvas) <= 40 and pg_column_size(nilai_canvas) < 900000),
  add column if not exists kelas_lms jsonb not null default '{}'::jsonb
    check (jsonb_typeof(kelas_lms) = 'object' and pg_column_size(kelas_lms) < 20000);

grant update (asesmen, nilai_canvas, kelas_lms) on public.teaching_assignments to authenticated;
