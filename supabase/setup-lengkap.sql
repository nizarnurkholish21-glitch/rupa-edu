-- RUPA EDU — penyiapan database lengkap (dibuat otomatis oleh scripts/build-setup-sql.mjs; jangan diedit langsung).
-- Jalankan SEKALI di proyek Supabase yang masih kosong: SQL Editor → New query → tempel semua isi berkas ini → Run.
-- Isi: 20261127000001_foundation.sql, 20261127000002_library.sql, 20261127000003_public_books_chapter_search.sql, 20261130000004_lms.sql, 20261130000005_jejak_karya.sql, 20261130000006_absensi_notifikasi.sql, 20261130000007_modul_ajar.sql, 20261201000008_keamanan.sql, 20261201000009_moderasi_tantangan.sql, 20261201000010_nusantara.sql, 20261201000011_paket_claude.sql, 20261202000012_administrasi_guru.sql, 20261202000013_kop_cp.sql, 20261203000014_asesmen_nilai.sql, 20261204000015_nusantara_isi.sql, 20261204000016_cp_fase_e_f.sql, 20261204000017_arena_kelas.sql, 20261204000018_gambar_berlisensi.sql, 20261205000019_daftar_siswa.sql, 20261206000020_masuk_siswa_kunjungan.sql, 20261209000021_guru_tamu_bank_soal.sql, 20261211000022_pameran_3d.sql, seed.sql

-- ===== 20261127000001_foundation.sql =====
-- RUPA EDU — Tahap 1: fondasi identitas, peran, sekolah (tenant), kelas, audit, konten publik.
-- Prinsip: setiap tabel memakai Row-Level Security; hak akses ditegakkan di database,
-- bukan hanya disembunyikan di menu. Penulisan data sensitif lewat server (service role)
-- atau fungsi yang diaudit.

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------- tipe
create type public.app_role as enum (
  'student',       -- siswa
  'teacher',       -- guru
  'guardian',      -- orang tua / wali
  'school_admin',  -- admin sekolah
  'moderator',     -- moderator platform
  'super_admin'    -- super admin platform
);

create type public.content_kind as enum ('konsep', 'sejarah', 'tokoh', 'karya', 'teknik', 'panduan');

-- ---------------------------------------------------------------- tabel inti
create table public.schools (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 160),
  slug        text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  is_demo     boolean not null default false,
  created_at  timestamptz not null default now()
);

create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text not null check (char_length(display_name) between 1 and 80),
  is_demo       boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Satu baris per (pengguna, sekolah, peran). Peran platform (moderator, super_admin)
-- tidak terikat sekolah: school_id null.
create table public.memberships (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  school_id   uuid references public.schools (id) on delete cascade,
  role        public.app_role not null,
  created_at  timestamptz not null default now(),
  constraint platform_roles_have_no_school check (
    (role in ('moderator', 'super_admin') and school_id is null)
    or (role not in ('moderator', 'super_admin') and school_id is not null)
  )
);
create unique index memberships_unique on public.memberships (user_id, coalesce(school_id, '00000000-0000-0000-0000-000000000000'::uuid), role);
create index memberships_school_idx on public.memberships (school_id, role);

create table public.academic_years (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references public.schools (id) on delete cascade,
  label       text not null check (label ~ '^[0-9]{4}/[0-9]{4}$'),
  starts_on   date not null,
  ends_on     date not null check (ends_on > starts_on),
  unique (school_id, label)
);

create table public.classes (
  id                uuid primary key default gen_random_uuid(),
  school_id         uuid not null references public.schools (id) on delete cascade,
  academic_year_id  uuid not null references public.academic_years (id) on delete restrict,
  name              text not null check (char_length(name) between 1 and 80),
  grade             smallint not null check (grade between 1 and 12),
  subject           text not null check (char_length(subject) between 2 and 80),
  created_at        timestamptz not null default now()
);
create index classes_school_idx on public.classes (school_id);

create table public.class_teachers (
  class_id  uuid not null references public.classes (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  primary key (class_id, user_id)
);
create index class_teachers_user_idx on public.class_teachers (user_id);

create table public.enrollments (
  class_id    uuid not null references public.classes (id) on delete cascade,
  student_id  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (class_id, student_id)
);
create index enrollments_student_idx on public.enrollments (student_id);

create table public.guardian_links (
  guardian_id  uuid not null references public.profiles (id) on delete cascade,
  student_id   uuid not null references public.profiles (id) on delete cascade,
  school_id    uuid not null references public.schools (id) on delete cascade,
  verified_at  timestamptz,
  primary key (guardian_id, student_id),
  check (guardian_id <> student_id)
);
create index guardian_links_student_idx on public.guardian_links (student_id);

-- Catatan persetujuan (mis. publikasi karya, pemrosesan AI). Tidak pernah dihapus;
-- pencabutan dicatat sebagai baris baru dengan granted = false.
create table public.consent_records (
  id               uuid primary key default gen_random_uuid(),
  subject_user_id  uuid not null references public.profiles (id) on delete cascade,
  granted_by       uuid not null references public.profiles (id) on delete restrict,
  school_id        uuid references public.schools (id) on delete set null,
  purpose          text not null check (purpose in ('publikasi_karya', 'pemrosesan_ai', 'notifikasi_email', 'notifikasi_whatsapp')),
  granted          boolean not null,
  note             text check (char_length(note) <= 500),
  created_at       timestamptz not null default now()
);
create index consent_subject_idx on public.consent_records (subject_user_id, purpose, created_at desc);

-- Jejak audit: hanya bisa ditambah lewat fungsi log_event(); tidak bisa diubah/dihapus klien.
create table public.audit_logs (
  id           bigint generated always as identity primary key,
  actor_id     uuid references public.profiles (id) on delete set null,
  school_id    uuid references public.schools (id) on delete set null,
  action       text not null check (action ~ '^[a-z_.]{3,64}$'),
  target_table text,
  target_id    text,
  meta         jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index audit_school_idx on public.audit_logs (school_id, created_at desc);

-- array_to_string bawaan tidak immutable; pembungkus ini aman untuk kolom generated.
create or replace function public.topics_text(text[]) returns text
language sql immutable parallel safe set search_path = '' as $$ select array_to_string($1, ' ') $$;

-- Konten pengetahuan publik yang dapat dicari tanpa login.
create table public.public_items (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9-]{2,120}$'),
  title         text not null check (char_length(title) between 2 and 200),
  summary       text not null check (char_length(summary) between 10 and 600),
  body          text not null default '',
  kind          public.content_kind not null,
  topics        text[] not null default '{}',
  min_grade     smallint check (min_grade between 1 and 12),
  source_name   text not null,
  source_url    text check (source_url is null or source_url ~ '^https://'),
  license       text not null,
  is_demo       boolean not null default false,
  published     boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  search        tsvector generated always as (
    setweight(to_tsvector('indonesian', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('indonesian', coalesce(public.topics_text(topics), '')), 'B') ||
    setweight(to_tsvector('indonesian', coalesce(summary, '')), 'B') ||
    setweight(to_tsvector('indonesian', coalesce(body, '')), 'C')
  ) stored
);
create index public_items_search_idx on public.public_items using gin (search);
create index public_items_title_trgm on public.public_items using gin (title extensions.gin_trgm_ops);

-- ---------------------------------------------------------------- fungsi bantu (dipakai policy)
-- security definer + search_path kosong: dievaluasi tanpa memicu RLS rekursif.
create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m
                 where m.user_id = auth.uid() and m.role = 'super_admin');
$$;

create or replace function public.has_school_role(p_school uuid, p_roles public.app_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m
                 where m.user_id = auth.uid() and m.school_id = p_school and m.role = any (p_roles));
$$;

create or replace function public.is_school_member(p_school uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m
                 where m.user_id = auth.uid() and m.school_id = p_school);
$$;

create or replace function public.teaches_class(p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.class_teachers ct
                 where ct.class_id = p_class and ct.user_id = auth.uid());
$$;

create or replace function public.enrolled_in(p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.enrollments e
                 where e.class_id = p_class and e.student_id = auth.uid());
$$;

create or replace function public.is_guardian_of(p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.guardian_links g
                 where g.student_id = p_student and g.guardian_id = auth.uid());
$$;

-- Guru boleh melihat profil siswa di kelas yang ia ampu.
create or replace function public.teaches_student(p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.enrollments e
                 join public.class_teachers ct on ct.class_id = e.class_id
                 where e.student_id = p_student and ct.user_id = auth.uid());
$$;

-- Siswa boleh melihat profil guru di kelasnya (bukan profil sesama siswa).
create or replace function public.is_teacher_of_me(p_teacher uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.class_teachers ct
                 join public.enrollments e on e.class_id = ct.class_id
                 where ct.user_id = p_teacher and e.student_id = auth.uid());
$$;

-- Admin sekolah melihat profil anggota sekolahnya.
create or replace function public.admin_of_user(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships target
                 join public.memberships me on me.school_id = target.school_id
                 where target.user_id = p_user and me.user_id = auth.uid() and me.role = 'school_admin');
$$;

create or replace function public.class_school(p_class uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select c.school_id from public.classes c where c.id = p_class;
$$;

-- Satu-satunya jalan menambah jejak audit dari klien.
create or replace function public.log_event(p_action text, p_school uuid, p_target_table text, p_target_id text, p_meta jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'log_event: harus login';
  end if;
  if p_school is not null and not public.is_school_member(p_school) and not public.is_super_admin() then
    raise exception 'log_event: bukan anggota sekolah ini';
  end if;
  insert into public.audit_logs (actor_id, school_id, action, target_table, target_id, meta)
  values (auth.uid(), p_school, p_action, p_target_table, p_target_id, coalesce(p_meta, '{}'::jsonb));
end;
$$;

-- Pencarian publik: full-text Bahasa Indonesia + toleransi salah ketik (trigram).
create or replace function public.search_public_items(p_query text, p_limit int default 20)
returns table (id uuid, slug text, title text, summary text, kind public.content_kind, topics text[],
               source_name text, source_url text, license text, is_demo boolean, rank real)
language sql stable security invoker set search_path = '' as $$
  with q as (select websearch_to_tsquery('indonesian', p_query) as tsq, lower(p_query) as raw)
  select i.id, i.slug, i.title, i.summary, i.kind, i.topics, i.source_name, i.source_url, i.license, i.is_demo,
         (ts_rank(i.search, q.tsq) + 0.5 * extensions.similarity(lower(i.title), q.raw))::real as rank
  from public.public_items i, q
  where i.published
    and (i.search @@ q.tsq or extensions.similarity(lower(i.title), q.raw) > 0.25)
  order by rank desc, i.title
  limit least(greatest(p_limit, 1), 50);
$$;

-- updated_at otomatis
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end;
$$;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger public_items_touch before update on public.public_items for each row execute function public.touch_updated_at();

-- Profil dibuat otomatis saat akun auth dibuat.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- RLS
alter table public.schools          enable row level security;
alter table public.profiles         enable row level security;
alter table public.memberships      enable row level security;
alter table public.academic_years   enable row level security;
alter table public.classes          enable row level security;
alter table public.class_teachers   enable row level security;
alter table public.enrollments      enable row level security;
alter table public.guardian_links   enable row level security;
alter table public.consent_records  enable row level security;
alter table public.audit_logs       enable row level security;
alter table public.public_items     enable row level security;

-- schools
create policy schools_select on public.schools for select to authenticated
  using (public.is_school_member(id) or public.is_super_admin());

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or public.teaches_student(id)
    or public.is_teacher_of_me(id)
    or public.is_guardian_of(id)
    or public.admin_of_user(id)
    or public.is_super_admin()
  );
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- memberships: lihat milik sendiri; admin sekolah melihat sekolahnya; super admin semua.
create policy memberships_select on public.memberships for select to authenticated
  using (user_id = auth.uid()
         or (school_id is not null and public.has_school_role(school_id, array['school_admin']::public.app_role[]))
         or public.is_super_admin());

-- academic_years
create policy academic_years_select on public.academic_years for select to authenticated
  using (public.is_school_member(school_id) or public.is_super_admin());
create policy academic_years_admin_write on public.academic_years for all to authenticated
  using (public.has_school_role(school_id, array['school_admin']::public.app_role[]))
  with check (public.has_school_role(school_id, array['school_admin']::public.app_role[]));

-- classes
create policy classes_select on public.classes for select to authenticated
  using (public.teaches_class(id)
         or public.enrolled_in(id)
         or public.has_school_role(school_id, array['school_admin']::public.app_role[])
         or exists (select 1 from public.enrollments e where e.class_id = classes.id and public.is_guardian_of(e.student_id))
         or public.is_super_admin());
create policy classes_admin_write on public.classes for all to authenticated
  using (public.has_school_role(school_id, array['school_admin']::public.app_role[]))
  with check (public.has_school_role(school_id, array['school_admin']::public.app_role[]));

-- class_teachers
create policy class_teachers_select on public.class_teachers for select to authenticated
  using (user_id = auth.uid()
         or public.enrolled_in(class_id)
         or public.has_school_role(public.class_school(class_id), array['school_admin']::public.app_role[])
         or public.is_super_admin());
create policy class_teachers_admin_write on public.class_teachers for all to authenticated
  using (public.has_school_role(public.class_school(class_id), array['school_admin']::public.app_role[]))
  with check (public.has_school_role(public.class_school(class_id), array['school_admin']::public.app_role[]));

-- enrollments: siswa hanya baris miliknya (tidak melihat daftar teman sekelas).
create policy enrollments_select on public.enrollments for select to authenticated
  using (student_id = auth.uid()
         or public.teaches_class(class_id)
         or public.is_guardian_of(student_id)
         or public.has_school_role(public.class_school(class_id), array['school_admin']::public.app_role[])
         or public.is_super_admin());
create policy enrollments_admin_write on public.enrollments for all to authenticated
  using (public.has_school_role(public.class_school(class_id), array['school_admin']::public.app_role[]))
  with check (public.has_school_role(public.class_school(class_id), array['school_admin']::public.app_role[]));

-- guardian_links
create policy guardian_links_select on public.guardian_links for select to authenticated
  using (guardian_id = auth.uid()
         or public.has_school_role(school_id, array['school_admin']::public.app_role[])
         or public.is_super_admin());

-- consent_records: hanya subjek, pemberi, admin sekolahnya, super admin. Tambah: pemberi = diri sendiri
-- dan (subjek = diri sendiri atau wali terverifikasi dari subjek).
create policy consent_select on public.consent_records for select to authenticated
  using (subject_user_id = auth.uid() or granted_by = auth.uid()
         or (school_id is not null and public.has_school_role(school_id, array['school_admin']::public.app_role[]))
         or public.is_super_admin());
create policy consent_insert on public.consent_records for insert to authenticated
  with check (granted_by = auth.uid()
              and (subject_user_id = auth.uid()
                   or exists (select 1 from public.guardian_links g
                              where g.guardian_id = auth.uid() and g.student_id = subject_user_id
                                and g.verified_at is not null)));

-- audit_logs: baca saja (tambah lewat log_event()).
create policy audit_select on public.audit_logs for select to authenticated
  using ((school_id is not null and public.has_school_role(school_id, array['school_admin']::public.app_role[]))
         or public.is_super_admin());

-- public_items: siapa pun boleh membaca yang sudah terbit; menulis hanya super admin / moderator.
create policy public_items_read on public.public_items for select to anon, authenticated
  using (published or public.is_super_admin());
create policy public_items_staff_write on public.public_items for all to authenticated
  using (public.is_super_admin() or exists (select 1 from public.memberships m where m.user_id = auth.uid() and m.role = 'moderator'))
  with check (public.is_super_admin() or exists (select 1 from public.memberships m where m.user_id = auth.uid() and m.role = 'moderator'));

-- ---------------------------------------------------------------- hak (grant) eksplisit
revoke all on all tables in schema public from anon, authenticated;
grant select on public.public_items to anon;
grant select on public.schools, public.profiles, public.memberships, public.academic_years, public.classes,
               public.class_teachers, public.enrollments, public.guardian_links, public.consent_records,
               public.audit_logs, public.public_items to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant insert, update, delete on public.academic_years, public.classes, public.class_teachers, public.enrollments to authenticated;
grant insert on public.consent_records to authenticated;
grant insert, update, delete on public.public_items to authenticated;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.search_public_items(text, int) to anon, authenticated;
-- dipakai kolom generated public_items.search saat staf menulis konten
grant execute on function public.topics_text(text[]) to authenticated;
grant execute on function public.log_event(text, uuid, text, text, jsonb) to authenticated;
grant execute on function public.is_super_admin(), public.has_school_role(uuid, public.app_role[]), public.is_school_member(uuid),
  public.teaches_class(uuid), public.enrolled_in(uuid), public.is_guardian_of(uuid), public.teaches_student(uuid),
  public.is_teacher_of_me(uuid), public.admin_of_user(uuid), public.class_school(uuid) to authenticated;
-- anon perlu is_super_admin() karena dipakai di policy public_items_read
grant execute on function public.is_super_admin() to anon;

-- ===== 20261127000002_library.sql =====
-- RUPA EDU — Fase 2a: Perpustakaan buku.
-- Prinsip (Master Prompt Bagian 5 & Lampiran A):
--   * Buku PRIVAT secara bawaan. Isi (halaman, potongan) hanya untuk anggota sekolah yang diberi akses.
--   * Metadata (judul, penulis, jenjang, ISBN, lisensi, tautan resmi) boleh tampil publik bila metadata_public.
--   * Struktur bab hasil otomatis wajib ditinjau manusia sebelum buku berstatus "siap".
--   * Izin per buku dipisah: baca, pemrosesan AI, publikasi.

create type public.book_type as enum ('buku_siswa', 'buku_guru', 'lainnya');
create type public.book_status as enum ('diproses', 'perlu_tinjauan', 'siap', 'ditarik');
create type public.license_kind as enum ('hak_cipta_dilindungi', 'lisensi_terbuka', 'domain_publik', 'izin_khusus');
create type public.label_confidence as enum ('terdeteksi', 'disimpulkan', 'tidak_diketahui');
create type public.chapter_kind as enum ('bab', 'unit', 'bagian');
create type public.chapter_source as enum ('daftar_isi', 'judul_halaman', 'gabungan', 'manual');

create table public.books (
  id                   uuid primary key default gen_random_uuid(),
  slug                 text not null unique check (slug ~ '^[a-z0-9-]{2,120}$'),
  title                text not null check (char_length(title) between 2 and 300),
  book_type            public.book_type not null default 'lainnya',
  level                text check (level in ('SD/MI', 'SMP/MTs', 'SMA/MA', 'SMK/MAK')),
  grade                smallint check (grade between 1 and 12),
  semester             smallint check (semester in (1, 2)),
  subject              text not null default 'Seni Rupa',
  edition              text,
  year                 smallint check (year between 1900 and 2100),
  authors              text[] not null default '{}',
  publisher            text,
  isbn                 text[] not null default '{}',
  copyright_holder     text,
  license_kind         public.license_kind not null default 'hak_cipta_dilindungi',
  license_note         text not null default '',
  official_url         text check (official_url is null or official_url ~ '^https://'),
  page_count           int not null default 0 check (page_count >= 0),
  label_coverage       real not null default 0 check (label_coverage between 0 and 1),
  -- Izin terpisah (Master Prompt Bagian 5).
  metadata_public      boolean not null default true,
  allow_ai_processing  boolean not null default false,
  status               public.book_status not null default 'diproses',
  source_file_name     text,
  source_sha256        text check (source_sha256 is null or source_sha256 ~ '^[0-9a-f]{64}$'),
  version              int not null default 1,
  warnings             text[] not null default '{}',
  reviewed_by          uuid references public.profiles (id) on delete set null,
  reviewed_at          timestamptz,
  created_by           uuid references public.profiles (id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint ready_requires_review check (status <> 'siap' or reviewed_at is not null)
);
create index books_level_idx on public.books (level, grade);
create trigger books_touch before update on public.books for each row execute function public.touch_updated_at();

-- Sekolah mana yang boleh membaca isi buku.
create table public.book_access (
  book_id     uuid not null references public.books (id) on delete cascade,
  school_id   uuid not null references public.schools (id) on delete cascade,
  granted_by  uuid references public.profiles (id) on delete set null,
  granted_at  timestamptz not null default now(),
  primary key (book_id, school_id)
);
create index book_access_school_idx on public.book_access (school_id);

create table public.book_pages (
  book_id           uuid not null references public.books (id) on delete cascade,
  page_index        int not null check (page_index >= 0),
  printed_label     text,
  label_confidence  public.label_confidence not null default 'tidak_diketahui',
  content           text not null default '',
  primary key (book_id, page_index)
);

create table public.book_chapters (
  id            uuid primary key default gen_random_uuid(),
  book_id       uuid not null references public.books (id) on delete cascade,
  ordinal       smallint not null check (ordinal between 0 and 99),
  kind          public.chapter_kind not null default 'bab',
  title         text not null check (char_length(title) between 1 and 300),
  start_index   int not null check (start_index >= 0),
  end_index     int not null check (end_index >= start_index),
  source        public.chapter_source not null,
  auto_verified boolean not null default false,
  reviewed      boolean not null default false
);
create index book_chapters_book_idx on public.book_chapters (book_id, start_index);

create table public.book_chunks (
  id          bigint generated always as identity primary key,
  book_id     uuid not null references public.books (id) on delete cascade,
  page_index  int not null,
  ord         int not null,
  content     text not null check (char_length(content) between 1 and 4000),
  search      tsvector generated always as (to_tsvector('indonesian', content)) stored,
  unique (book_id, ord),
  foreign key (book_id, page_index) references public.book_pages (book_id, page_index) on delete cascade
);
create index book_chunks_search_idx on public.book_chunks using gin (search);

-- ---------------------------------------------------------------- fungsi bantu
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m
                 where m.user_id = auth.uid() and m.role in ('super_admin', 'moderator'));
$$;

-- Pengguna boleh membaca isi buku bila ia siswa/guru/admin di sekolah yang diberi akses, dan buku berstatus siap.
create or replace function public.can_read_book(p_book uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_staff() or exists (
    select 1 from public.book_access a
    join public.memberships m on m.school_id = a.school_id
    join public.books b on b.id = a.book_id
    where a.book_id = p_book and m.user_id = auth.uid()
      and m.role in ('student', 'teacher', 'school_admin')
      and b.status = 'siap'
  );
$$;

-- Pencarian di dalam buku yang boleh dibaca. RLS pada book_chunks tetap berlaku (security invoker).
create or replace function public.search_book_chunks(p_query text, p_book uuid default null, p_limit int default 20)
returns table (book_id uuid, book_slug text, book_title text, page_index int, printed_label text,
               label_confidence public.label_confidence, snippet text, rank real)
language sql stable security invoker set search_path = '' as $$
  with q as (select websearch_to_tsquery('indonesian', p_query) as tsq)
  select c.book_id, b.slug, b.title, c.page_index, p.printed_label, p.label_confidence,
         ts_headline('indonesian', c.content, q.tsq,
                     'MaxFragments=2, MinWords=8, MaxWords=30, StartSel=«, StopSel=», FragmentDelimiter= … ') as snippet,
         ts_rank(c.search, q.tsq)::real as rank
  from public.book_chunks c
  join public.books b on b.id = c.book_id
  join public.book_pages p on p.book_id = c.book_id and p.page_index = c.page_index
  , q
  where c.search @@ q.tsq and (p_book is null or c.book_id = p_book)
  order by rank desc, c.book_id, c.page_index
  limit least(greatest(p_limit, 1), 50);
$$;

-- ---------------------------------------------------------------- RLS
alter table public.books          enable row level security;
alter table public.book_access    enable row level security;
alter table public.book_pages     enable row level security;
alter table public.book_chapters  enable row level security;
alter table public.book_chunks    enable row level security;

-- Metadata: publik bila metadata_public dan buku tidak ditarik; selain itu hanya yang berhak membaca atau staf.
create policy books_public_meta on public.books for select to anon, authenticated
  using ((metadata_public and status = 'siap') or public.can_read_book(id) or public.is_staff());
create policy books_staff_write on public.books for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- Akses: staf mengelola semua; admin sekolah boleh menambah/mencabut untuk sekolahnya sendiri, hanya buku siap.
create policy book_access_select on public.book_access for select to authenticated
  using (public.is_staff() or public.has_school_role(school_id, array['school_admin']::public.app_role[]));
create policy book_access_staff on public.book_access for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy book_access_admin_insert on public.book_access for insert to authenticated
  with check (public.has_school_role(school_id, array['school_admin']::public.app_role[])
              and exists (select 1 from public.books b where b.id = book_id and b.status = 'siap'));
create policy book_access_admin_delete on public.book_access for delete to authenticated
  using (public.has_school_role(school_id, array['school_admin']::public.app_role[]));

-- Daftar bab (struktur) ikut aturan metadata publik; isi halaman dan potongan hanya untuk yang berhak membaca.
create policy book_chapters_select on public.book_chapters for select to anon, authenticated
  using (exists (select 1 from public.books b where b.id = book_id and b.metadata_public and b.status = 'siap')
         or public.can_read_book(book_id) or public.is_staff());
create policy book_chapters_staff on public.book_chapters for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

create policy book_pages_select on public.book_pages for select to authenticated
  using (public.can_read_book(book_id));
create policy book_pages_staff on public.book_pages for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

create policy book_chunks_select on public.book_chunks for select to authenticated
  using (public.can_read_book(book_id));
create policy book_chunks_staff on public.book_chunks for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------- hak (grant)
grant select on public.books, public.book_chapters to anon;
grant select on public.books, public.book_access, public.book_pages, public.book_chapters, public.book_chunks to authenticated;
grant insert, update, delete on public.books, public.book_access, public.book_pages, public.book_chapters, public.book_chunks to authenticated;
grant usage on all sequences in schema public to authenticated;
grant execute on function public.is_staff(), public.can_read_book(uuid) to anon, authenticated;
grant execute on function public.search_book_chunks(text, uuid, int) to authenticated;

-- ===== 20261127000003_public_books_chapter_search.sql =====
-- RUPA EDU — Isi buku dapat dibuka untuk umum per buku, dan pencarian per bab.
-- Keputusan pemilik (27 Nov 2026): buku Kementerian ditampilkan lengkap untuk umum dengan sumber dicantumkan.
-- Sakelar per buku (content_public) tetap ada agar buku lain yang lisensinya berbeda bisa tetap privat.

alter table public.books add column content_public boolean not null default false;
comment on column public.books.content_public is
  'Isi (halaman, potongan) dapat dibaca tanpa login. Hanya berlaku bila status = siap. Wajib menampilkan sumber/atribusi.';

-- Buku publik: siap + content_public.
create or replace function public.book_is_public(p_book uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.books b where b.id = p_book and b.content_public and b.status = 'siap');
$$;

-- Halaman dan potongan: tambah akses untuk buku publik (anon & login).
drop policy book_pages_select on public.book_pages;
create policy book_pages_select on public.book_pages for select to anon, authenticated
  using (public.book_is_public(book_id) or public.can_read_book(book_id));
drop policy book_chunks_select on public.book_chunks;
create policy book_chunks_select on public.book_chunks for select to anon, authenticated
  using (public.book_is_public(book_id) or public.can_read_book(book_id));

-- Pencarian isi kini menyertakan bab tempat halaman berada.
drop function public.search_book_chunks(text, uuid, int);
create or replace function public.search_book_chunks(p_query text, p_book uuid default null, p_limit int default 20, p_level text default null)
returns table (book_id uuid, book_slug text, book_title text, book_level text, book_grade smallint,
               page_index int, printed_label text, label_confidence public.label_confidence,
               chapter_id uuid, chapter_kind public.chapter_kind, chapter_ordinal smallint, chapter_title text,
               snippet text, rank real)
language sql stable security invoker set search_path = '' as $$
  with q as (select websearch_to_tsquery('indonesian', p_query) as tsq)
  select c.book_id, b.slug, b.title, b.level, b.grade, c.page_index, p.printed_label, p.label_confidence,
         ch.id, ch.kind, ch.ordinal, ch.title,
         ts_headline('indonesian', c.content, q.tsq,
                     'MaxFragments=2, MinWords=8, MaxWords=30, StartSel=«, StopSel=», FragmentDelimiter= … ') as snippet,
         ts_rank(c.search, q.tsq)::real as rank
  from public.book_chunks c
  join public.books b on b.id = c.book_id
  join public.book_pages p on p.book_id = c.book_id and p.page_index = c.page_index
  left join lateral (
    select x.id, x.kind, x.ordinal, x.title from public.book_chapters x
    where x.book_id = c.book_id and c.page_index between x.start_index and x.end_index
    order by x.start_index desc limit 1
  ) ch on true
  , q
  where c.search @@ q.tsq
    and (p_book is null or c.book_id = p_book)
    and (p_level is null or b.level = p_level)
  order by rank desc, c.book_id, c.page_index
  limit least(greatest(p_limit, 1), 100);
$$;

-- Judul bab ikut dicari: "makrame" → bab tentang makrame di semua buku yang terlihat.
create or replace function public.search_chapters(p_query text, p_limit int default 20)
returns table (chapter_id uuid, book_id uuid, book_slug text, book_title text, book_level text, book_grade smallint,
               chapter_kind public.chapter_kind, chapter_ordinal smallint, chapter_title text, start_index int, rank real)
language sql stable security invoker set search_path = '' as $$
  with q as (select websearch_to_tsquery('indonesian', p_query) as tsq, lower(p_query) as raw)
  select ch.id, b.id, b.slug, b.title, b.level, b.grade, ch.kind, ch.ordinal, ch.title, ch.start_index,
         (ts_rank(to_tsvector('indonesian', ch.title), q.tsq) + extensions.similarity(lower(ch.title), q.raw))::real as rank
  from public.book_chapters ch
  join public.books b on b.id = ch.book_id
  , q
  where to_tsvector('indonesian', ch.title) @@ q.tsq or extensions.similarity(lower(ch.title), q.raw) > 0.3
  order by rank desc, b.level, b.grade
  limit least(greatest(p_limit, 1), 50);
$$;

grant select on public.book_pages, public.book_chunks to anon;
grant execute on function public.book_is_public(uuid) to anon, authenticated;
grant execute on function public.search_book_chunks(text, uuid, int, text) to anon, authenticated;
grant execute on function public.search_chapters(text, int) to anon, authenticated;

-- ===== 20261130000004_lms.sql =====
-- RUPA EDU — Fase 2b: LMS (kode bergabung, modul pekanan, materi, tugas + rubrik, pengumpulan foto karya,
-- penilaian, pengumuman, kuis buatan guru). Semua hak akses ditegakkan dengan RLS.
-- Prinsip: guru kelas mengelola kelasnya; siswa hanya melihat yang sudah terbit di kelas yang ia ikuti;
-- kunci jawaban kuis tidak pernah bisa dibaca siswa (dinilai fungsi database); wali melihat tugas & nilai anaknya.

-- ---------------------------------------------------------------- kode bergabung
-- Huruf tanpa yang mirip (0/O, 1/I/L). 8 karakter dari 31 simbol ≈ 8,5 × 10^11 kemungkinan.
create or replace function public.gen_join_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  b bytea := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
  code text := '';
begin
  for i in 0..7 loop
    code := code || substr(alphabet, (get_byte(b, i) % 31) + 1, 1);
  end loop;
  return code;
end;
$$;

alter table public.schools add column teacher_code text unique check (teacher_code ~ '^[A-Z0-9]{8}$');
alter table public.classes add column join_code text unique check (join_code ~ '^[A-Z0-9]{8}$');
alter table public.classes add column join_enabled boolean not null default true;
alter table public.classes add column created_by uuid references public.profiles (id) on delete set null;

-- ---------------------------------------------------------------- tabel LMS
create table public.modules (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references public.classes (id) on delete cascade,
  week_no     smallint not null check (week_no between 1 and 60),
  title       text not null check (char_length(title) between 2 and 160),
  summary     text not null default '' check (char_length(summary) <= 2000),
  starts_on   date,
  published   boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (id, class_id)
);
create index modules_class_idx on public.modules (class_id, week_no);

-- Materi: teks biasa (tidak ada HTML), boleh menunjuk bab dan halaman buku di perpustakaan.
create table public.lessons (
  id            uuid primary key default gen_random_uuid(),
  class_id      uuid not null,
  module_id     uuid not null,
  title         text not null check (char_length(title) between 2 and 160),
  body          text not null default '' check (char_length(body) <= 20000),
  book_id       uuid references public.books (id) on delete set null,
  chapter_id    uuid references public.book_chapters (id) on delete set null,
  page_from     int check (page_from >= 0),
  page_to       int check (page_to >= page_from),
  position      smallint not null default 0,
  published     boolean not null default false,
  created_at    timestamptz not null default now(),
  foreign key (module_id, class_id) references public.modules (id, class_id) on delete cascade
);
create index lessons_module_idx on public.lessons (module_id, position);

-- Rubrik: [{ "kriteria": text, "skor_maks": number, "deskripsi": text }], jumlah skor_maks = max_points.
create table public.assignments (
  id            uuid primary key default gen_random_uuid(),
  class_id      uuid not null references public.classes (id) on delete cascade,
  module_id     uuid,
  title         text not null check (char_length(title) between 2 and 160),
  instructions  text not null default '' check (char_length(instructions) <= 8000),
  due_at        timestamptz,
  max_points    numeric(6,2) not null default 100 check (max_points > 0 and max_points <= 1000),
  rubric        jsonb not null default '[]'::jsonb check (jsonb_typeof(rubric) = 'array' and jsonb_array_length(rubric) <= 10),
  max_images    smallint not null default 3 check (max_images between 0 and 5),
  published     boolean not null default false,
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  unique (id, class_id),
  foreign key (module_id, class_id) references public.modules (id, class_id) on delete set null (module_id)
);
create index assignments_class_idx on public.assignments (class_id, due_at);

create table public.submissions (
  id             uuid primary key default gen_random_uuid(),
  assignment_id  uuid not null,
  class_id       uuid not null,
  student_id     uuid not null references public.profiles (id) on delete cascade,
  body           text not null default '' check (char_length(body) <= 8000),
  images         text[] not null default '{}' check (cardinality(images) <= 5),
  submitted_at   timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (assignment_id, student_id),
  foreign key (assignment_id, class_id) references public.assignments (id, class_id) on delete cascade
);
create index submissions_class_idx on public.submissions (class_id);
create index submissions_student_idx on public.submissions (student_id);

-- Nilai terpisah dari pengumpulan agar siswa tidak bisa menyentuhnya.
create table public.grades (
  submission_id  uuid primary key references public.submissions (id) on delete cascade,
  class_id       uuid not null references public.classes (id) on delete cascade,
  score          numeric(6,2) not null check (score >= 0),
  rubric_scores  jsonb not null default '[]'::jsonb check (jsonb_typeof(rubric_scores) = 'array'),
  feedback       text not null default '' check (char_length(feedback) <= 4000),
  graded_by      uuid references public.profiles (id) on delete set null,
  graded_at      timestamptz not null default now()
);

create table public.announcements (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references public.classes (id) on delete cascade,
  title       text not null check (char_length(title) between 2 and 160),
  body        text not null default '' check (char_length(body) <= 4000),
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index announcements_class_idx on public.announcements (class_id, created_at desc);

create table public.quizzes (
  id            uuid primary key default gen_random_uuid(),
  class_id      uuid not null references public.classes (id) on delete cascade,
  module_id     uuid,
  title         text not null check (char_length(title) between 2 and 160),
  instructions  text not null default '' check (char_length(instructions) <= 4000),
  due_at        timestamptz,
  max_attempts  smallint not null default 1 check (max_attempts between 1 and 5),
  show_answers  boolean not null default false, -- tampilkan kunci & pembahasan setelah siswa selesai
  published     boolean not null default false,
  created_at    timestamptz not null default now(),
  foreign key (module_id, class_id) references public.modules (id, class_id) on delete set null (module_id)
);
create index quizzes_class_idx on public.quizzes (class_id);

create table public.quiz_questions (
  id        uuid primary key default gen_random_uuid(),
  quiz_id   uuid not null references public.quizzes (id) on delete cascade,
  position  smallint not null default 0,
  kind      text not null check (kind in ('pilihan_ganda', 'benar_salah', 'isian')),
  prompt    text not null check (char_length(prompt) between 2 and 2000),
  options   text[] not null default '{}' check (cardinality(options) <= 6),
  points    numeric(5,2) not null default 1 check (points > 0 and points <= 100),
  check (kind <> 'pilihan_ganda' or cardinality(options) between 2 and 6)
);
create index quiz_questions_quiz_idx on public.quiz_questions (quiz_id, position);

-- Kunci: pilihan_ganda = indeks opsi (0..5); benar_salah = 'benar'/'salah'; isian = jawaban diterima dipisah '|'.
create table public.quiz_keys (
  question_id  uuid primary key references public.quiz_questions (id) on delete cascade,
  answer       text not null check (char_length(answer) between 1 and 500),
  explanation  text not null default '' check (char_length(explanation) <= 2000)
);

create table public.quiz_attempts (
  id            uuid primary key default gen_random_uuid(),
  quiz_id       uuid not null references public.quizzes (id) on delete cascade,
  student_id    uuid not null references public.profiles (id) on delete cascade,
  answers       jsonb not null default '{}'::jsonb,
  results       jsonb not null default '{}'::jsonb, -- { question_id: true/false }
  score         numeric(6,2) not null,
  max_score     numeric(6,2) not null,
  submitted_at  timestamptz not null default now()
);
create index quiz_attempts_idx on public.quiz_attempts (quiz_id, student_id);

-- ---------------------------------------------------------------- fungsi bantu (security definer, tanpa RLS rekursif)
create or replace function public.can_view_class(p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.teaches_class(p_class) or public.enrolled_in(p_class)
      or public.has_school_role(public.class_school(p_class), array['school_admin']::public.app_role[])
      or exists (select 1 from public.enrollments e where e.class_id = p_class and public.is_guardian_of(e.student_id))
      or public.is_super_admin();
$$;

-- Guru kelas, admin sekolah, super admin: melihat semua termasuk draf.
create or replace function public.manages_class(p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.teaches_class(p_class)
      or public.has_school_role(public.class_school(p_class), array['school_admin']::public.app_role[])
      or public.is_super_admin();
$$;

create or replace function public.quiz_class(p_quiz uuid) returns uuid
language sql stable security definer set search_path = '' as $$ select q.class_id from public.quizzes q where q.id = p_quiz; $$;

create or replace function public.quiz_published(p_quiz uuid) returns boolean
language sql stable security definer set search_path = '' as $$ select coalesce((select q.published from public.quizzes q where q.id = p_quiz), false); $$;

create or replace function public.assignment_published(p_assignment uuid) returns boolean
language sql stable security definer set search_path = '' as $$ select coalesce((select a.published from public.assignments a where a.id = p_assignment), false); $$;

create or replace function public.submission_graded(p_submission uuid) returns boolean
language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.grades g where g.submission_id = p_submission); $$;

create or replace function public.submission_info(p_submission uuid, out class_id uuid, out student_id uuid)
language sql stable security definer set search_path = '' as $$
  select s.class_id, s.student_id from public.submissions s where s.id = p_submission;
$$;

-- ---------------------------------------------------------------- RPC: sekolah, kode, kelas
-- Super admin membuat sekolah + tahun ajaran berjalan + kode guru.
create or replace function public.create_school(p_name text, p_slug text, p_is_demo boolean default true)
returns public.schools language plpgsql security definer set search_path = '' as $$
declare s public.schools; y int := extract(year from now())::int; start_year int;
begin
  if not public.is_super_admin() then raise exception 'Hanya super admin yang boleh membuat sekolah' using errcode = '42501'; end if;
  insert into public.schools (name, slug, is_demo, teacher_code) values (trim(p_name), lower(trim(p_slug)), p_is_demo, public.gen_join_code()) returning * into s;
  -- Tahun ajaran Indonesia: Juli–Juni.
  start_year := case when extract(month from now()) >= 7 then y else y - 1 end;
  insert into public.academic_years (school_id, label, starts_on, ends_on)
  values (s.id, start_year || '/' || (start_year + 1), make_date(start_year, 7, 1), make_date(start_year + 1, 6, 30));
  perform public.log_event('school.create', s.id, 'schools', s.id::text, jsonb_build_object('name', s.name));
  return s;
end;
$$;

-- Lihat/ganti kode guru: super admin atau admin sekolah itu.
create or replace function public.rotate_teacher_code(p_school uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare c text := public.gen_join_code();
begin
  if not (public.is_super_admin() or public.has_school_role(p_school, array['school_admin']::public.app_role[])) then
    raise exception 'Tidak berwenang' using errcode = '42501';
  end if;
  update public.schools set teacher_code = c where id = p_school;
  perform public.log_event('school.teacher_code_rotate', p_school, 'schools', p_school::text, '{}'::jsonb);
  return c;
end;
$$;

create or replace function public.school_teacher_code(p_school uuid) returns text
language sql stable security definer set search_path = '' as $$
  select s.teacher_code from public.schools s
  where s.id = p_school and (public.is_super_admin() or public.has_school_role(p_school, array['school_admin']::public.app_role[]));
$$;

-- Guru membuat kelas di sekolahnya (tahun ajaran terbaru) dan otomatis menjadi guru kelas itu.
create or replace function public.create_class(p_school uuid, p_name text, p_grade int, p_subject text)
returns public.classes language plpgsql security definer set search_path = '' as $$
declare c public.classes; y uuid;
begin
  if not public.has_school_role(p_school, array['teacher', 'school_admin']::public.app_role[]) then
    raise exception 'Hanya guru atau admin sekolah ini yang boleh membuat kelas' using errcode = '42501';
  end if;
  select id into y from public.academic_years where school_id = p_school order by starts_on desc limit 1;
  if y is null then raise exception 'Sekolah belum punya tahun ajaran'; end if;
  insert into public.classes (school_id, academic_year_id, name, grade, subject, join_code, created_by)
  values (p_school, y, trim(p_name), p_grade, trim(p_subject), public.gen_join_code(), auth.uid()) returning * into c;
  insert into public.class_teachers (class_id, user_id) values (c.id, auth.uid());
  perform public.log_event('class.create', p_school, 'classes', c.id::text, jsonb_build_object('name', c.name));
  return c;
end;
$$;

-- Guru kelas: buka/tutup pendaftaran dengan kode, atau ganti kode.
create or replace function public.set_class_join(p_class uuid, p_enabled boolean, p_rotate boolean default false) returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if not public.manages_class(p_class) then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  update public.classes set join_enabled = p_enabled,
    join_code = case when p_rotate or join_code is null then public.gen_join_code() else join_code end
  where id = p_class returning join_code into c;
  perform public.log_event('class.join_settings', public.class_school(p_class), 'classes', p_class::text,
                           jsonb_build_object('enabled', p_enabled, 'rotated', p_rotate));
  return c;
end;
$$;

-- Bergabung dengan kode: kode guru → peran guru di sekolah; kode kelas → peran siswa + terdaftar di kelas.
-- Mengembalikan {kind, school_id, class_id}. Pesan galat umum agar kode tidak bisa ditebak lewat pesan.
create or replace function public.join_with_code(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  s public.schools; c public.classes;
begin
  if auth.uid() is null then raise exception 'Harus masuk terlebih dahulu' using errcode = '42501'; end if;
  if code !~ '^[A-Z0-9]{8}$' then raise exception 'Kode tidak dikenali' using errcode = 'P0001'; end if;

  select * into s from public.schools where teacher_code = code;
  if found then
    insert into public.memberships (user_id, school_id, role) values (auth.uid(), s.id, 'teacher') on conflict do nothing;
    perform public.log_event('join.teacher', s.id, 'schools', s.id::text, '{}'::jsonb);
    return jsonb_build_object('kind', 'guru', 'school_id', s.id, 'class_id', null);
  end if;

  select * into c from public.classes where join_code = code and join_enabled;
  if not found then raise exception 'Kode tidak dikenali' using errcode = 'P0001'; end if;
  -- Guru/admin sekolah itu tidak didaftarkan sebagai siswa (mencegah salah tempel kode).
  if public.has_school_role(c.school_id, array['teacher', 'school_admin']::public.app_role[]) then
    raise exception 'Akun guru atau admin tidak bisa bergabung sebagai siswa' using errcode = 'P0001';
  end if;
  insert into public.memberships (user_id, school_id, role) values (auth.uid(), c.school_id, 'student') on conflict do nothing;
  insert into public.enrollments (class_id, student_id) values (c.id, auth.uid()) on conflict do nothing;
  perform public.log_event('join.student', c.school_id, 'classes', c.id::text, '{}'::jsonb);
  return jsonb_build_object('kind', 'siswa', 'school_id', c.school_id, 'class_id', c.id);
end;
$$;

-- Daftar anggota kelas untuk guru: nama tampilan saja (tanpa email).
create or replace function public.class_roster(p_class uuid)
returns table (student_id uuid, display_name text, joined_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select e.student_id, p.display_name, e.created_at from public.enrollments e
  join public.profiles p on p.id = e.student_id
  where e.class_id = p_class and public.manages_class(p_class)
  order by p.display_name;
$$;

-- ---------------------------------------------------------------- RPC: kuis dinilai di server
create or replace function public.submit_quiz(p_quiz uuid, p_answers jsonb) returns public.quiz_attempts
language plpgsql security definer set search_path = '' as $$
declare
  q public.quizzes; a public.quiz_attempts; used int; total numeric := 0; maxs numeric := 0;
  res jsonb := '{}'::jsonb; r record; given text; ok boolean;
begin
  select * into q from public.quizzes where id = p_quiz;
  if not found or not q.published or not public.enrolled_in(q.class_id) then
    raise exception 'Kuis tidak tersedia' using errcode = '42501';
  end if;
  if q.due_at is not null and now() > q.due_at + interval '5 minutes' then raise exception 'Batas waktu kuis sudah lewat' using errcode = 'P0001'; end if;
  select count(*) into used from public.quiz_attempts where quiz_id = p_quiz and student_id = auth.uid();
  if used >= q.max_attempts then raise exception 'Kesempatan mengerjakan sudah habis' using errcode = 'P0001'; end if;
  if jsonb_typeof(coalesce(p_answers, '{}'::jsonb)) <> 'object' then raise exception 'Format jawaban tidak valid'; end if;

  for r in select qq.id, qq.kind, qq.points, k.answer from public.quiz_questions qq join public.quiz_keys k on k.question_id = qq.id
           where qq.quiz_id = p_quiz loop
    given := lower(trim(coalesce(p_answers ->> r.id::text, '')));
    ok := case r.kind
      when 'isian' then given <> '' and exists (select 1 from unnest(string_to_array(lower(r.answer), '|')) x where trim(x) = given)
      else given = lower(trim(r.answer)) end;
    maxs := maxs + r.points;
    if ok then total := total + r.points; end if;
    res := res || jsonb_build_object(r.id::text, ok);
  end loop;

  insert into public.quiz_attempts (quiz_id, student_id, answers, results, score, max_score)
  values (p_quiz, auth.uid(), coalesce(p_answers, '{}'::jsonb), res, total, maxs) returning * into a;
  return a;
end;
$$;

-- Kunci & pembahasan untuk siswa: hanya bila guru mengizinkan dan siswa sudah mengerjakan.
create or replace function public.quiz_review(p_quiz uuid)
returns table (question_id uuid, answer text, explanation text)
language sql stable security definer set search_path = '' as $$
  select k.question_id, k.answer, k.explanation from public.quiz_keys k
  join public.quiz_questions qq on qq.id = k.question_id
  join public.quizzes q on q.id = qq.quiz_id
  where q.id = p_quiz and (
    public.manages_class(q.class_id)
    or (q.show_answers and q.published and exists (select 1 from public.quiz_attempts t where t.quiz_id = q.id and t.student_id = auth.uid()))
  );
$$;

-- ---------------------------------------------------------------- pemicu
create trigger submissions_touch before update on public.submissions for each row execute function public.touch_updated_at();

-- Siswa tidak bisa memindahkan pengumpulan ke tugas/kelas/siswa lain.
create or replace function public.submissions_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.assignment_id <> old.assignment_id or new.class_id <> old.class_id or new.student_id <> old.student_id or new.submitted_at <> old.submitted_at then
    raise exception 'Kolom ini tidak boleh diubah';
  end if;
  return new;
end;
$$;
create trigger submissions_guard before update on public.submissions for each row execute function public.submissions_guard();

-- Nilai: class_id ikut pengumpulan, pemberi nilai = pengguna, skor tidak melebihi skor maksimal.
create or replace function public.grades_fill() returns trigger
language plpgsql security definer set search_path = '' as $$
declare mx numeric;
begin
  select s.class_id, a.max_points into new.class_id, mx from public.submissions s join public.assignments a on a.id = s.assignment_id where s.id = new.submission_id;
  if new.score > mx then raise exception 'Nilai melebihi skor maksimal (%)', mx; end if;
  new.graded_by := auth.uid(); new.graded_at := now();
  return new;
end;
$$;
create trigger grades_fill before insert or update on public.grades for each row execute function public.grades_fill();

-- ---------------------------------------------------------------- RLS
alter table public.modules         enable row level security;
alter table public.lessons         enable row level security;
alter table public.assignments     enable row level security;
alter table public.submissions     enable row level security;
alter table public.grades          enable row level security;
alter table public.announcements   enable row level security;
alter table public.quizzes         enable row level security;
alter table public.quiz_questions  enable row level security;
alter table public.quiz_keys       enable row level security;
alter table public.quiz_attempts   enable row level security;

-- Pola baca: pengelola kelas melihat semua; anggota kelas (siswa, wali) hanya yang sudah terbit.
create policy modules_read on public.modules for select to authenticated
  using (public.manages_class(class_id) or (published and public.can_view_class(class_id)));
create policy modules_write on public.modules for all to authenticated
  using (public.teaches_class(class_id)) with check (public.teaches_class(class_id));

create policy lessons_read on public.lessons for select to authenticated
  using (public.manages_class(class_id) or (published and public.can_view_class(class_id)
         and exists (select 1 from public.modules m where m.id = module_id and m.published)));
create policy lessons_write on public.lessons for all to authenticated
  using (public.teaches_class(class_id)) with check (public.teaches_class(class_id));

create policy assignments_read on public.assignments for select to authenticated
  using (public.manages_class(class_id) or (published and public.can_view_class(class_id)));
create policy assignments_write on public.assignments for all to authenticated
  using (public.teaches_class(class_id)) with check (public.teaches_class(class_id) and created_by = auth.uid());

-- Pengumpulan: siswa hanya miliknya; guru kelas semua; wali milik anaknya.
create policy submissions_read on public.submissions for select to authenticated
  using (student_id = auth.uid() or public.manages_class(class_id) or public.is_guardian_of(student_id));
create policy submissions_insert on public.submissions for insert to authenticated
  with check (student_id = auth.uid() and public.enrolled_in(class_id) and public.assignment_published(assignment_id));
create policy submissions_update on public.submissions for update to authenticated
  using (student_id = auth.uid() and not public.submission_graded(id))
  with check (student_id = auth.uid() and public.enrolled_in(class_id));

create policy grades_read on public.grades for select to authenticated
  using (public.manages_class(class_id)
         or (select s.student_id from public.submission_info(submission_id) s) = auth.uid()
         or public.is_guardian_of((select s.student_id from public.submission_info(submission_id) s)));
create policy grades_write on public.grades for all to authenticated
  using (public.teaches_class(class_id))
  with check (public.teaches_class((select s.class_id from public.submission_info(submission_id) s)));

create policy announcements_read on public.announcements for select to authenticated
  using (public.can_view_class(class_id));
create policy announcements_write on public.announcements for all to authenticated
  using (public.teaches_class(class_id)) with check (public.teaches_class(class_id) and created_by = auth.uid());

create policy quizzes_read on public.quizzes for select to authenticated
  using (public.manages_class(class_id) or (published and public.can_view_class(class_id)));
create policy quizzes_write on public.quizzes for all to authenticated
  using (public.teaches_class(class_id)) with check (public.teaches_class(class_id));

create policy quiz_questions_read on public.quiz_questions for select to authenticated
  using (public.manages_class(public.quiz_class(quiz_id))
         or (public.quiz_published(quiz_id) and public.enrolled_in(public.quiz_class(quiz_id))));
create policy quiz_questions_write on public.quiz_questions for all to authenticated
  using (public.teaches_class(public.quiz_class(quiz_id))) with check (public.teaches_class(public.quiz_class(quiz_id)));

-- Kunci jawaban: hanya guru kelas (siswa memakai quiz_review()).
create policy quiz_keys_all on public.quiz_keys for all to authenticated
  using (public.teaches_class(public.quiz_class((select qq.quiz_id from public.quiz_questions qq where qq.id = question_id))))
  with check (public.teaches_class(public.quiz_class((select qq.quiz_id from public.quiz_questions qq where qq.id = question_id))));

-- Percobaan kuis: hanya lewat submit_quiz(); dibaca siswa pemilik, guru kelas, wali.
create policy quiz_attempts_read on public.quiz_attempts for select to authenticated
  using (student_id = auth.uid() or public.manages_class(public.quiz_class(quiz_id)) or public.is_guardian_of(student_id));

-- Guru kelas boleh mengubah nama/mapel kelasnya (bukan sekolah/tahun ajaran).
create policy classes_teacher_update on public.classes for update to authenticated
  using (public.teaches_class(id)) with check (public.teaches_class(id));

-- ---------------------------------------------------------------- penyimpanan foto karya (Supabase Storage)
-- Bucket privat. Jalur berkas: <class_id>/<assignment_id>/<student_id>/<nama>.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('karya', 'karya', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create or replace function public.karya_path_ok(p_name text, p_write boolean) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare parts text[] := string_to_array(p_name, '/'); cls uuid; asg uuid; stu uuid;
begin
  if cardinality(parts) <> 4 then return false; end if;
  begin cls := parts[1]::uuid; asg := parts[2]::uuid; stu := parts[3]::uuid;
  exception when others then return false; end;
  if not exists (select 1 from public.assignments a where a.id = asg and a.class_id = cls) then return false; end if;
  if p_write then
    return stu = auth.uid() and public.enrolled_in(cls) and public.assignment_published(asg)
       and not exists (select 1 from public.submissions s join public.grades g on g.submission_id = s.id
                       where s.assignment_id = asg and s.student_id = stu);
  end if;
  return stu = auth.uid() or public.manages_class(cls) or public.is_guardian_of(stu);
end;
$$;

create policy karya_read on storage.objects for select to authenticated
  using (bucket_id = 'karya' and public.karya_path_ok(name, false));
create policy karya_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'karya' and public.karya_path_ok(name, true));
create policy karya_delete on storage.objects for delete to authenticated
  using (bucket_id = 'karya' and public.karya_path_ok(name, true));

-- ---------------------------------------------------------------- hak (grant)
grant select, insert, update, delete on public.modules, public.lessons, public.assignments, public.announcements,
  public.quizzes, public.quiz_questions, public.quiz_keys to authenticated;
grant select, insert on public.submissions to authenticated;
grant update (body, images) on public.submissions to authenticated;
grant select, insert, update, delete on public.grades to authenticated;
grant select on public.quiz_attempts to authenticated;
grant update (name, subject) on public.classes to authenticated;
-- Kode guru rahasia: anggota sekolah (termasuk siswa) boleh membaca sekolah, tetapi tidak kolom teacher_code.
-- Kode dibaca lewat school_teacher_code() yang memeriksa peran.
revoke select on public.schools from authenticated;
grant select (id, name, slug, is_demo, created_at) on public.schools to authenticated;

-- Fungsi baru: cabut hak bawaan PUBLIC, lalu beri hanya ke pengguna login (fungsi lama tidak disentuh).
revoke execute on function public.gen_join_code(), public.can_view_class(uuid), public.manages_class(uuid), public.quiz_class(uuid),
  public.quiz_published(uuid), public.assignment_published(uuid), public.submission_graded(uuid), public.submission_info(uuid),
  public.create_school(text, text, boolean), public.rotate_teacher_code(uuid), public.school_teacher_code(uuid),
  public.create_class(uuid, text, int, text), public.set_class_join(uuid, boolean, boolean), public.join_with_code(text),
  public.class_roster(uuid), public.submit_quiz(uuid, jsonb), public.quiz_review(uuid), public.karya_path_ok(text, boolean),
  public.submissions_guard(), public.grades_fill() from public, anon;
grant execute on function public.can_view_class(uuid), public.manages_class(uuid), public.quiz_class(uuid),
  public.quiz_published(uuid), public.assignment_published(uuid), public.submission_graded(uuid), public.submission_info(uuid),
  public.create_school(text, text, boolean), public.rotate_teacher_code(uuid), public.school_teacher_code(uuid),
  public.create_class(uuid, text, int, text), public.set_class_join(uuid, boolean, boolean), public.join_with_code(text),
  public.class_roster(uuid), public.submit_quiz(uuid, jsonb), public.quiz_review(uuid), public.karya_path_ok(text, boolean)
  to authenticated;

-- ===== 20261130000005_jejak_karya.sql =====
-- RUPA EDU — Fase 4b: JEJAK KARYA (portofolio), kurasi, persetujuan wali, pameran, galeri publik.
-- Prinsip (Master Prompt §12–13):
--   * Karya siswa PRIBADI secara bawaan. Penayangan publik bersifat opt-in dan butuh tiga hal:
--     siswa memilih "publik", guru/admin sekolah mengkurasi, dan wali terverifikasi menyetujui.
--   * Publik tidak pernah melihat nama asli, sekolah, kelas, atau id pemilik: galeri dibaca lewat fungsi
--     yang hanya mengembalikan kolom aman dan nama tampilan pilihan siswa (disetujui wali).
--   * Mengubah isi karya yang sudah tayang membatalkan kurasi & persetujuan (harus ditinjau ulang).
--   * Wali ditautkan lewat kode wali sekali pakai yang dibuat guru kelas (berlaku 14 hari).

-- ---------------------------------------------------------------- kode wali
create table public.guardian_invites (
  code        text primary key check (code ~ '^[A-Z0-9]{8}$'),
  student_id  uuid not null references public.profiles (id) on delete cascade,
  school_id   uuid not null references public.schools (id) on delete cascade,
  created_by  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '14 days',
  used_by     uuid references public.profiles (id) on delete set null,
  used_at     timestamptz
);
create index guardian_invites_student_idx on public.guardian_invites (student_id);
alter table public.guardian_invites enable row level security; -- tanpa policy: hanya lewat fungsi

create or replace function public.create_guardian_invite(p_class uuid, p_student uuid)
returns table (invite_code text, valid_until timestamptz)
language plpgsql security definer set search_path = '' as $$
declare k text; s uuid := public.class_school(p_class);
begin
  if not public.manages_class(p_class) then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  if not exists (select 1 from public.enrollments e where e.class_id = p_class and e.student_id = p_student) then
    raise exception 'Siswa tidak terdaftar di kelas ini' using errcode = 'P0001';
  end if;
  -- Kode lama yang belum dipakai untuk siswa ini dibatalkan.
  delete from public.guardian_invites g where g.student_id = p_student and g.used_at is null;
  k := public.gen_join_code();
  insert into public.guardian_invites (code, student_id, school_id, created_by) values (k, p_student, s, auth.uid());
  perform public.log_event('guardian.invite', s, 'profiles', p_student::text, '{}'::jsonb);
  return query select g.code, g.expires_at from public.guardian_invites g where g.code = k;
end;
$$;

-- join_with_code kini juga menerima kode wali (urutan: kode guru → kode wali → kode kelas).
create or replace function public.join_with_code(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  s public.schools; c public.classes; g public.guardian_invites;
begin
  if auth.uid() is null then raise exception 'Harus masuk terlebih dahulu' using errcode = '42501'; end if;
  if v_code !~ '^[A-Z0-9]{8}$' then raise exception 'Kode tidak dikenali' using errcode = 'P0001'; end if;

  select * into s from public.schools where teacher_code = v_code;
  if found then
    insert into public.memberships (user_id, school_id, role) values (auth.uid(), s.id, 'teacher') on conflict do nothing;
    perform public.log_event('join.teacher', s.id, 'schools', s.id::text, '{}'::jsonb);
    return jsonb_build_object('kind', 'guru', 'school_id', s.id, 'class_id', null);
  end if;

  select * into g from public.guardian_invites gi where gi.code = v_code for update;
  if found then
    if g.used_at is not null or g.expires_at < now() then
      raise exception 'Kode wali sudah dipakai atau kedaluwarsa. Minta kode baru ke guru kelas.' using errcode = 'P0001';
    end if;
    if g.student_id = auth.uid() then raise exception 'Kode wali tidak bisa dipakai oleh siswa itu sendiri' using errcode = 'P0001'; end if;
    insert into public.memberships (user_id, school_id, role) values (auth.uid(), g.school_id, 'guardian') on conflict do nothing;
    insert into public.guardian_links (guardian_id, student_id, school_id, verified_at)
      values (auth.uid(), g.student_id, g.school_id, now())
      on conflict (guardian_id, student_id) do update set verified_at = now();
    update public.guardian_invites set used_by = auth.uid(), used_at = now() where guardian_invites.code = g.code;
    perform public.log_event('join.guardian', g.school_id, 'profiles', g.student_id::text, '{}'::jsonb);
    return jsonb_build_object('kind', 'wali', 'school_id', g.school_id, 'class_id', null);
  end if;

  select * into c from public.classes where join_code = v_code and join_enabled;
  if not found then raise exception 'Kode tidak dikenali' using errcode = 'P0001'; end if;
  if public.has_school_role(c.school_id, array['teacher', 'school_admin']::public.app_role[]) then
    raise exception 'Akun guru atau admin tidak bisa bergabung sebagai siswa' using errcode = 'P0001';
  end if;
  insert into public.memberships (user_id, school_id, role) values (auth.uid(), c.school_id, 'student') on conflict do nothing;
  insert into public.enrollments (class_id, student_id) values (c.id, auth.uid()) on conflict do nothing;
  perform public.log_event('join.student', c.school_id, 'classes', c.id::text, '{}'::jsonb);
  return jsonb_build_object('kind', 'siswa', 'school_id', c.school_id, 'class_id', c.id);
end;
$$;

-- Wali melihat profil (nama) anak yang terhubung; dipakai di halaman wali.
create or replace function public.my_children() returns table (student_id uuid, display_name text, school_name text)
language sql stable security definer set search_path = '' as $$
  select g.student_id, p.display_name, s.name from public.guardian_links g
  join public.profiles p on p.id = g.student_id join public.schools s on s.id = g.school_id
  where g.guardian_id = auth.uid() and g.verified_at is not null order by p.display_name;
$$;

-- ---------------------------------------------------------------- karya
create type public.artwork_visibility as enum ('pribadi', 'sekolah', 'publik');

create table public.artworks (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  school_id      uuid references public.schools (id) on delete set null,
  title          text not null check (char_length(title) between 1 and 120),
  description    text not null default '' check (char_length(description) <= 4000), -- cerita proses & refleksi
  technique      text not null default '' check (char_length(technique) <= 120),
  materials      text not null default '' check (char_length(materials) <= 200),
  made_on        date,
  images         text[] not null default '{}' check (cardinality(images) <= 8),
  submission_id  uuid references public.submissions (id) on delete set null,
  visibility     public.artwork_visibility not null default 'pribadi',
  public_credit  text not null default 'Siswa RUPA EDU' check (char_length(public_credit) between 1 and 60),
  curation       text not null default 'belum' check (curation in ('belum', 'menunggu', 'disetujui', 'ditolak')),
  curation_note  text check (char_length(curation_note) <= 500),
  curated_by     uuid references public.profiles (id) on delete set null,
  curated_at     timestamptz,
  guardian_ok_by uuid references public.profiles (id) on delete set null,
  guardian_ok_at timestamptz,
  published_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index artworks_owner_idx on public.artworks (owner_id, created_at desc);
create index artworks_school_idx on public.artworks (school_id, visibility);
create index artworks_public_idx on public.artworks (published_at desc) where published_at is not null;

create table public.artwork_comments (
  id          uuid primary key default gen_random_uuid(),
  artwork_id  uuid not null references public.artworks (id) on delete cascade,
  author_id   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 2000),
  created_at  timestamptz not null default now()
);
create index artwork_comments_idx on public.artwork_comments (artwork_id, created_at);

create table public.exhibitions (
  id           uuid primary key default gen_random_uuid(),
  school_id    uuid not null references public.schools (id) on delete cascade,
  title        text not null check (char_length(title) between 2 and 120),
  description  text not null default '' check (char_length(description) <= 2000),
  visibility   text not null default 'sekolah' check (visibility in ('sekolah', 'publik')),
  published    boolean not null default false,
  created_by   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now()
);
create index exhibitions_school_idx on public.exhibitions (school_id);

create table public.exhibition_items (
  exhibition_id  uuid not null references public.exhibitions (id) on delete cascade,
  artwork_id     uuid not null references public.artworks (id) on delete cascade,
  position       int not null default 0,
  primary key (exhibition_id, artwork_id)
);

-- ---------------------------------------------------------------- fungsi bantu
create or replace function public.is_student_anywhere(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m where m.user_id = p_user and m.role = 'student');
$$;

-- Guru siswa pemilik, admin sekolah karya, super admin.
create or replace function public.curates_artwork(p_owner uuid, p_school uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.teaches_student(p_owner)
      or (p_school is not null and public.has_school_role(p_school, array['school_admin']::public.app_role[]))
      or public.is_super_admin();
$$;

-- Tiga syarat tayang publik.
create or replace function public.artwork_is_public(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.artworks a where a.id = p_id and a.visibility = 'publik' and a.curation = 'disetujui'
                 and (a.guardian_ok_at is not null or not public.is_student_anywhere(a.owner_id)));
$$;

-- Lingkar pribadi: pemilik, wali, guru, admin sekolah.
create or replace function public.artwork_private_access(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.artworks a where a.id = p_id
                 and (a.owner_id = auth.uid() or public.is_guardian_of(a.owner_id) or public.curates_artwork(a.owner_id, a.school_id)));
$$;

create or replace function public.can_see_artwork(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.artwork_private_access(p_id)
      or exists (select 1 from public.artworks a where a.id = p_id and a.visibility in ('sekolah', 'publik')
                 and a.school_id is not null and public.is_school_member(a.school_id))
      or public.artwork_is_public(p_id);
$$;

-- ---------------------------------------------------------------- penjaga karya
create or replace function public.artworks_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare via_rpc boolean := coalesce(current_setting('rupa.artwork_rpc', true), '') = '1'; prev timestamptz;
begin
  if tg_op = 'UPDATE' then prev := old.published_at; end if;
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.owner_id := auth.uid(); end if;
    new.curation := 'belum'; new.curation_note := null; new.curated_by := null; new.curated_at := null;
    new.guardian_ok_by := null; new.guardian_ok_at := null; new.published_at := null;
    if new.school_id is null then
      select m.school_id into new.school_id from public.memberships m
      where m.user_id = new.owner_id and m.school_id is not null order by (m.role = 'student') desc, m.created_at limit 1;
    elsif not exists (select 1 from public.memberships m where m.user_id = new.owner_id and m.school_id = new.school_id) then
      raise exception 'Sekolah tidak sesuai dengan akun' using errcode = '42501';
    end if;
    if new.submission_id is not null and not exists (select 1 from public.submissions s where s.id = new.submission_id and s.student_id = new.owner_id) then
      raise exception 'Pengumpulan bukan milik Anda' using errcode = '42501';
    end if;
    if new.visibility = 'publik' then new.curation := 'menunggu'; end if;
  else
    new.id := old.id; new.owner_id := old.owner_id; new.created_at := old.created_at;
    if not via_rpc then
      new.curation_note := old.curation_note; new.curated_by := old.curated_by; new.curated_at := old.curated_at;
      new.guardian_ok_by := old.guardian_ok_by; new.guardian_ok_at := old.guardian_ok_at; new.curation := old.curation;
      -- Isi berubah atau visibilitas berubah: tinjauan diulang.
      if (new.title, new.description, new.technique, new.materials, new.made_on, new.images, new.public_credit, new.visibility)
         is distinct from (old.title, old.description, old.technique, old.materials, old.made_on, old.images, old.public_credit, old.visibility) then
        new.curation := case when new.visibility = 'publik' then 'menunggu' else 'belum' end;
        new.curation_note := null; new.curated_by := null; new.curated_at := null;
        new.guardian_ok_by := null; new.guardian_ok_at := null;
      end if;
    end if;
    new.updated_at := now();
  end if;
  -- Foto hanya dari folder karya ini.
  if exists (select 1 from unnest(new.images) p where p !~ ('^jejak/' || new.id::text || '/[A-Za-z0-9_.-]{1,80}$')) then
    raise exception 'Alamat foto tidak valid' using errcode = '22023';
  end if;
  new.published_at := case when new.visibility = 'publik' and new.curation = 'disetujui'
                                 and (new.guardian_ok_at is not null or not public.is_student_anywhere(new.owner_id))
                            then coalesce(prev, now()) else null end;
  return new;
end;
$$;
create trigger artworks_guard before insert or update on public.artworks
  for each row execute function public.artworks_guard();

-- ---------------------------------------------------------------- RPC: kurasi & persetujuan wali
create or replace function public.curate_artwork(p_id uuid, p_ok boolean, p_note text default null) returns public.artworks
language plpgsql security definer set search_path = '' as $$
declare a public.artworks;
begin
  select * into a from public.artworks where id = p_id for update;
  if not found or not public.curates_artwork(a.owner_id, a.school_id) then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  if a.owner_id = auth.uid() then raise exception 'Karya sendiri tidak bisa dikurasi sendiri' using errcode = '42501'; end if;
  if a.visibility <> 'publik' then raise exception 'Hanya karya yang diajukan publik yang dikurasi' using errcode = 'P0001'; end if;
  perform set_config('rupa.artwork_rpc', '1', true);
  update public.artworks set curation = case when p_ok then 'disetujui' else 'ditolak' end,
    curation_note = nullif(trim(coalesce(p_note, '')), ''), curated_by = auth.uid(), curated_at = now()
  where id = p_id returning * into a;
  perform set_config('rupa.artwork_rpc', '', true);
  perform public.log_event(case when p_ok then 'artwork.curate_ok' else 'artwork.curate_no' end, a.school_id, 'artworks', p_id::text, '{}'::jsonb);
  return a;
end;
$$;

create or replace function public.guardian_artwork(p_id uuid, p_ok boolean) returns public.artworks
language plpgsql security definer set search_path = '' as $$
declare a public.artworks;
begin
  select * into a from public.artworks where id = p_id for update;
  if not found or not exists (select 1 from public.guardian_links g where g.guardian_id = auth.uid() and g.student_id = a.owner_id and g.verified_at is not null) then
    raise exception 'Hanya wali terverifikasi yang bisa memberi persetujuan' using errcode = '42501';
  end if;
  if p_ok and a.visibility <> 'publik' then raise exception 'Karya ini tidak diajukan untuk publik' using errcode = 'P0001'; end if;
  perform set_config('rupa.artwork_rpc', '1', true);
  update public.artworks set guardian_ok_by = case when p_ok then auth.uid() end, guardian_ok_at = case when p_ok then now() end
  where id = p_id returning * into a;
  perform set_config('rupa.artwork_rpc', '', true);
  -- Catatan persetujuan tidak pernah dihapus; pencabutan adalah baris baru.
  insert into public.consent_records (subject_user_id, granted_by, school_id, purpose, granted, note)
  values (a.owner_id, auth.uid(), a.school_id, 'publikasi_karya', p_ok, 'karya:' || p_id::text);
  perform public.log_event(case when p_ok then 'artwork.guardian_ok' else 'artwork.guardian_revoke' end, a.school_id, 'artworks', p_id::text, '{}'::jsonb);
  return a;
end;
$$;

-- Antrean kurasi untuk guru/admin: karya yang diajukan publik dan bisa ia kurasi.
create or replace function public.curation_queue()
returns table (id uuid, title text, owner_name text, images text[], guardian_ok boolean, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.id, a.title, p.display_name, a.images, a.guardian_ok_at is not null, a.updated_at
  from public.artworks a join public.profiles p on p.id = a.owner_id
  where a.curation = 'menunggu' and a.owner_id <> auth.uid() and public.curates_artwork(a.owner_id, a.school_id)
  order by a.updated_at;
$$;

-- Nama pemilik karya untuk lingkar pribadi dan anggota sekolah yang boleh melihat karyanya.
create or replace function public.artwork_owner_name(p_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select p.display_name from public.artworks a join public.profiles p on p.id = a.owner_id
  where a.id = p_id and public.can_see_artwork(a.id)
    and (public.artwork_private_access(a.id) or (a.visibility in ('sekolah', 'publik') and public.is_school_member(a.school_id)));
$$;

-- ---------------------------------------------------------------- galeri publik (kolom aman saja)
create or replace function public.gallery_list(p_limit int default 24, p_offset int default 0)
returns table (id uuid, title text, description text, technique text, materials text, made_on date, images text[], credit text, published_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.id, a.title, a.description, a.technique, a.materials, a.made_on, a.images, a.public_credit, a.published_at
  from public.artworks a where a.published_at is not null and public.artwork_is_public(a.id)
  order by a.published_at desc limit least(greatest(p_limit, 1), 60) offset greatest(p_offset, 0);
$$;

create or replace function public.gallery_item(p_id uuid)
returns table (id uuid, title text, description text, technique text, materials text, made_on date, images text[], credit text, published_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.id, a.title, a.description, a.technique, a.materials, a.made_on, a.images, a.public_credit, a.published_at
  from public.artworks a where a.id = p_id and public.artwork_is_public(a.id);
$$;

create or replace function public.public_exhibitions()
returns table (id uuid, title text, description text, artworks bigint, cover text)
language sql stable security definer set search_path = '' as $$
  select e.id, e.title, e.description, count(a.id),
         (array_agg(a.images[1] order by i.position, a.published_at) filter (where cardinality(a.images) > 0))[1]
  from public.exhibitions e
  join public.exhibition_items i on i.exhibition_id = e.id
  join public.artworks a on a.id = i.artwork_id and public.artwork_is_public(a.id)
  where e.published and e.visibility = 'publik'
  group by e.id order by max(e.created_at) desc;
$$;

create or replace function public.public_exhibition(p_id uuid)
returns table (exhibition_title text, exhibition_description text, id uuid, title text, technique text, images text[], credit text)
language sql stable security definer set search_path = '' as $$
  select e.title, e.description, a.id, a.title, a.technique, a.images, a.public_credit
  from public.exhibitions e
  join public.exhibition_items i on i.exhibition_id = e.id
  join public.artworks a on a.id = i.artwork_id and public.artwork_is_public(a.id)
  where e.id = p_id and e.published and e.visibility = 'publik'
  order by i.position, a.published_at;
$$;

-- ---------------------------------------------------------------- penjaga pameran
create or replace function public.exhibition_items_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare e public.exhibitions; a public.artworks;
begin
  select * into e from public.exhibitions where id = new.exhibition_id;
  select * into a from public.artworks where id = new.artwork_id;
  if a.school_id is distinct from e.school_id then raise exception 'Karya harus dari sekolah yang sama' using errcode = 'P0001'; end if;
  if a.visibility = 'pribadi' then raise exception 'Karya pribadi tidak bisa dipamerkan' using errcode = 'P0001'; end if;
  return new;
end;
$$;
create trigger exhibition_items_guard before insert or update on public.exhibition_items
  for each row execute function public.exhibition_items_guard();

create or replace function public.manages_exhibition(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.exhibitions e where e.id = p_id
                 and (public.has_school_role(e.school_id, array['teacher', 'school_admin']::public.app_role[]) or public.is_super_admin()));
$$;

-- ---------------------------------------------------------------- RLS
alter table public.artworks enable row level security;
alter table public.artwork_comments enable row level security;
alter table public.exhibitions enable row level security;
alter table public.exhibition_items enable row level security;

-- Diperiksa dari kolom baris (bukan lookup id) agar INSERT … RETURNING juga lolos.
create policy artworks_select on public.artworks for select to authenticated
  using (owner_id = auth.uid() or public.is_guardian_of(owner_id) or public.curates_artwork(owner_id, school_id)
         or (visibility in ('sekolah', 'publik') and school_id is not null and public.is_school_member(school_id)));
create policy artworks_insert on public.artworks for insert to authenticated with check (owner_id = auth.uid());
create policy artworks_update on public.artworks for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy artworks_delete on public.artworks for delete to authenticated
  using (owner_id = auth.uid() or (school_id is not null and public.has_school_role(school_id, array['school_admin']::public.app_role[])) or public.is_super_admin());

create policy artwork_comments_select on public.artwork_comments for select to authenticated using (public.artwork_private_access(artwork_id));
create policy artwork_comments_insert on public.artwork_comments for insert to authenticated
  with check (author_id = auth.uid() and public.artwork_private_access(artwork_id));
create policy artwork_comments_delete on public.artwork_comments for delete to authenticated using (author_id = auth.uid());

create policy exhibitions_select on public.exhibitions for select to authenticated
  using (public.is_super_admin() or (public.is_school_member(school_id)
         and (published or public.has_school_role(school_id, array['teacher', 'school_admin']::public.app_role[]))));
create policy exhibitions_write on public.exhibitions for all to authenticated
  using (public.has_school_role(school_id, array['teacher', 'school_admin']::public.app_role[]) or public.is_super_admin())
  with check (public.has_school_role(school_id, array['teacher', 'school_admin']::public.app_role[]) or public.is_super_admin());

create policy exhibition_items_select on public.exhibition_items for select to authenticated
  using (exists (select 1 from public.exhibitions e where e.id = exhibition_id) and public.can_see_artwork(artwork_id));
create policy exhibition_items_write on public.exhibition_items for all to authenticated
  using (public.manages_exhibition(exhibition_id)) with check (public.manages_exhibition(exhibition_id) and public.can_see_artwork(artwork_id));

-- ---------------------------------------------------------------- foto karya: bucket "karya", folder jejak/<id karya>/
create or replace function public.jejak_path_ok(p_name text, p_write boolean) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare parts text[] := string_to_array(p_name, '/'); aid uuid;
begin
  if cardinality(parts) <> 3 or parts[1] <> 'jejak' then return false; end if;
  begin aid := parts[2]::uuid; exception when others then return false; end;
  if p_write then return exists (select 1 from public.artworks a where a.id = aid and a.owner_id = auth.uid()); end if;
  return public.can_see_artwork(aid);
end;
$$;

create policy jejak_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'karya' and public.jejak_path_ok(name, false));
create policy jejak_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'karya' and public.jejak_path_ok(name, true));
create policy jejak_delete on storage.objects for delete to authenticated
  using (bucket_id = 'karya' and public.jejak_path_ok(name, true));

-- ---------------------------------------------------------------- hak (grant)
grant select, delete on public.artworks to authenticated;
grant insert (title, description, technique, materials, made_on, visibility, public_credit, school_id, submission_id) on public.artworks to authenticated;
grant update (title, description, technique, materials, made_on, images, visibility, public_credit) on public.artworks to authenticated;
grant select, insert, delete on public.artwork_comments to authenticated;
grant select, insert, update, delete on public.exhibitions, public.exhibition_items to authenticated;

revoke execute on function public.create_guardian_invite(uuid, uuid), public.my_children(), public.is_student_anywhere(uuid),
  public.curates_artwork(uuid, uuid), public.artwork_is_public(uuid), public.artwork_private_access(uuid), public.can_see_artwork(uuid),
  public.artworks_guard(), public.curate_artwork(uuid, boolean, text), public.guardian_artwork(uuid, boolean),
  public.gallery_list(int, int), public.gallery_item(uuid), public.public_exhibitions(), public.public_exhibition(uuid),
  public.exhibition_items_guard(), public.manages_exhibition(uuid), public.jejak_path_ok(text, boolean),
  public.curation_queue(), public.artwork_owner_name(uuid) from public, anon;
grant execute on function public.create_guardian_invite(uuid, uuid), public.my_children(), public.is_student_anywhere(uuid),
  public.curates_artwork(uuid, uuid), public.artwork_is_public(uuid), public.artwork_private_access(uuid), public.can_see_artwork(uuid),
  public.curate_artwork(uuid, boolean, text), public.guardian_artwork(uuid, boolean), public.manages_exhibition(uuid),
  public.jejak_path_ok(text, boolean), public.curation_queue(), public.artwork_owner_name(uuid) to authenticated;
-- Galeri publik dan foto karya publik terbuka untuk pengunjung tanpa login.
grant execute on function public.gallery_list(int, int), public.gallery_item(uuid), public.public_exhibitions(),
  public.public_exhibition(uuid), public.jejak_path_ok(text, boolean), public.can_see_artwork(uuid),
  public.artwork_is_public(uuid), public.artwork_private_access(uuid), public.is_student_anywhere(uuid), public.curates_artwork(uuid, uuid) to anon;

-- ===== 20261130000006_absensi_notifikasi.sql =====
-- RUPA EDU — Fase 5a: absensi dan notifikasi dalam aplikasi.
-- Absensi (Master Prompt §11): sesi dibuka guru; siswa hadir dengan kode yang BERGANTI tiap 30 detik
-- (ditampilkan sebagai QR/angka di layar kelas), atau dicatat guru. Status: hadir, terlambat, izin, sakit, alpa.
-- Koreksi guru selalu tercatat di audit. Tanpa biometrik/pengenalan wajah.
-- Notifikasi: dibuat oleh pemicu database saat ada tugas/kuis/pengumuman terbit, nilai keluar, dan keputusan karya.
-- Satu notifikasi per (pengguna, jenis, objek) sehingga tidak dobel. Pengingat tenggat dihitung saat dibaca (tanpa penjadwal).

create type public.attendance_status as enum ('hadir', 'terlambat', 'izin', 'sakit', 'alpa');

create table public.attendance_sessions (
  id           uuid primary key default gen_random_uuid(),
  class_id     uuid not null references public.classes (id) on delete cascade,
  title        text not null default 'Pertemuan' check (char_length(title) between 1 and 120),
  starts_at    timestamptz not null default now(),
  late_after   int not null default 15 check (late_after between 0 and 240), -- menit
  open         boolean not null default true,
  secret       text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_by   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now()
);
create index attendance_sessions_class_idx on public.attendance_sessions (class_id, starts_at desc);

create table public.attendance_records (
  session_id  uuid not null references public.attendance_sessions (id) on delete cascade,
  class_id    uuid not null references public.classes (id) on delete cascade,
  student_id  uuid not null references public.profiles (id) on delete cascade,
  status      public.attendance_status not null,
  method      text not null check (method in ('kode', 'guru')),
  note        text check (char_length(note) <= 300),
  recorded_at timestamptz not null default now(),
  recorded_by uuid references public.profiles (id) on delete set null,
  primary key (session_id, student_id)
);
create index attendance_records_student_idx on public.attendance_records (student_id, recorded_at desc);

-- Kode 6 angka untuk jendela 30 detik ke-n.
create or replace function public.attendance_code_at(p_secret text, p_window bigint) returns text
language sql immutable set search_path = '' as $$
  select lpad((('x' || substr(md5(p_secret || ':' || p_window::text), 1, 8))::bit(32)::bigint % 1000000)::text, 6, '0');
$$;

create or replace function public.attendance_current_code(p_session uuid)
returns table (code text, seconds_left int)
language plpgsql security definer set search_path = '' as $$
declare s public.attendance_sessions; w bigint := floor(extract(epoch from now()) / 30);
begin
  select * into s from public.attendance_sessions where id = p_session;
  if not found or not public.manages_class(s.class_id) then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  if not s.open then raise exception 'Sesi sudah ditutup' using errcode = 'P0001'; end if;
  return query select public.attendance_code_at(s.secret, w), (30 - (floor(extract(epoch from now()))::bigint % 30))::int;
end;
$$;

create or replace function public.open_attendance(p_class uuid, p_title text default 'Pertemuan', p_late_after int default 15)
returns uuid language plpgsql security definer set search_path = '' as $$
declare sid uuid;
begin
  if not public.manages_class(p_class) then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  insert into public.attendance_sessions (class_id, title, late_after, created_by)
  values (p_class, coalesce(nullif(trim(p_title), ''), 'Pertemuan'), greatest(0, least(coalesce(p_late_after, 15), 240)), auth.uid())
  returning id into sid;
  perform public.log_event('attendance.open', public.class_school(p_class), 'attendance_sessions', sid::text, '{}'::jsonb);
  return sid;
end;
$$;

-- Siswa mencatat kehadiran dengan kode yang sedang tampil (atau satu jendela sebelumnya, toleransi jam HP).
create or replace function public.check_in(p_session uuid, p_code text) returns public.attendance_status
language plpgsql security definer set search_path = '' as $$
declare s public.attendance_sessions; w bigint := floor(extract(epoch from now()) / 30);
        c text := regexp_replace(coalesce(p_code, ''), '[^0-9]', '', 'g'); st public.attendance_status; prev public.attendance_records;
begin
  select * into s from public.attendance_sessions where id = p_session;
  if not found or not public.enrolled_in(s.class_id) then raise exception 'Sesi tidak ditemukan' using errcode = '42501'; end if;
  if not s.open then raise exception 'Sesi absensi sudah ditutup' using errcode = 'P0001'; end if;
  if c not in (public.attendance_code_at(s.secret, w), public.attendance_code_at(s.secret, w - 1)) then
    raise exception 'Kode salah atau sudah berganti. Lihat kode terbaru di layar.' using errcode = 'P0001';
  end if;
  select * into prev from public.attendance_records where session_id = p_session and student_id = auth.uid();
  if found and prev.method = 'guru' then return prev.status; end if; -- catatan guru tidak ditimpa
  st := case when now() > s.starts_at + make_interval(mins => s.late_after) then 'terlambat' else 'hadir' end;
  insert into public.attendance_records (session_id, class_id, student_id, status, method, recorded_by)
  values (p_session, s.class_id, auth.uid(), st, 'kode', auth.uid())
  on conflict (session_id, student_id) do nothing;
  return coalesce((select r.status from public.attendance_records r where r.session_id = p_session and r.student_id = auth.uid()), st);
end;
$$;

-- Guru mencatat atau mengoreksi status; selalu diaudit (status lama → baru).
create or replace function public.set_attendance(p_session uuid, p_student uuid, p_status public.attendance_status, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare s public.attendance_sessions; old public.attendance_status;
begin
  select * into s from public.attendance_sessions where id = p_session;
  if not found or not public.manages_class(s.class_id) then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  if not exists (select 1 from public.enrollments e where e.class_id = s.class_id and e.student_id = p_student) then
    raise exception 'Siswa tidak terdaftar di kelas ini' using errcode = 'P0001';
  end if;
  select r.status into old from public.attendance_records r where r.session_id = p_session and r.student_id = p_student;
  insert into public.attendance_records (session_id, class_id, student_id, status, method, note, recorded_by, recorded_at)
  values (p_session, s.class_id, p_student, p_status, 'guru', nullif(trim(coalesce(p_note, '')), ''), auth.uid(), now())
  on conflict (session_id, student_id) do update set status = excluded.status, method = 'guru', note = excluded.note,
    recorded_by = excluded.recorded_by, recorded_at = excluded.recorded_at;
  perform public.log_event('attendance.set', public.class_school(s.class_id), 'attendance_records', p_session::text || ':' || p_student::text,
                           jsonb_build_object('dari', old, 'menjadi', p_status));
end;
$$;

-- Tutup sesi; siswa yang belum tercatat bisa ditandai alpa sekaligus.
create or replace function public.close_attendance(p_session uuid, p_mark_absent boolean default false) returns int
language plpgsql security definer set search_path = '' as $$
declare s public.attendance_sessions; n int := 0;
begin
  select * into s from public.attendance_sessions where id = p_session;
  if not found or not public.manages_class(s.class_id) then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  update public.attendance_sessions set open = false where id = p_session;
  if p_mark_absent then
    insert into public.attendance_records (session_id, class_id, student_id, status, method, recorded_by)
    select p_session, s.class_id, e.student_id, 'alpa', 'guru', auth.uid() from public.enrollments e
    where e.class_id = s.class_id
      and not exists (select 1 from public.attendance_records r where r.session_id = p_session and r.student_id = e.student_id);
    get diagnostics n = row_count;
  end if;
  perform public.log_event('attendance.close', public.class_school(s.class_id), 'attendance_sessions', p_session::text, jsonb_build_object('alpa', n));
  return n;
end;
$$;

create or replace function public.reopen_attendance(p_session uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.attendance_sessions;
begin
  select * into s from public.attendance_sessions where id = p_session;
  if not found or not public.manages_class(s.class_id) then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  update public.attendance_sessions set open = true where id = p_session;
  perform public.log_event('attendance.reopen', public.class_school(s.class_id), 'attendance_sessions', p_session::text, '{}'::jsonb);
end;
$$;

alter table public.attendance_sessions enable row level security;
alter table public.attendance_records enable row level security;
create policy attendance_sessions_select on public.attendance_sessions for select to authenticated using (public.can_view_class(class_id));
create policy attendance_sessions_delete on public.attendance_sessions for delete to authenticated using (public.manages_class(class_id));
create policy attendance_records_select on public.attendance_records for select to authenticated
  using (student_id = auth.uid() or public.is_guardian_of(student_id) or public.manages_class(class_id));

-- ---------------------------------------------------------------- notifikasi
create table public.notifications (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('tugas', 'kuis', 'pengumuman', 'nilai', 'kurasi', 'persetujuan_wali', 'materi')),
  ref_id      uuid not null,
  title       text not null check (char_length(title) <= 200),
  body        text not null default '' check (char_length(body) <= 500),
  link        text not null check (link ~ '^/[A-Za-z0-9/_?=&#.-]*$'),
  created_at  timestamptz not null default now(),
  read_at     timestamptz,
  unique (user_id, kind, ref_id)
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
create policy notifications_select on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_delete on public.notifications for delete to authenticated using (user_id = auth.uid());

-- Kirim ke semua siswa kelas (dan walinya bila p_guardians).
create or replace function public.notify_class(p_class uuid, p_kind text, p_ref uuid, p_title text, p_body text, p_link text, p_guardians boolean)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, kind, ref_id, title, body, link)
  select u, p_kind, p_ref, left(p_title, 200), left(coalesce(p_body, ''), 500), p_link from (
    select e.student_id as u from public.enrollments e where e.class_id = p_class
    union
    select g.guardian_id from public.enrollments e join public.guardian_links g on g.student_id = e.student_id and g.verified_at is not null
    where e.class_id = p_class and p_guardians
  ) x
  on conflict (user_id, kind, ref_id) do nothing;
$$;

create or replace function public.notify_publish() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cname text;
begin
  if not new.published or (tg_op = 'UPDATE' and old.published) then return new; end if;
  select c.name into cname from public.classes c where c.id = new.class_id;
  if tg_table_name = 'assignments' then
    perform public.notify_class(new.class_id, 'tugas', new.id, 'Tugas baru: ' || new.title, cname, '/kelas/' || new.class_id || '/tugas/' || new.id, false);
  elsif tg_table_name = 'quizzes' then
    perform public.notify_class(new.class_id, 'kuis', new.id, 'Kuis baru: ' || new.title, cname, '/kelas/' || new.class_id || '/kuis/' || new.id, false);
  elsif tg_table_name = 'lessons' then
    perform public.notify_class(new.class_id, 'materi', new.id, 'Materi baru: ' || new.title, cname, '/kelas/' || new.class_id || '/materi/' || new.id, false);
  end if;
  return new;
end;
$$;
create trigger notify_assignments after insert or update of published on public.assignments for each row execute function public.notify_publish();
create trigger notify_quizzes after insert or update of published on public.quizzes for each row execute function public.notify_publish();
create trigger notify_lessons after insert or update of published on public.lessons for each row execute function public.notify_publish();

create or replace function public.notify_announcement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.notify_class(new.class_id, 'pengumuman', new.id, 'Pengumuman: ' || new.title, left(new.body, 200), '/kelas/' || new.class_id, true);
  return new;
end;
$$;
create trigger notify_announcements after insert on public.announcements for each row execute function public.notify_announcement();

create or replace function public.notify_grade() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s record;
begin
  select sb.student_id, sb.class_id, a.id as aid, a.title, a.max_points into s
  from public.submissions sb join public.assignments a on a.id = sb.assignment_id where sb.id = new.submission_id;
  insert into public.notifications (user_id, kind, ref_id, title, body, link)
  select u, 'nilai', new.submission_id, 'Nilai keluar: ' || s.title, 'Nilai ' || new.score || '/' || s.max_points,
         '/kelas/' || s.class_id || '/tugas/' || s.aid
  from (select s.student_id as u union select g.guardian_id from public.guardian_links g where g.student_id = s.student_id and g.verified_at is not null) x
  on conflict (user_id, kind, ref_id) do update set body = excluded.body, created_at = now(), read_at = null;
  return new;
end;
$$;
create trigger notify_grades after insert or update of score on public.grades for each row execute function public.notify_grade();

-- Karya: keputusan kurasi → pemilik; pengajuan publik → wali (minta persetujuan).
create or replace function public.notify_artwork() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.curation is distinct from old.curation and new.curation in ('disetujui', 'ditolak') then
    insert into public.notifications (user_id, kind, ref_id, title, body, link)
    values (new.owner_id, 'kurasi', new.id, case when new.curation = 'disetujui' then 'Karya lolos kurasi: ' else 'Karya perlu diperbaiki: ' end || new.title,
            coalesce(new.curation_note, ''), '/karya/' || new.id)
    on conflict (user_id, kind, ref_id) do update set title = excluded.title, body = excluded.body, created_at = now(), read_at = null;
  end if;
  if new.visibility = 'publik' and new.guardian_ok_at is null and (old.visibility is distinct from 'publik' or old.guardian_ok_at is not null or new.curation = 'menunggu' and old.curation <> 'menunggu') then
    insert into public.notifications (user_id, kind, ref_id, title, body, link)
    select g.guardian_id, 'persetujuan_wali', new.id, 'Minta persetujuan: ' || new.title, 'Anak Anda ingin menampilkan karya ini di Galeri.', '/karya/' || new.id
    from public.guardian_links g where g.student_id = new.owner_id and g.verified_at is not null
    on conflict (user_id, kind, ref_id) do update set created_at = now(), read_at = null;
  end if;
  return new;
end;
$$;
create trigger notify_artworks after update on public.artworks for each row execute function public.notify_artwork();

-- Pengingat tenggat (dihitung saat dibaca): tugas/kuis terbit yang belum dikerjakan, tenggat ≤ 3 hari ke depan atau lewat ≤ 7 hari.
create or replace function public.my_reminders()
returns table (kind text, id uuid, class_id uuid, class_name text, title text, due_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select 'tugas', a.id, a.class_id, c.name, a.title, a.due_at from public.assignments a
  join public.enrollments e on e.class_id = a.class_id and e.student_id = auth.uid()
  join public.classes c on c.id = a.class_id
  where a.published and a.due_at between now() - interval '7 days' and now() + interval '3 days'
    and not exists (select 1 from public.submissions s where s.assignment_id = a.id and s.student_id = auth.uid())
  union all
  select 'kuis', q.id, q.class_id, c.name, q.title, q.due_at from public.quizzes q
  join public.enrollments e on e.class_id = q.class_id and e.student_id = auth.uid()
  join public.classes c on c.id = q.class_id
  where q.published and q.due_at between now() and now() + interval '3 days'
    and not exists (select 1 from public.quiz_attempts t where t.quiz_id = q.id and t.student_id = auth.uid())
  order by due_at;
$$;

-- ---------------------------------------------------------------- hak
grant select (id, class_id, title, starts_at, late_after, open, created_by, created_at), delete on public.attendance_sessions to authenticated;
grant select on public.attendance_records to authenticated;
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

revoke execute on function public.attendance_code_at(text, bigint), public.attendance_current_code(uuid), public.open_attendance(uuid, text, int),
  public.check_in(uuid, text), public.set_attendance(uuid, uuid, public.attendance_status, text), public.close_attendance(uuid, boolean),
  public.reopen_attendance(uuid), public.notify_class(uuid, text, uuid, text, text, text, boolean), public.notify_publish(),
  public.notify_announcement(), public.notify_grade(), public.notify_artwork(), public.my_reminders() from public, anon;
grant execute on function public.attendance_current_code(uuid), public.open_attendance(uuid, text, int), public.check_in(uuid, text),
  public.set_attendance(uuid, uuid, public.attendance_status, text), public.close_attendance(uuid, boolean), public.reopen_attendance(uuid),
  public.my_reminders() to authenticated;

-- ===== 20261130000007_modul_ajar.sql =====
-- RUPA EDU — Alur modul ajar per bab (tanpa AI): kerangka dari bab buku + templat, disunting guru, lalu dikirim ke kelas.
-- Modul milik guru penyusunnya. Admin sekolah bisa membaca modul guru di sekolahnya (supervisi). Isi disimpan sebagai JSON yang divalidasi aplikasi.
create table public.lesson_plans (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  school_id   uuid references public.schools (id) on delete set null,
  book_id     uuid references public.books (id) on delete set null,
  chapter_id  uuid references public.book_chapters (id) on delete set null,
  title       text not null check (char_length(title) between 2 and 200),
  data        jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 400000),
  sent_class_id  uuid references public.classes (id) on delete set null,
  sent_module_id uuid references public.modules (id) on delete set null,
  sent_at     timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index lesson_plans_owner_idx on public.lesson_plans (owner_id, updated_at desc);

create or replace function public.lesson_plans_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.owner_id := auth.uid(); end if;
    if not exists (select 1 from public.memberships m where m.user_id = new.owner_id and m.role in ('teacher', 'school_admin', 'super_admin')) then
      raise exception 'Hanya guru yang bisa menyusun modul ajar' using errcode = '42501';
    end if;
    if new.school_id is not null and not public.has_school_role(new.school_id, array['teacher', 'school_admin']::public.app_role[]) then
      raise exception 'Bukan sekolah Anda' using errcode = '42501';
    end if;
    if new.school_id is null then
      select m.school_id into new.school_id from public.memberships m where m.user_id = new.owner_id and m.role in ('teacher', 'school_admin') and m.school_id is not null order by m.created_at limit 1;
    end if;
  else
    new.owner_id := old.owner_id; new.created_at := old.created_at;
    if new.sent_class_id is not null and new.sent_class_id is distinct from old.sent_class_id and not public.manages_class(new.sent_class_id) then
      raise exception 'Bukan kelas Anda' using errcode = '42501';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger lesson_plans_guard before insert or update on public.lesson_plans for each row execute function public.lesson_plans_guard();

alter table public.lesson_plans enable row level security;
create policy lesson_plans_select on public.lesson_plans for select to authenticated
  using (owner_id = auth.uid() or (school_id is not null and public.has_school_role(school_id, array['school_admin']::public.app_role[])) or public.is_super_admin());
create policy lesson_plans_insert on public.lesson_plans for insert to authenticated with check (owner_id = auth.uid());
create policy lesson_plans_update on public.lesson_plans for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy lesson_plans_delete on public.lesson_plans for delete to authenticated using (owner_id = auth.uid());

grant select, delete on public.lesson_plans to authenticated;
grant insert (title, data, book_id, chapter_id, school_id) on public.lesson_plans to authenticated;
grant update (title, data, sent_class_id, sent_module_id, sent_at) on public.lesson_plans to authenticated;
revoke execute on function public.lesson_plans_guard() from public, anon;

-- ===== 20261201000008_keamanan.sql =====
-- RUPA EDU — Tahap A keamanan: verifikasi dua langkah (TOTP) untuk peran pengelola.
-- Begitu super admin atau admin sekolah mengaktifkan 2FA, kewenangan pengelolanya hanya berlaku pada sesi
-- yang sudah lolos kode (aal2). Sesi yang hanya memakai kata sandi tetap bisa masuk sebagai pengguna biasa.
-- Ditegakkan di database, bukan hanya di tampilan.
create or replace function public.mfa_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified');
$$;

create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m where m.user_id = auth.uid() and m.role = 'super_admin') and public.mfa_ok();
$$;

create or replace function public.has_school_role(p_school uuid, p_roles public.app_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m
                 where m.user_id = auth.uid() and m.school_id = p_school and m.role = any (p_roles)
                   and (m.role <> 'school_admin' or public.mfa_ok()));
$$;

-- Status keamanan akun sendiri (untuk pengingat di antarmuka).
create or replace function public.my_security() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'mfa', exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'),
    'aal', coalesce(auth.jwt() ->> 'aal', 'aal1'),
    'manager', exists (select 1 from public.memberships m where m.user_id = auth.uid() and m.role in ('super_admin', 'school_admin', 'moderator')));
$$;

revoke execute on function public.mfa_ok(), public.my_security() from public, anon;
grant execute on function public.mfa_ok(), public.my_security() to authenticated;

-- ===== 20261201000009_moderasi_tantangan.sql =====
-- RUPA EDU — Tahap B: laporan & moderasi Galeri, tantangan kreatif (Master Prompt §12).
-- Keselamatan anak didahulukan: laporan "data pribadi anak" langsung menurunkan karya dari Galeri sampai ditinjau;
-- alasan lain menurunkan karya setelah 3 laporan terbuka. Peninjau: guru siswa/admin sekolah (kurator) dan moderator platform.

alter table public.artworks add column hidden_at timestamptz;
alter table public.artworks add column hidden_reason text check (char_length(hidden_reason) <= 300);

create or replace function public.artwork_is_public(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.artworks a where a.id = p_id and a.visibility = 'publik' and a.curation = 'disetujui' and a.hidden_at is null
                 and (a.guardian_ok_at is not null or not public.is_student_anywhere(a.owner_id)));
$$;

create type public.report_reason as enum ('data_pribadi', 'hak_cipta', 'tidak_pantas', 'lainnya');
create table public.artwork_reports (
  id           uuid primary key default gen_random_uuid(),
  artwork_id   uuid not null references public.artworks (id) on delete cascade,
  reporter_id  uuid references public.profiles (id) on delete set null,
  reason       public.report_reason not null,
  note         text not null default '' check (char_length(note) <= 1000),
  status       text not null default 'terbuka' check (status in ('terbuka', 'ditayangkan', 'diturunkan')),
  resolved_by  uuid references public.profiles (id) on delete set null,
  resolved_at  timestamptz,
  resolution   text check (char_length(resolution) <= 500),
  created_at   timestamptz not null default now()
);
create index artwork_reports_open_idx on public.artwork_reports (artwork_id) where status = 'terbuka';

create or replace function public.moderates_artwork(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.artworks a where a.id = p_id and public.curates_artwork(a.owner_id, a.school_id))
      or exists (select 1 from public.memberships m where m.user_id = auth.uid() and m.role = 'moderator')
      or public.is_super_admin();
$$;

-- Siapa pun (termasuk pengunjung tanpa login) boleh melapor karya yang tampil di Galeri. Dibatasi agar tidak disalahgunakan.
create or replace function public.report_artwork(p_id uuid, p_reason public.report_reason, p_note text default '') returns text
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not public.artwork_is_public(p_id) and not exists (select 1 from public.artworks a where a.id = p_id and a.hidden_at is not null) then
    raise exception 'Karya tidak ditemukan' using errcode = 'P0001';
  end if;
  select count(*) into n from public.artwork_reports where artwork_id = p_id and status = 'terbuka';
  if n >= 50 then return 'sudah_ditinjau'; end if;
  if auth.uid() is not null and exists (select 1 from public.artwork_reports r where r.artwork_id = p_id and r.reporter_id = auth.uid() and r.status = 'terbuka') then
    return 'sudah_dilaporkan';
  end if;
  insert into public.artwork_reports (artwork_id, reporter_id, reason, note) values (p_id, auth.uid(), p_reason, left(coalesce(p_note, ''), 1000));
  if p_reason = 'data_pribadi' or n + 1 >= 3 then
    update public.artworks set hidden_at = coalesce(hidden_at, now()), hidden_reason = coalesce(hidden_reason, 'Diturunkan sementara karena laporan; menunggu tinjauan.') where id = p_id;
  end if;
  insert into public.notifications (user_id, kind, ref_id, title, body, link)
  select distinct u, 'moderasi', p_id, 'Laporan karya di Galeri', 'Ada laporan baru yang perlu ditinjau.', '/karya/moderasi'
  from (select ct.user_id as u from public.artworks a join public.enrollments e on e.student_id = a.owner_id
          join public.class_teachers ct on ct.class_id = e.class_id where a.id = p_id
        union select m.user_id from public.artworks a join public.memberships m on m.school_id = a.school_id and m.role = 'school_admin' where a.id = p_id) x
  on conflict (user_id, kind, ref_id) do update set created_at = now(), read_at = null;
  -- Pelapor bisa tanpa login, jadi dicatat langsung (log_event mensyaratkan login).
  insert into public.audit_logs (actor_id, school_id, action, target_table, target_id, meta)
  select auth.uid(), a.school_id, 'artwork.report', 'artworks', p_id::text, jsonb_build_object('alasan', p_reason) from public.artworks a where a.id = p_id;
  return 'terkirim';
end;
$$;

create or replace function public.resolve_reports(p_artwork uuid, p_show boolean, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.artworks;
begin
  if not public.moderates_artwork(p_artwork) then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  select * into a from public.artworks where id = p_artwork;
  update public.artwork_reports set status = case when p_show then 'ditayangkan' else 'diturunkan' end,
    resolved_by = auth.uid(), resolved_at = now(), resolution = nullif(trim(coalesce(p_note, '')), '')
  where artwork_id = p_artwork and status = 'terbuka';
  perform set_config('rupa.artwork_rpc', '1', true);
  if p_show then
    update public.artworks set hidden_at = null, hidden_reason = null where id = p_artwork;
  else
    update public.artworks set hidden_at = coalesce(hidden_at, now()), hidden_reason = left(coalesce(nullif(trim(p_note), ''), 'Diturunkan setelah ditinjau.'), 300),
      curation = 'ditolak', curation_note = left(coalesce(nullif(trim(p_note), ''), 'Diturunkan dari Galeri setelah laporan ditinjau.'), 500) where id = p_artwork;
    insert into public.notifications (user_id, kind, ref_id, title, body, link)
    values (a.owner_id, 'moderasi', p_artwork, 'Karya diturunkan dari Galeri: ' || a.title, left(coalesce(p_note, ''), 500), '/karya/' || p_artwork)
    on conflict (user_id, kind, ref_id) do update set title = excluded.title, body = excluded.body, created_at = now(), read_at = null;
  end if;
  perform set_config('rupa.artwork_rpc', '', true);
  perform public.log_event(case when p_show then 'artwork.report_keep' else 'artwork.takedown' end, a.school_id, 'artworks', p_artwork::text, '{}'::jsonb);
end;
$$;

-- Pemilik tidak bisa menayangkan ulang karya yang diturunkan dengan menyunting (hidden_at tidak ada di izin kolom),
-- tetapi suntingan membuat kurasi diulang; penayangan kembali hanya lewat peninjau.

create or replace function public.moderation_queue()
returns table (artwork_id uuid, title text, images text[], owner_name text, hidden boolean, reasons text[], notes text[], reports bigint, first_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.id, a.title, a.images, p.display_name, a.hidden_at is not null,
         array_agg(distinct r.reason::text), array_remove(array_agg(nullif(r.note, '')), null), count(*), min(r.created_at)
  from public.artwork_reports r join public.artworks a on a.id = r.artwork_id join public.profiles p on p.id = a.owner_id
  where r.status = 'terbuka' and public.moderates_artwork(a.id)
  group by a.id, p.display_name order by bool_or(r.reason = 'data_pribadi') desc, min(r.created_at);
$$;

alter table public.artwork_reports enable row level security;
create policy artwork_reports_select on public.artwork_reports for select to authenticated using (public.moderates_artwork(artwork_id));

-- Notifikasi: tambah jenis 'moderasi' dan 'tantangan'.
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('tugas', 'kuis', 'pengumuman', 'nilai', 'kurasi', 'persetujuan_wali', 'materi', 'moderasi', 'tantangan'));

-- ---------------------------------------------------------------- tantangan kreatif
create table public.challenges (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid references public.schools (id) on delete cascade, -- null = tantangan platform (oleh super admin)
  title       text not null check (char_length(title) between 3 and 120),
  brief       text not null default '' check (char_length(brief) <= 4000),
  starts_on   date not null default current_date,
  ends_on     date not null,
  published   boolean not null default false,
  created_by  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  check (ends_on >= starts_on)
);
create table public.challenge_entries (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  artwork_id   uuid not null references public.artworks (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (challenge_id, artwork_id)
);

create or replace function public.manages_challenge(p_school uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when p_school is null then public.is_super_admin()
              else public.has_school_role(p_school, array['teacher', 'school_admin']::public.app_role[]) or public.is_super_admin() end;
$$;

create or replace function public.challenge_entries_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c public.challenges; a public.artworks;
begin
  select * into c from public.challenges where id = new.challenge_id;
  select * into a from public.artworks where id = new.artwork_id;
  if a.owner_id <> auth.uid() then raise exception 'Hanya pemilik karya yang bisa mengikutkan karyanya' using errcode = '42501'; end if;
  if not c.published or current_date not between c.starts_on and c.ends_on then raise exception 'Tantangan tidak sedang dibuka' using errcode = 'P0001'; end if;
  if c.school_id is not null and c.school_id is distinct from a.school_id then raise exception 'Tantangan ini khusus sekolah lain' using errcode = 'P0001'; end if;
  if a.visibility = 'pribadi' then raise exception 'Ubah visibilitas karya menjadi Sekolah atau Publik dulu' using errcode = 'P0001'; end if;
  return new;
end;
$$;
create trigger challenge_entries_guard before insert on public.challenge_entries for each row execute function public.challenge_entries_guard();

create or replace function public.notify_challenge() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.published and (tg_op = 'INSERT' or not old.published) and new.school_id is not null then
    insert into public.notifications (user_id, kind, ref_id, title, body, link)
    select m.user_id, 'tantangan', new.id, 'Tantangan kreatif: ' || new.title, 'Sampai ' || to_char(new.ends_on, 'DD-MM-YYYY'), '/karya/tantangan/' || new.id
    from public.memberships m where m.school_id = new.school_id and m.role = 'student'
    on conflict (user_id, kind, ref_id) do nothing;
  end if;
  return new;
end;
$$;
create trigger notify_challenges after insert or update of published on public.challenges for each row execute function public.notify_challenge();

-- Tantangan platform yang terbit dan karya publik di dalamnya bisa dilihat pengunjung lewat fungsi berkolom aman.
create or replace function public.public_challenges()
returns table (id uuid, title text, brief text, starts_on date, ends_on date, entries bigint)
language sql stable security definer set search_path = '' as $$
  select c.id, c.title, c.brief, c.starts_on, c.ends_on,
         (select count(*) from public.challenge_entries e where e.challenge_id = c.id and public.artwork_is_public(e.artwork_id))
  from public.challenges c where c.published and c.school_id is null order by c.ends_on desc;
$$;
create or replace function public.public_challenge_entries(p_id uuid)
returns table (id uuid, title text, images text[], credit text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.title, a.images, a.public_credit from public.challenge_entries e join public.challenges c on c.id = e.challenge_id
  join public.artworks a on a.id = e.artwork_id
  where e.challenge_id = p_id and c.published and c.school_id is null and public.artwork_is_public(a.id) order by e.created_at;
$$;

alter table public.challenges enable row level security;
alter table public.challenge_entries enable row level security;
create policy challenges_select on public.challenges for select to authenticated
  using ((published and (school_id is null or public.is_school_member(school_id))) or public.manages_challenge(school_id));
create policy challenges_write on public.challenges for all to authenticated
  using (public.manages_challenge(school_id)) with check (public.manages_challenge(school_id));
create policy challenge_entries_select on public.challenge_entries for select to authenticated using (public.can_see_artwork(artwork_id));
create policy challenge_entries_insert on public.challenge_entries for insert to authenticated with check (true);
create policy challenge_entries_delete on public.challenge_entries for delete to authenticated
  using (exists (select 1 from public.artworks a where a.id = artwork_id and a.owner_id = auth.uid()) or exists (select 1 from public.challenges c where c.id = challenge_id and public.manages_challenge(c.school_id)));

grant select on public.artwork_reports to authenticated;
grant select, insert, update, delete on public.challenges to authenticated;
grant select, insert, delete on public.challenge_entries to authenticated;

revoke execute on function public.moderates_artwork(uuid), public.report_artwork(uuid, public.report_reason, text), public.resolve_reports(uuid, boolean, text),
  public.moderation_queue(), public.manages_challenge(uuid), public.challenge_entries_guard(), public.notify_challenge(),
  public.public_challenges(), public.public_challenge_entries(uuid) from public, anon;
grant execute on function public.moderates_artwork(uuid), public.report_artwork(uuid, public.report_reason, text), public.resolve_reports(uuid, boolean, text),
  public.moderation_queue(), public.manages_challenge(uuid), public.public_challenges(), public.public_challenge_entries(uuid) to authenticated;
grant execute on function public.report_artwork(uuid, public.report_reason, text), public.public_challenges(), public.public_challenge_entries(uuid) to anon;

-- ===== 20261201000010_nusantara.sql =====
-- RUPA EDU — Tahap D: Warna Nusantara (§14). Memakai public_items dengan kolom budaya: daerah, kategori,
-- dan sumber tambahan. Setiap entri wajib bersumber (source_name/url) dan diterbitkan oleh staf (moderator/super admin).
alter table public.public_items add column region text check (char_length(region) <= 120);
alter table public.public_items add column culture_category text check (culture_category in ('motif', 'kriya', 'tekstil', 'arsitektur', 'seni_pertunjukan', 'museum', 'tokoh', 'teknik'));
alter table public.public_items add column extra_sources jsonb not null default '[]'::jsonb
  check (jsonb_typeof(extra_sources) = 'array' and jsonb_array_length(extra_sources) <= 10);
alter table public.public_items add column image_credit text check (char_length(image_credit) <= 300);
create index public_items_culture_idx on public.public_items (culture_category) where culture_category is not null;

-- Contoh awal Warna Nusantara: fakta pencatatan UNESCO, ringkasan ditulis RUPA EDU, sumber tertaut. Bukan demo.
insert into public.public_items (slug, title, summary, body, kind, topics, min_grade, source_name, source_url, license, published, region, culture_category, extra_sources)
values
('batik-indonesia', 'Batik Indonesia',
 'Kain bermotif yang dibuat dengan teknik rintang warna (malam/lilin), tercatat UNESCO sebagai warisan budaya takbenda sejak 2009.',
 E'Batik adalah teknik menghias kain dengan menutup bagian tertentu memakai malam (lilin) sebelum kain dicelup, sehingga bagian yang tertutup tidak terkena warna. Prosesnya umumnya: membuat pola, menutup dengan malam memakai canting atau cap, mencelup, lalu melepas malam.\n\nUNESCO mencatat Batik Indonesia dalam Daftar Representatif Warisan Budaya Takbenda Kemanusiaan pada 2009. Pada tahun yang sama, program pendidikan dan pelatihan batik untuk pelajar bersama Museum Batik Pekalongan dipilih dalam Register of Good Safeguarding Practices UNESCO.\n\nCoba proses tutup-celup di Art Lab RUPA EDU: /art-lab/batik.',
 'teknik', '{batik,tekstil,kriya,warisan budaya}', 4,
 'UNESCO Intangible Cultural Heritage: Indonesian Batik (00170)', 'https://ich.unesco.org/en/RL/00170',
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, 'Indonesia (antara lain Jawa)', 'tekstil',
 '[{"name":"UNESCO: Pendidikan dan pelatihan batik bersama Museum Batik Pekalongan (00318)","url":"https://ich.unesco.org/en/BSP/00318"},{"name":"Kemendikbud: Warisan Budaya Takbenda Indonesia yang tercatat UNESCO","url":"https://warisanbudaya.kemdikbud.go.id/?ichunesco"}]'),
('keris-indonesia', 'Keris Indonesia',
 'Senjata tikam bermata khas yang juga dihargai sebagai karya seni logam dan pusaka; tercatat UNESCO pada 2008.',
 E'Keris dibuat oleh empu melalui proses tempa logam berlapis. Bilahnya dikenal dengan pola pamor dan bentuk lurus atau berlekuk (luk). Selain bilah, keris memiliki bagian hulu (pegangan) dan warangka (sarung) yang sering diukir, sehingga keris juga dipelajari sebagai karya kriya logam dan kayu.\n\nUNESCO mencatat Keris Indonesia dalam Daftar Representatif Warisan Budaya Takbenda Kemanusiaan pada 2008.',
 'karya', '{keris,kriya logam,pusaka,warisan budaya}', 7,
 'UNESCO Intangible Cultural Heritage: Indonesian Kris (00112)', 'https://ich.unesco.org/en/RL/00112',
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, 'Indonesia', 'kriya',
 '[{"name":"Kemendikbud: Warisan Budaya Takbenda Indonesia yang tercatat UNESCO","url":"https://warisanbudaya.kemdikbud.go.id/?ichunesco"}]'),
('wayang', 'Wayang',
 'Seni pertunjukan boneka (antara lain wayang kulit dan wayang golek) yang memadukan seni rupa, cerita, dan musik; tercatat UNESCO pada 2008.',
 E'Dalam seni rupa, wayang dipelajari dari tokoh-tokohnya: wayang kulit dibuat dari kulit yang ditatah (dilubangi berpola) lalu disungging (diwarnai), sedangkan wayang golek berupa boneka kayu tiga dimensi. Bentuk, warna, dan ornamen setiap tokoh menggambarkan wataknya.\n\nUNESCO mencatat Pertunjukan Wayang dalam Daftar Representatif Warisan Budaya Takbenda Kemanusiaan pada 2008.\n\nLatihan terkait di Art Lab: tata cahaya panggung (/art-lab/panggung).',
 'karya', '{wayang,seni pertunjukan,ornamen,warisan budaya}', 4,
 'UNESCO Intangible Cultural Heritage: Wayang Puppet Theatre (00063)', 'https://ich.unesco.org/en/RL/00063',
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, 'Indonesia (antara lain Jawa dan Bali)', 'seni_pertunjukan',
 '[{"name":"Kemendikbud: Warisan Budaya Takbenda Indonesia yang tercatat UNESCO","url":"https://warisanbudaya.kemdikbud.go.id/?ichunesco"}]')
on conflict (slug) do nothing;

-- Explore: cari karya Galeri (hanya yang tayang publik, kolom aman).
create or replace function public.gallery_search(p_query text, p_limit int default 12)
returns table (id uuid, title text, technique text, images text[], credit text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.title, a.technique, a.images, a.public_credit from public.artworks a
  where a.published_at is not null and public.artwork_is_public(a.id)
    and (a.title ilike '%' || replace(replace(trim(p_query), '%', ''), '_', '') || '%' or a.technique ilike '%' || replace(replace(trim(p_query), '%', ''), '_', '') || '%')
    and char_length(trim(p_query)) >= 2
  order by a.published_at desc limit least(greatest(p_limit, 1), 30);
$$;
revoke execute on function public.gallery_search(text, int) from public;
grant execute on function public.gallery_search(text, int) to anon, authenticated;

-- ===== 20261201000011_paket_claude.sql =====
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

-- ===== 20261202000012_administrasi_guru.sql =====
-- RUPA EDU — Administrasi Guru, gelombang 1: Perencanaan (permintaan pemilik 2 Des 2026).
-- Lingkup: guru Seni Rupa SMA Alfa Centauri; sekolah lain dibuka oleh super admin (fitur per sekolah).
-- RUPA tidak menjalankan AI. CP diambil dari dokumen resmi yang dimuat super admin; TP/ATP disusun lewat paket Claude
-- lalu ditempel balik; minggu efektif dihitung dari kalender akademik yang diunggah dan dikonfirmasi sekolah.

-- ---------------------------------------------------------------- fitur per sekolah (dibuka super admin)
create table public.school_features (
  school_id   uuid not null references public.schools (id) on delete cascade,
  feature     text not null check (feature in ('administrasi_guru')),
  enabled_by  uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  primary key (school_id, feature)
);
alter table public.school_features enable row level security;
create policy school_features_read on public.school_features for select to authenticated
  using (public.is_school_member(school_id) or public.is_super_admin());
create policy school_features_write on public.school_features for insert to authenticated with check (public.is_super_admin());
create policy school_features_delete on public.school_features for delete to authenticated using (public.is_super_admin());
grant select, delete on public.school_features to authenticated;
grant insert (school_id, feature) on public.school_features to authenticated;

create or replace function public.has_feature(p_school uuid, p_feature text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.school_features f where f.school_id = p_school and f.feature = p_feature);
$$;

-- Staf sekolah = guru atau admin sekolah (bukan siswa/wali).
create or replace function public.is_school_staff(p_school uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_school_role(p_school, array['teacher', 'school_admin']::public.app_role[]) or public.is_super_admin();
$$;
create or replace function public.manages_school(p_school uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_school_role(p_school, array['school_admin']::public.app_role[]) or public.is_super_admin();
$$;

-- ---------------------------------------------------------------- profil & format dokumen sekolah (kop)
create table public.school_profiles (
  school_id    uuid primary key references public.schools (id) on delete cascade,
  nama_resmi   text not null check (char_length(nama_resmi) between 2 and 200),
  npsn         text check (npsn is null or npsn ~ '^[0-9]{8}$'),
  alamat       text check (char_length(alamat) <= 300),
  kota         text check (char_length(kota) <= 80),
  kontak       text check (char_length(kontak) <= 200),
  yayasan      text check (char_length(yayasan) <= 200),
  kepala_nama  text check (char_length(kepala_nama) <= 120),
  kepala_nip   text check (char_length(kepala_nip) <= 40),
  logo_path    text check (logo_path is null or logo_path ~ '^[0-9a-f-]{36}/logo/[A-Za-z0-9._-]{1,120}$'),
  format_path  text check (format_path is null or format_path ~ '^[0-9a-f-]{36}/format/[A-Za-z0-9._-]{1,120}$'),
  updated_at   timestamptz not null default now(),
  updated_by   uuid references public.profiles (id) on delete set null default auth.uid()
);
alter table public.school_profiles enable row level security;
create policy school_profiles_read on public.school_profiles for select to authenticated using (public.is_school_staff(school_id));
create policy school_profiles_insert on public.school_profiles for insert to authenticated with check (public.manages_school(school_id));
create policy school_profiles_update on public.school_profiles for update to authenticated using (public.manages_school(school_id)) with check (public.manages_school(school_id));
grant select on public.school_profiles to authenticated;
grant insert (school_id, nama_resmi, npsn, alamat, kota, kontak, yayasan, kepala_nama, kepala_nip, logo_path, format_path) on public.school_profiles to authenticated;
grant update (nama_resmi, npsn, alamat, kota, kontak, yayasan, kepala_nama, kepala_nip, logo_path, format_path) on public.school_profiles to authenticated;

-- ---------------------------------------------------------------- Capaian Pembelajaran resmi (rujukan bersama)
create table public.cp_reference (
  id            uuid primary key default gen_random_uuid(),
  mapel         text not null check (mapel in ('seni_rupa')),
  fase          text not null check (fase in ('A', 'B', 'C', 'D', 'E', 'F')),
  kelas         text not null check (char_length(kelas) between 1 and 60),
  capaian_umum  text not null check (char_length(capaian_umum) between 10 and 6000),
  elemen        jsonb not null check (jsonb_typeof(elemen) = 'array' and pg_column_size(elemen) < 60000),
  rasional      text check (char_length(rasional) <= 12000),
  sumber        text not null check (char_length(sumber) between 10 and 400),
  halaman       text check (char_length(halaman) <= 60),
  diperiksa     boolean not null default false,
  updated_at    timestamptz not null default now(),
  updated_by    uuid references public.profiles (id) on delete set null default auth.uid(),
  unique (mapel, fase)
);
alter table public.cp_reference enable row level security;
create policy cp_reference_read on public.cp_reference for select to authenticated using (true);
create policy cp_reference_write on public.cp_reference for insert to authenticated with check (public.is_super_admin());
create policy cp_reference_update on public.cp_reference for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin());
grant select on public.cp_reference to authenticated;
grant insert (mapel, fase, kelas, capaian_umum, elemen, rasional, sumber, halaman, diperiksa) on public.cp_reference to authenticated;
grant update (kelas, capaian_umum, elemen, rasional, sumber, halaman, diperiksa) on public.cp_reference to authenticated;

-- ---------------------------------------------------------------- kalender akademik per sekolah per tahun ajaran
create table public.academic_calendars (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null references public.schools (id) on delete cascade,
  tahun_ajaran  text not null check (tahun_ajaran ~ '^20[0-9]{2}/20[0-9]{2}$'),
  file_path     text check (file_path is null or file_path ~ '^[0-9a-f-]{36}/kalender/[A-Za-z0-9._-]{1,120}$'),
  data          jsonb check (data is null or (jsonb_typeof(data) = 'object' and pg_column_size(data) < 100000)),
  dikonfirmasi  boolean not null default false,
  updated_at    timestamptz not null default now(),
  updated_by    uuid references public.profiles (id) on delete set null default auth.uid(),
  unique (school_id, tahun_ajaran)
);
alter table public.academic_calendars enable row level security;
create policy academic_calendars_read on public.academic_calendars for select to authenticated using (public.is_school_staff(school_id));
create policy academic_calendars_insert on public.academic_calendars for insert to authenticated with check (public.manages_school(school_id));
create policy academic_calendars_update on public.academic_calendars for update to authenticated using (public.manages_school(school_id)) with check (public.manages_school(school_id));
create policy academic_calendars_delete on public.academic_calendars for delete to authenticated using (public.manages_school(school_id));
grant select, delete on public.academic_calendars to authenticated;
grant insert (school_id, tahun_ajaran, file_path, data, dikonfirmasi) on public.academic_calendars to authenticated;
grant update (file_path, data, dikonfirmasi) on public.academic_calendars to authenticated;

-- ---------------------------------------------------------------- Data Kelas Saya + perencanaan (TP/ATP) per guru
create table public.teaching_assignments (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  school_id      uuid not null references public.schools (id) on delete cascade,
  tahun_ajaran   text not null check (tahun_ajaran ~ '^20[0-9]{2}/20[0-9]{2}$'),
  mapel          text not null default 'seni_rupa' check (mapel in ('seni_rupa')),
  fase           text not null check (fase in ('E', 'F')),
  tingkat        text not null check (tingkat in ('X', 'XI', 'XII')),
  rombel         text[] not null check (cardinality(rombel) between 1 and 20 and array_to_string(rombel, '') ~ '^[A-Za-z0-9 ._-]*$'),
  jp_per_minggu  smallint not null check (jp_per_minggu between 1 and 10),
  menit_per_jp   smallint not null default 45 check (menit_per_jp between 30 and 60),
  guru_nama      text not null check (char_length(guru_nama) between 2 and 120),
  guru_nip       text check (char_length(guru_nip) <= 40),
  perencanaan    jsonb check (perencanaan is null or (jsonb_typeof(perencanaan) = 'object' and pg_column_size(perencanaan) < 300000)),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (owner_id, tahun_ajaran, tingkat, mapel)
);
create index teaching_assignments_school_idx on public.teaching_assignments (school_id, tahun_ajaran);

create or replace function public.teaching_assignments_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.owner_id := auth.uid(); end if;
    if not public.has_school_role(new.school_id, array['teacher', 'school_admin']::public.app_role[]) and not public.is_super_admin() then
      raise exception 'Bukan sekolah Anda' using errcode = '42501';
    end if;
    if not public.has_feature(new.school_id, 'administrasi_guru') then
      raise exception 'Administrasi Guru belum dibuka untuk sekolah ini. Hubungi super admin RUPA EDU.' using errcode = '42501';
    end if;
  else
    new.owner_id := old.owner_id; new.school_id := old.school_id; new.created_at := old.created_at;
  end if;
  if (new.fase = 'E') <> (new.tingkat = 'X') then
    raise exception 'Fase E untuk kelas X; fase F untuk kelas XI dan XII' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger teaching_assignments_guard before insert or update on public.teaching_assignments for each row execute function public.teaching_assignments_guard();

alter table public.teaching_assignments enable row level security;
create policy teaching_assignments_select on public.teaching_assignments for select to authenticated
  using (owner_id = auth.uid() or public.manages_school(school_id));
create policy teaching_assignments_insert on public.teaching_assignments for insert to authenticated with check (owner_id = auth.uid());
create policy teaching_assignments_update on public.teaching_assignments for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy teaching_assignments_delete on public.teaching_assignments for delete to authenticated using (owner_id = auth.uid());
grant select, delete on public.teaching_assignments to authenticated;
grant insert (school_id, tahun_ajaran, mapel, fase, tingkat, rombel, jp_per_minggu, menit_per_jp, guru_nama, guru_nip, perencanaan) on public.teaching_assignments to authenticated;
grant update (fase, tingkat, rombel, jp_per_minggu, menit_per_jp, guru_nama, guru_nip, perencanaan) on public.teaching_assignments to authenticated;

-- ---------------------------------------------------------------- berkas: logo, format contoh, kalender (bucket privat)
-- Jalur: <school_id>/(logo|format|kalender)/<nama>. Dibaca staf sekolah; ditulis admin sekolah / super admin.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('administrasi', 'administrasi', false, 10485760, array[
  'image/png', 'image/jpeg', 'image/webp', 'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do nothing;

create or replace function public.administrasi_path_ok(p_name text, p_write boolean) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare parts text[] := string_to_array(p_name, '/'); sch uuid;
begin
  if cardinality(parts) <> 3 or parts[2] not in ('logo', 'format', 'kalender') then return false; end if;
  begin sch := parts[1]::uuid; exception when others then return false; end;
  if p_write then return public.manages_school(sch); end if;
  return public.is_school_staff(sch);
end;
$$;
create policy administrasi_read on storage.objects for select to authenticated
  using (bucket_id = 'administrasi' and public.administrasi_path_ok(name, false));
create policy administrasi_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'administrasi' and public.administrasi_path_ok(name, true));
create policy administrasi_delete on storage.objects for delete to authenticated
  using (bucket_id = 'administrasi' and public.administrasi_path_ok(name, true));

revoke execute on function public.has_feature(uuid, text), public.is_school_staff(uuid), public.manages_school(uuid),
  public.teaching_assignments_guard(), public.administrasi_path_ok(text, boolean) from public, anon;
grant execute on function public.has_feature(uuid, text), public.is_school_staff(uuid), public.manages_school(uuid),
  public.administrasi_path_ok(text, boolean) to authenticated;

-- ===== 20261202000013_kop_cp.sql =====
-- RUPA EDU — Administrasi Guru: kop mengikuti contoh surat sekolah + CP Fase F dari dokumen sekolah (2 Des 2026).

-- Kop: baris akreditasi dan warna kop (contoh SK sekolah: teks & garis kop berwarna biru tua).
alter table public.school_profiles
  add column akreditasi text check (char_length(akreditasi) <= 60),
  add column warna_kop  text check (warna_kop is null or warna_kop ~ '^[0-9A-Fa-f]{6}$');
grant insert (akreditasi, warna_kop), update (akreditasi, warna_kop) on public.school_profiles to authenticated;

-- Cap waktu "diperbarui" diisi database (ditampilkan sebagai tanda tersimpan di halaman pengaturan).
create or replace function public.touch_updated() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := clock_timestamp(); new.updated_by := coalesce(auth.uid(), new.updated_by); return new; end;
$$;
revoke execute on function public.touch_updated() from public, anon;
create trigger school_profiles_touch before update on public.school_profiles for each row execute function public.touch_updated();
create trigger academic_calendars_touch before update on public.academic_calendars for each row execute function public.touch_updated();
create trigger cp_reference_touch before update on public.cp_reference for each row execute function public.touch_updated();

-- CP Fase F Seni Rupa: disalin kata per kata dari dokumen yang dikirim pemilik. Dokumen itu berjudul
-- "Keputusan Kepala BSKAP Nomor 032/H/KR/2024", sedangkan acuan yang berlaku sejak Juli 2025 adalah 046/H/KR/2025;
-- karena itu "diperiksa" = false sampai super admin mencocokkannya. Tidak menimpa CP yang sudah diisi.
insert into public.cp_reference (mapel, fase, kelas, capaian_umum, elemen, rasional, sumber, halaman, diperiksa, updated_by)
values ('seni_rupa', 'F', $cp$Umumnya untuk Kelas XI–XII SMA/MA/Program Paket C$cp$, $cp$Pada akhir Fase F, peserta didik mampu secara mandiri mengembangkan gagasan kreatif berdasarkan hasil riset, pengalaman, minat, fenomena sosial, budaya, lingkungan, perkembangan ilmu pengetahuan, teknologi, dan isu global untuk menghasilkan karya seni rupa yang inovatif, komunikatif, estetis, serta memiliki nilai personal maupun sosial.

Peserta didik mampu memilih, memadukan, dan mengembangkan unsur rupa, prinsip desain, gaya, media, teknik, material, serta teknologi secara tepat sesuai tujuan penciptaan karya. Peserta didik mampu mengevaluasi proses kreatifnya secara kritis, mempresentasikan karya menggunakan bahasa seni rupa yang tepat, memberikan dan menerima umpan balik secara konstruktif, serta menunjukkan tanggung jawab terhadap dampak karya seni bagi masyarakat, budaya, lingkungan, dan kehidupan berkelanjutan.$cp$, $cp$[{"nama": "Mengalami (Experiencing)", "deskripsi": "Peserta didik menganalisis unsur rupa, prinsip desain, gaya, makna, fungsi, konteks budaya, serta perkembangan seni rupa lokal, nasional, dan global. Peserta didik melakukan eksplorasi berbagai referensi sebagai dasar pengembangan gagasan berkarya secara kritis dan kreatif."}, {"nama": "Merefleksikan (Reflecting)", "deskripsi": "Peserta didik mengevaluasi proses dan hasil penciptaan karya seni rupa secara kritis, objektif, dan mendalam. Peserta didik mempresentasikan karya menggunakan istilah seni rupa yang tepat, memberikan argumentasi terhadap konsep penciptaan karya, serta memberikan dan menerima umpan balik secara konstruktif."}, {"nama": "Berpikir dan Bekerja Artistik (Thinking and Working Artistically)", "deskripsi": "Peserta didik mengembangkan gagasan berdasarkan riset, observasi, pengalaman, serta berbagai sumber inspirasi. Peserta didik merancang proses kreatif, memilih media, teknik, material, dan teknologi yang sesuai, bekerja secara mandiri maupun kolaboratif, serta mampu mengelola keseluruhan proses penciptaan karya secara bertanggung jawab."}, {"nama": "Menciptakan (Making/ Creating)", "deskripsi": "Peserta didik menciptakan karya seni rupa yang inovatif berdasarkan hasil pengembangan gagasan pribadi maupun hasil kajian terhadap berbagai referensi. Karya menunjukkan penguasaan unsur rupa, prinsip desain, teknik, media, material, serta pemanfaatan teknologi sesuai kebutuhan penciptaan karya."}, {"nama": "Berdampak (Impacting)", "deskripsi": "Peserta didik menghasilkan karya seni rupa yang merespons isu sosial, budaya, lingkungan, kemanusiaan, maupun perkembangan zaman sehingga memberikan manfaat, membangun kesadaran, menginspirasi masyarakat, serta menunjukkan tanggung jawab sebagai warga negara yang berbudaya dan berkelanjutan."}]$cp$::jsonb, $cp$Mata pelajaran Seni dan Budaya merupakan wahana untuk menumbuhkan kepekaan peserta didik terhadap keindahan. Kepekaan terhadap keindahan membantu seseorang untuk dapat memaknai hidupnya dan menjalani hidupnya dengan optimal. Pembelajaran seni sangat penting untuk membangun kemampuan olah rasa peserta didik, sehingga mereka mampu meregulasi dirinya, memiliki sifat mencintai keindahan, menghargai keberagaman, dan menjunjung perdamaian.

Mata pelajaran Seni dan Budaya berfokus pada kemampuan seseorang untuk merespons sebuah situasi atau konflik melalui visual (seni rupa), bunyi (seni musik), pola dan gerak (seni tari), dan kesatuan gerak, ekspresi, dan suara (seni teater).

Pembelajaran seni rupa mendorong terbentuknya Profil Pelajar Pancasila melalui pembiasaan berpikir terbuka, kreatif, apresiatif, empatik, menghargai kearifan lokal dan kebinekaan global, mengolah rasa, serta mengembangkan nilai estetika, logika, dan etika. Pembelajaran seni rupa memberikan pengalaman mengamati, menikmati keindahan, dan mengalami proses refleksi diri untuk diekspresikan menjadi karya seni rupa yang berdampak bagi diri, lingkungan, maupun masyarakat.$cp$,
  $cp$Dokumen CP Fase F Seni Rupa dari SMA Alfa Centauri, berjudul "Keputusan Kepala BSKAP Nomor 032/H/KR/2024" (diterima 2 Des 2026); belum dicocokkan dengan Keputusan Kepala BSKAP Nomor 046/H/KR/2025$cp$, null, false, null)
on conflict (mapel, fase) do nothing;

-- ===== 20261203000014_asesmen_nilai.sql =====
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

-- ===== 20261204000015_nusantara_isi.sql =====
-- RUPA EDU — Isi Warna Nusantara: 75 entri bersumber, mencakup 38 provinsi + entri nasional (tokoh, museum, teknik).
-- Ringkasan ditulis ulang oleh RUPA EDU dengan kata-kata sendiri; fakta mengacu pada sumber tertaut. Tanpa foto (lisensi).
-- Aman dijalankan ulang. Kolom budaya dibuat bila migrasi 10 belum dijalankan.
alter table public.public_items add column if not exists region text check (char_length(region) <= 120);
alter table public.public_items add column if not exists culture_category text check (culture_category in ('motif', 'kriya', 'tekstil', 'arsitektur', 'seni_pertunjukan', 'museum', 'tokoh', 'teknik'));
alter table public.public_items add column if not exists extra_sources jsonb not null default '[]'::jsonb check (jsonb_typeof(extra_sources) = 'array' and jsonb_array_length(extra_sources) <= 10);
alter table public.public_items add column if not exists image_credit text check (char_length(image_credit) <= 300);
create index if not exists public_items_culture_idx on public.public_items (culture_category) where culture_category is not null;
create index if not exists public_items_region_idx on public.public_items (region) where culture_category is not null;

insert into public.public_items (slug, title, summary, body, kind, topics, min_grade, source_name, source_url, license, published, region, culture_category, extra_sources)
values
($q$tari-saman$q$, $q$Tari Saman$q$,
 $q$Tari duduk dari dataran tinggi Gayo, Aceh, dengan gerak tangan dan badan yang serempak diiringi syair; tercatat UNESCO dalam Daftar Warisan yang Memerlukan Pelindungan Mendesak (2011).$q$,
 $q$Saman ditarikan dalam posisi duduk berbaris. Penari menepuk dada, paha, dan tangan sambil melantunkan syair, sehingga tubuh penari sendiri menjadi sumber irama. Kekompakan gerak menjadi daya tarik utamanya.

Dalam pelajaran seni rupa, Saman dapat diamati dari pola susunan penari, pengulangan gerak (ritme), dan busana serta ragam hias Gayo yang dikenakan.

UNESCO mencatat Tari Saman pada 2011 dalam Daftar Warisan Budaya Takbenda yang Memerlukan Pelindungan Mendesak.$q$,
 $q$karya$q$::public.content_kind, $q${"saman","tari","gayo","warisan budaya","ritme"}$q$::text[], 4,
 $q$UNESCO Intangible Cultural Heritage: Saman dance (00509)$q$, $q$https://ich.unesco.org/en/USL/saman-dance-00509$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Aceh$q$, $q$seni_pertunjukan$q$, $q$[]$q$::jsonb),
($q$rencong-aceh$q$, $q$Rencong$q$,
 $q$Senjata tikam khas Aceh yang kini dikenakan sebagai pelengkap busana adat dan lambang kehormatan; dibuat oleh pandai besi dengan keterampilan turun-temurun.$q$,
 $q$Rencong memiliki bilah bermata satu dengan bentuk yang khas. Kini rencong lebih banyak hadir sebagai pelengkap busana adat pada upacara, misalnya pernikahan, dan sebagai simbol keberanian serta identitas masyarakat Aceh.

Sebagai karya kriya logam, rencong menarik dipelajari dari bentuk bilah, hulu (pegangan), dan sarungnya yang dapat dihias. Ada beberapa jenis rencong, antara lain meupucok, meucugek, meukuree, dan pudoi.

Pembuatannya membutuhkan keterampilan pandai besi tradisional; upaya regenerasi perajin dilakukan agar tradisi ini tidak hilang.$q$,
 $q$karya$q$::public.content_kind, $q${"rencong","kriya logam","aceh","senjata tradisional"}$q$::text[], 7,
 $q$Indonesia Travel (Kemenparekraf): Rencong, the Traditional Weapon of Aceh$q$, $q$https://www.indonesia.travel/id-id/travel-ideas/culture/rencong-the-traditional-weapon-of-aceh-province/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Aceh$q$, $q$kriya$q$, $q$[{"name": "Republika: Pemuda Aceh dilatih membuat rencong (2021)", "url": "https://news.republika.co.id/berita/r0x7vh425/pemuda-aceh-dilatih-membuat-rencong"}]$q$::jsonb),
($q$ulos-batak$q$, $q$Ulos$q$,
 $q$Kain tenun tradisional masyarakat Batak di Sumatera Utara yang dipakai dan diberikan dalam upacara adat sebagai lambang doa, kasih, dan restu; ditetapkan sebagai Warisan Budaya Takbenda Indonesia pada 2014.$q$,
 $q$Ulos ditenun dengan tangan dan memiliki banyak jenis, masing-masing dengan kegunaan upacara tertentu. Tindakan memberikan ulos disebut mangulosi, lambang kasih sayang dan restu dari pemberi kepada penerima, misalnya dalam pernikahan.

Dalam seni rupa, ulos dapat dipelajari dari susunan garis, warna, dan motif tenunnya, serta bagaimana kerumitan motif dapat menandakan kedudukan dalam adat.

Ulos ditetapkan sebagai Warisan Budaya Takbenda Indonesia pada 17 Oktober 2014.$q$,
 $q$karya$q$::public.content_kind, $q${"ulos","tenun","batak","tekstil"}$q$::text[], 4,
 $q$Antara Sumut: Ulos ditetapkan sebagai warisan budaya nasional takbenda (2014)$q$, $q$https://sumut.antaranews.com/berita/169350/keseriusan-jr-saragih-supaya-ulos-mendunia$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sumatera Utara$q$, $q$tekstil$q$, $q$[{"name": "RRI: The Function of Ulos Cloth in Batak Culture (2026)", "url": "https://rri.co.id/en/art-and-culture/2565837/the-function-of-ulos-cloth-in-batak-culture-from-traditional-symbol-to-creative-pro"}]$q$::jsonb),
($q$gorga-batak-toba$q$, $q$Gorga Batak Toba$q$,
 $q$Ragam hias ukir dan lukis pada rumah adat Batak Toba yang memakai tiga warna: merah, putih, dan hitam.$q$,
 $q$Gorga adalah ornamen berupa ukiran dan lukisan yang menghiasi dinding dan bagian luar rumah adat Batak Toba (rumah bolon). Bentuknya berupa sulur dan lengkungan; sebagian motif menyerupai tumbuhan dan hewan.

Ciri khasnya adalah tiga warna, yaitu merah, putih, dan hitam. Masyarakat Batak Toba memaknai ketiga warna ini secara simbolis, dan gorga pada rumah seorang raja dapat berbeda dengan rumah warga biasa.

Coba susun pola berulang seperti gorga di Art Lab: /art-lab/pola.$q$,
 $q$karya$q$::public.content_kind, $q${"gorga","ornamen","ukiran","batak","ragam hias","warna"}$q$::text[], 7,
 $q$Jurnal Panggung ISBI Bandung: Makna seni ukiran gorga pada rumah adat Batak (2015)$q$, $q$https://jurnal.isbi.ac.id/index.php/panggung/article/download/20/24$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sumatera Utara$q$, $q$motif$q$, $q$[{"name": "LayaR ISBI Bandung: gorga tradisional dan modern (2020)", "url": "https://jurnal.isbi.ac.id/index.php/layar/article/download/1747/pdf"}]$q$::jsonb),
($q$songket-pandai-sikek$q$, $q$Songket Pandai Sikek$q$,
 $q$Songket dari Nagari Pandai Sikek, Tanah Datar, Sumatera Barat, ditenun dengan benang emas dan perak; ditetapkan sebagai Warisan Budaya Takbenda Indonesia (SK 270/P/2014).$q$,
 $q$Songket adalah kain tenun yang motifnya dibuat dengan menyisipkan benang tambahan, misalnya benang emas atau perak, di antara benang dasar. Pandai Sikek, di Kecamatan X Koto, Kabupaten Tanah Datar, dikenal sebagai salah satu sentra songket Minangkabau.

Keterampilan menenun diwariskan di dalam keluarga dan masyarakat setempat. Selain Pandai Sikek, songket juga berkembang di daerah lain di Sumatera Barat seperti Silungkang.

Pemerintah menetapkan Songket Pandai Sikek sebagai Warisan Budaya Takbenda Indonesia dalam domain kemahiran dan kerajinan tradisional.$q$,
 $q$karya$q$::public.content_kind, $q${"songket","tenun","minangkabau","tekstil"}$q$::text[], 4,
 $q$Okezone/RCTI+: Songket Minangkabau, Warisan Tenun yang Sarat Makna (2026)$q$, $q$https://www.rctiplus.com/news/detail/okezone/5453026/songket-minangkabau--warisan-tenun-yang-sarat-makna-dari-ranah-sumatera-barat$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sumatera Barat$q$, $q$tekstil$q$, $q$[{"name": "GNFI: Kain Songket Pandai Sikek", "url": "https://www.goodnewsfromindonesia.id/indonesiana/nasional/kain-songket-pandai-sikek-jenis-tenun-klasik-dan-mewah-dari-minangkabau"}]$q$::jsonb),
($q$rumah-gadang$q$, $q$Rumah Gadang$q$,
 $q$Rumah adat Minangkabau di Sumatera Barat dengan atap bergonjong melengkung tinggi; juga disebut Rumah Bagonjong.$q$,
 $q$Rumah gadang (rumah besar) berfungsi sebagai tempat tinggal keluarga besar sekaligus tempat musyawarah dan upacara. Atapnya yang runcing dan melengkung ke atas disebut gonjong, sering diibaratkan tanduk kerbau.

Dinding kayunya dihias ukiran dengan berbagai motif. Ada dua corak utama mengikuti laras adat, yaitu Koto Piliang dan Bodi Caniago. Di kawasan pesisir ada pula rumah gadang tanpa gonjong, seperti rumah Kajang Padati di Padang.

Bentuk gonjong kini banyak dipakai pada bangunan modern di Sumatera Barat.$q$,
 $q$karya$q$::public.content_kind, $q${"rumah gadang","arsitektur","minangkabau","gonjong"}$q$::text[], 4,
 $q$Jurnal Pangadereng (Kemendikbud): Rumah Kajang Padati, rumah gadang Minangkabau di Padang (2021)$q$, $q$https://jurnalpangadereng.kemdikbud.go.id/index.php/pangadereng/article/download/185/pdf$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sumatera Barat$q$, $q$arsitektur$q$, $q$[{"name": "RRI: Mengenal Rumah Gadang (2026)", "url": "https://rri.co.id/en/hiburan/2528392/mengenal-rumah-gadang-mahakarya-arsitektur-dan-kedalaman-filosofi-budaya-minang"}]$q$::jsonb),
($q$songket-melayu-riau$q$, $q$Tenun Songket Melayu Riau$q$,
 $q$Songket Melayu yang berkembang sejak masa Kerajaan Siak, ditenun dengan alat tenun bukan mesin (ATBM) dan sisipan benang emas atau perak.$q$,
 $q$Songket Melayu Riau, yang juga dikenal sebagai songket Siak, ditenun dengan teknik tradisional memakai alat tenun bukan mesin. Benang emas atau perak disisipkan pada benang dasar sehingga motifnya berkilau.

Songket dipakai dalam pernikahan adat, upacara resmi, dan sebagai busana kehormatan tokoh adat. Satu helai dapat dikerjakan berhari-hari hingga berbulan-bulan.

Motif-motifnya banyak terinspirasi dari alam dan memiliki makna dalam falsafah Melayu.$q$,
 $q$karya$q$::public.content_kind, $q${"songket","tenun","melayu","siak","tekstil"}$q$::text[], 4,
 $q$Indonesia Travel (Kemenparekraf): Tenun Songket Melayu Riau$q$, $q$https://www.indonesia.travel/id-id/destination/sumatra/riau/tenun-songket-melayu-riau/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Riau$q$, $q$tekstil$q$, $q$[{"name": "Jurnal Seni Rupa Trisakti: Kajian motif tenun songket Melayu Siak", "url": "https://e-journal.trisakti.ac.id/index.php/seni/article/download/1876/1609/3852"}]$q$::jsonb),
($q$mak-yong-kepulauan-riau$q$, $q$Mak Yong$q$,
 $q$Teater tradisional Melayu yang memadukan musik, tari, cerita, dialog, dan lawak; dihidupkan kembali di Kepulauan Riau dan diajukan Indonesia ke UNESCO.$q$,
 $q$Mak Yong dimainkan di Malaysia, Thailand selatan, dan Kepulauan Riau. Pertunjukannya menggabungkan nyanyian, tarian, musik, dan dialog. Di Kepulauan Riau, sebagian pemain mengenakan topeng.

Bagi pelajar seni rupa, Mak Yong menarik diamati dari rupa topeng, busana, dan penataan panggungnya.

Kementerian Kebudayaan mengajukan Teater Mak Yong ke UNESCO sebagai perluasan dari elemen Mak Yong yang sudah tercatat atas nama Malaysia.$q$,
 $q$karya$q$::public.content_kind, $q${"mak yong","teater","melayu","topeng"}$q$::text[], 7,
 $q$Antara: Indonesia ajukan tempe, jaranan, dan teater Mak Yong ke UNESCO$q$, $q$https://jatim.antaranews.com/berita/900973/indonesia-ajukan-tempe-jaranan-dan-teater-mak-yong-ke-unesco$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Kepulauan Riau$q$, $q$seni_pertunjukan$q$, $q$[{"name": "Asian Theatre Journal: The Revived Mak Yong Theatre in Indonesia's Riau Islands (2023)", "url": "https://soas-repository.worktribe.com/OutputFile/341534"}]$q$::jsonb),
($q$batik-jambi$q$, $q$Batik Jambi$q$,
 $q$Batik Melayu Jambi dengan motif flora dan fauna yang berdiri sendiri-sendiri (ceplok); angso duo menjadi salah satu motif ikoniknya.$q$,
 $q$Batik di Jambi sudah dikenal sejak masa Kesultanan Melayu Jambi dan awalnya dipakai kalangan bangsawan. Motifnya banyak mengambil bentuk tumbuhan dan hewan.

Ciri khasnya adalah motif yang tidak dirangkai, melainkan berdiri sendiri-sendiri, serta pewarnaan yang khas. Motif yang dikenal antara lain angso duo, kapal sanggat, dan tampuk manggis.

Coba tutup-celup ala batik di Art Lab: /art-lab/batik.$q$,
 $q$karya$q$::public.content_kind, $q${"batik","jambi","melayu","motif","tekstil"}$q$::text[], 4,
 $q$Mongabay: Batik Jambi gambarkan ragam hayati dari Sumatera (2017)$q$, $q$https://mongabay.co.id/2017/10/11/batik-jambi-gambarkan-ragam-hayati-dari-sentral-sumatera/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jambi$q$, $q$tekstil$q$, $q$[{"name": "Mongabay: Menjaga Batik Jambi (2021)", "url": "https://mongabay.co.id/2021/12/09/menjaga-batik-jambi/"}]$q$::jsonb),
($q$songket-palembang$q$, $q$Songket Palembang$q$,
 $q$Songket dari Sumatera Selatan yang hampir seluruh permukaannya dapat tertutup benang emas, seperti pada jenis lepus; ditetapkan sebagai Warisan Budaya Takbenda Indonesia pada 2013.$q$,
 $q$Songket Palembang memiliki beberapa jenis yang dibedakan dari motif dan benang yang dipakai. Jenis lepus dikenal sebagai yang tertua; namanya bermakna menutupi, karena benang emas menyebar di hampir seluruh permukaan kain. Jenis lain antara lain tabur (tawur) dengan motif kecil yang menyebar, serta limar.

Songket dipakai pada busana pengantin dan upacara adat Palembang. Dalam seni rupa, songket menarik dipelajari dari susunan motif, bidang tengah dan tepi kain, serta kilau benang logam.$q$,
 $q$karya$q$::public.content_kind, $q${"songket","tenun","palembang","tekstil"}$q$::text[], 4,
 $q$Jurnal Kalpataru Univ. PGRI Palembang: Motif tenun songket Jejawi dan songket Palembang (2024)$q$, $q$https://jurnal.univpgri-palembang.ac.id/index.php/Kalpa/article/view/16167/8463$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sumatera Selatan$q$, $q$tekstil$q$, $q$[{"name": "Jurnal Nivedana: jenis songket Palembang (lepus, berante, tabur, pulir, limar)", "url": "https://jurnal.radenwijaya.ac.id/index.php/NIVEDANA/article/download/825/479"}]$q$::jsonb),
($q$batik-besurek$q$, $q$Batik Besurek$q$,
 $q$Batik khas Bengkulu yang motifnya didominasi kaligrafi huruf Arab; besurek berarti bersurat atau bertulis. Kini sering dipadukan dengan motif bunga rafflesia.$q$,
 $q$Kata besurek dalam bahasa Bengkulu berarti bertulis. Motif dasarnya adalah huruf kaligrafi Arab yang dibuat dekoratif, sehingga lebih berfungsi sebagai ragam hias daripada untuk dibaca. Kehadirannya berkaitan dengan masuknya ajaran Islam ke Bengkulu.

Dalam perkembangannya, perajin menambahkan motif flora dan fauna, terutama bunga rafflesia yang menjadi ikon Bengkulu.

Batik besurek adalah contoh akulturasi: kaligrafi sebagai unsur rupa berpadu dengan teknik batik.$q$,
 $q$karya$q$::public.content_kind, $q${"batik","besurek","kaligrafi","bengkulu","akulturasi"}$q$::text[], 4,
 $q$Jalur Rempah (Kemendikbud): Besurek Batik, Calligraphic Fabric from Bengkulu$q$, $q$https://jalurrempah.kemdikbud.go.id/en/photo/besurek-batik-calligraphic-fabric-from-bengkulu-4645$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Bengkulu$q$, $q$tekstil$q$, $q$[{"name": "Jurnal Kajian Seni UGM: Akulturasi budaya Arab dalam motif kaligrafi batik besurek (2023)", "url": "https://journal.ugm.ac.id/jks/article/view/81340/0"}]$q$::jsonb),
($q$tenun-cual-bangka$q$, $q$Tenun Cual$q$,
 $q$Kain tenun khas Bangka Belitung dari Muntok yang memadukan teknik ikat (limar) dan sungkit; cual berarti mencelup benang dengan pewarna. Tercatat sebagai Warisan Budaya Takbenda Indonesia.$q$,
 $q$Kata cual merujuk pada proses mencelup benang sebelum ditenun. Kain ini dulu dikenal sebagai limar Muntok dan diperkirakan sudah ada sejak abad ke-17 atau ke-18.

Cual memadukan teknik ikat/limar dengan sungkit (benang tambahan), sehingga berbeda dari songket Palembang. Motifnya diambil dari tumbuhan dan hewan; sebagian motif hewan dibuat lebih abstrak.

Cual kini dikembangkan sebagai produk unggulan daerah dan ikon Bangka Belitung.$q$,
 $q$karya$q$::public.content_kind, $q${"cual","tenun","bangka belitung","ikat","tekstil"}$q$::text[], 4,
 $q$Katadata: Potensial jadi kerajinan unggulan Babel, sebaran tenun cual dipetakan (2019)$q$, $q$https://katadata.co.id/berita/nasional/5e9a5575677e1/potensial-jadi-kerajinan-unggulan-babel-sebaran-tenun-cual-dipetakan$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Kepulauan Bangka Belitung$q$, $q$tekstil$q$, $q$[{"name": "Jurnal Pendidikan Seni Rupa UNY: Kajian motif kain cual khas Bangka Belitung", "url": "https://journal.student.uny.ac.id/serupa/article/download/14855/14411"}]$q$::jsonb),
($q$tapis-lampung$q$, $q$Kain Tapis$q$,
 $q$Kain sarung adat Lampung dari tenunan benang kapas yang dihias sulaman benang emas atau perak dengan motif alam, flora, fauna, dan kapal.$q$,
 $q$Tapis adalah kain sarung yang dikenakan perempuan Lampung dari pinggang ke bawah. Kain dasarnya ditenun dari benang kapas bergaris, lalu dihias dengan sulaman benang emas atau perak memakai teknik sulam cucuk.

Motifnya mengambil bentuk alam seperti tumbuhan dan hewan, juga kapal dan lingkungan laut. Nilai sehelai tapis bergantung pada kerumitan motif, banyaknya benang emas, dan umur kain.

Selain tapis, Lampung juga memiliki sulam usus yang ditetapkan sebagai Warisan Budaya Takbenda Indonesia pada 2015.$q$,
 $q$karya$q$::public.content_kind, $q${"tapis","sulam","tenun","lampung","tekstil"}$q$::text[], 4,
 $q$Detik: Mengenal Kain Tapis Lampung, Fungsi dan Sejarahnya$q$, $q$https://www.detik.com/sumbagsel/budaya/d-6877348/mengenal-kain-tapis-lampung-fungsi-dan-sejarahnya$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Lampung$q$, $q$tekstil$q$, $q$[{"name": "Google Arts & Culture (Unit Pengelola Museum Seni): Woven Tales of Indonesia, Tapis", "url": "https://artsandculture.google.com/story/BQWB_qXGSV35ZA"}, {"name": "GNFI: Melestarikan sulam usus (2024)", "url": "https://www.goodnewsfromindonesia.id/2024/11/18/melestarikan-sulam-usus-kain-khas-lampung-yang-sarat-makna"}]$q$::jsonb),
($q$ondel-ondel$q$, $q$Ondel-ondel$q$,
 $q$Boneka besar pasangan laki-laki dan perempuan dalam kesenian Betawi, ditetapkan sebagai salah satu ikon budaya Betawi melalui Pergub DKI Jakarta No. 11 Tahun 2017.$q$,
 $q$Ondel-ondel dibuat dari rangka bambu yang dibalut kain, dengan kepala bertopeng dan rambut dari ijuk. Boneka ini diarak sambil diiringi musik Betawi. Pasangan laki-laki biasanya berwajah merah dan perempuan berwajah putih.

Pergub DKI Jakarta No. 11 Tahun 2017 menetapkannya sebagai salah satu ikon budaya Betawi, dan Pemprov DKI melarang penggunaannya untuk mengamen di jalan.

Bagi pelajar seni rupa, ondel-ondel adalah contoh karya tiga dimensi berskala besar yang dibuat dari bahan sederhana.$q$,
 $q$karya$q$::public.content_kind, $q${"ondel-ondel","betawi","boneka","topeng","seni rupa tiga dimensi"}$q$::text[], 1,
 $q$Dinas Kebudayaan DKI Jakarta: Ondel-Ondel Betawi, History and Its Speciality (2022)$q$, $q$https://dinaskebudayaan.jakarta.go.id/news_web/detailnews/ondel-ondel-betawi-history-and-its-speciality$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$DKI Jakarta$q$, $q$kriya$q$, $q$[{"name": "Jurnal Dimensia UNY: ondel-ondel dan Pergub 11/2017", "url": "https://journal.uny.ac.id/index.php/dimensia/article/download/64412/pdf/182609"}]$q$::jsonb),
($q$wayang-golek-sunda$q$, $q$Wayang Golek$q$,
 $q$Wayang boneka kayu tiga dimensi dari tanah Sunda, Jawa Barat; termasuk dalam elemen Wayang yang diakui UNESCO.$q$,
 $q$Berbeda dengan wayang kulit yang pipih, wayang golek berupa boneka kayu tiga dimensi yang dimainkan dalang dengan iringan gamelan dan sinden. Lakon yang dibawakan antara lain Ramayana dan Mahabharata, dengan dialog berbahasa Sunda.

Raut wajah golek (wanda) dipahat dan diwarnai mengikuti pakem, sehingga watak tokoh dapat dikenali dari bentuk dan warnanya.

UNESCO mengakui wayang, termasuk wayang golek, sebagai warisan budaya takbenda pada 2003 dan mencatatnya dalam daftar representatif pada 2008.$q$,
 $q$karya$q$::public.content_kind, $q${"wayang golek","sunda","kriya kayu","pertunjukan"}$q$::text[], 4,
 $q$UNESCO Intangible Cultural Heritage: Wayang puppet theatre$q$, $q$https://ich.unesco.org/en/RL/00063$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jawa Barat$q$, $q$seni_pertunjukan$q$, $q$[{"name": "Digilib UIN SGD: Wayang golek sebagai warisan budaya Islam Sunda (2018)", "url": "https://digilib.uinsgd.ac.id/15704/"}]$q$::jsonb),
($q$batik-banten$q$, $q$Batik Banten$q$,
 $q$Batik yang motifnya direkonstruksi dari ragam hias gerabah dan keramik temuan situs Banten Lama, dan banyak dinamai dari tokoh serta tempat Kesultanan Banten.$q$,
 $q$Revitalisasi batik Banten dimulai sekitar 2002 melalui pengkajian ragam hias pada artefak di kawasan situs Banten Lama, terutama gerabah dan keramik. Dari puluhan ragam hias itu, sebagian diadaptasi menjadi motif batik.

Nama motifnya banyak diambil dari tokoh dan tempat bersejarah, misalnya Surosowan dan Sabakingking. Warna yang dipakai cenderung lembut.

Batik Banten menjadi contoh bagaimana temuan arkeologi dapat menjadi sumber ide karya seni rupa.$q$,
 $q$karya$q$::public.content_kind, $q${"batik","banten","arkeologi","motif"}$q$::text[], 7,
 $q$Jurnal Historia UPI: Batik Banten$q$, $q$https://ejournal.upi.edu/index.php/historia/article/download/64534/27733$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Banten$q$, $q$motif$q$, $q$[{"name": "GNFI: Motif batik Banten dan artinya", "url": "https://www.goodnewsfromindonesia.id/2022/11/10/9-motif-batik-banten-dan-artinya-minim-corak-makhluk-hidup-karena-kuatnya-budaya"}]$q$::jsonb),
($q$tenun-gringsing$q$, $q$Tenun Gringsing$q$,
 $q$Kain tenun ikat ganda (dobel ikat) dari Desa Tenganan Pegringsingan, Karangasem, Bali; satu-satunya tenun dobel ikat di Indonesia dan dipakai dalam upacara.$q$,
 $q$Pada tenun ikat biasa, motif hanya dibuat pada salah satu benang, lungsi atau pakan. Pada gringsing, kedua benang diikat dan dicelup sesuai pola sebelum ditenun, sehingga motif baru tampak utuh ketika keduanya bertemu tepat. Pengerjaannya bisa memakan waktu bertahun-tahun.

Warnanya terbatas pada pewarna alami: merah, hitam kebiruan, dan krem. Gringsing dipakai dalam upacara seperti potong gigi dan pernikahan, dan dipercaya sebagai penolak bala.

Tenun ikat ganda di dunia hanya dikenal di tiga tempat: India (patola), Jepang, dan Tenganan.$q$,
 $q$teknik$q$::public.content_kind, $q${"gringsing","tenun ikat ganda","bali","tenganan","tekstil"}$q$::text[], 7,
 $q$Australian Museum: Balinese Expressions, Double Ikat Gringsing$q$, $q$https://australian.museum/learn/news/blog/balinese-expressions-double-ikat-gringsing/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Bali$q$, $q$teknik$q$, $q$[{"name": "Jurnal Imaji UNY: Tenun gringsing", "url": "https://journal.uny.ac.id/index.php/imaji/article/download/3632/3106"}, {"name": "Jalur Rempah Kemendikbud: Candlenut oil for gringsing colorant", "url": "https://jalurrempah.kemdikbud.go.id/en/article/candlenut-oil-the-basic-material-of-gringsing-woven-fabric-colorant-2142"}]$q$::jsonb),
($q$seni-ukir-jepara$q$, $q$Seni Ukir Jepara$q$,
 $q$Tradisi ukir kayu dari Jepara, Jawa Tengah, yang diwariskan turun-temurun; ditetapkan sebagai Warisan Budaya Takbenda Indonesia pada 2015 dan sedang diajukan ke UNESCO.$q$,
 $q$Jepara dikenal sebagai pusat ukir kayu sejak lama, dengan bahan utama kayu jati. Ukiran diterapkan pada mebel, panel dinding, hingga patung. Motif yang sering dibahas antara lain daun jumbai.

Salah satu karya khasnya adalah macan kurung: patung macan di dalam kurungan yang dipahat dari satu gelondong kayu utuh tanpa sambungan.

Pemerintah menetapkan seni ukir Jepara sebagai Warisan Budaya Takbenda pada 2015. Kementerian Kebudayaan sedang memproses pengajuannya ke UNESCO.$q$,
 $q$karya$q$::public.content_kind, $q${"ukir","kriya kayu","jepara","macan kurung"}$q$::text[], 4,
 $q$Pemprov Jawa Tengah: Empat karya budaya Jepara diusulkan jadi WBTb (2022)$q$, $q$https://jatengprov.go.id/beritadaerah/empat-karya-budaya-jepara-diusulkan-jadi-warisan-budaya-nasional$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jawa Tengah$q$, $q$kriya$q$, $q$[{"name": "RRI: Kemenbud proses pengajuan seni ukir Jepara ke UNESCO (2026)", "url": "https://rri.co.id/hiburan/2375821/kemenbud-prosesi-pengajuan-seni-ukir-jepara-ke-unesco-lewat-skema-safeguarding"}]$q$::jsonb),
($q$relief-borobudur$q$, $q$Relief Candi Borobudur$q$,
 $q$Candi Buddha abad ke-8–9 di Magelang yang dinding dan langkannya dihias relief, dengan 72 stupa berterawang di teras melingkar; Situs Warisan Dunia UNESCO sejak 1991.$q$,
 $q$Borobudur dibangun pada masa Wangsa Syailendra. Strukturnya bertingkat: kaki berbentuk punden dengan teras persegi, teras melingkar, dan stupa induk di puncak. Pembagian ini sejalan dengan pandangan kosmologi Buddha.

Relief pahatan pada dinding dan langkannya bercerita, sehingga pengunjung membaca kisah sambil berjalan mengelilingi candi. Di teras melingkar terdapat 72 stupa berterawang yang masing-masing berisi arca Buddha.

Bagi pelajar seni rupa, Borobudur adalah contoh seni relief, komposisi naratif, dan arsitektur yang menyatu. Candi ini dipugar dengan bantuan UNESCO pada 1970-an.$q$,
 $q$karya$q$::public.content_kind, $q${"borobudur","relief","candi","arsitektur","seni pahat"}$q$::text[], 4,
 $q$UNESCO World Heritage Centre: Borobudur Temple Compounds (592)$q$, $q$https://whc.unesco.org/en/list/592$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jawa Tengah$q$, $q$arsitektur$q$, $q$[]$q$::jsonb),
($q$gerabah-kasongan$q$, $q$Gerabah Kasongan$q$,
 $q$Kerajinan tanah liat dari Kasongan, Bantul, Yogyakarta, berupa guci, vas, celengan, dan patung; dikenal dengan teknik tempel dan dikukuhkan sebagai desa wisata sejak 1995.$q$,
 $q$Warga Kasongan sudah membuat perkakas tanah liat seperti kuali, kendil, dan anglo sejak lama. Kini produknya berkembang menjadi guci, vas, celengan, patung, hingga hiasan ruangan yang dijual sampai ke luar negeri.

Ciri yang sering disebut adalah teknik tempel, yaitu menambahkan hiasan tanah liat pada permukaan benda.

Pemerintah Kabupaten Bantul mengukuhkan Kasongan sebagai desa wisata pada 1995, dan banyak sekolah berkunjung untuk belajar membuat gerabah.$q$,
 $q$karya$q$::public.content_kind, $q${"gerabah","keramik","kriya tanah liat","yogyakarta"}$q$::text[], 1,
 $q$UGM: Kerajinan Kasongan mendunia di era global$q$, $q$https://ugm.ac.id/id/berita/377-kerajinan-kasongan-mendunia-di-era-global/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$DI Yogyakarta$q$, $q$kriya$q$, $q$[{"name": "Antara Jogja: Perajin gerabah Kasongan terus berinovasi (2012)", "url": "https://jogja.antaranews.com/berita/305809/perajin-gerabah-kasongan-terus-berinovasi-hadapi-persaingan"}]$q$::jsonb),
($q$topeng-malangan$q$, $q$Wayang Topeng Malangan$q$,
 $q$Seni pertunjukan topeng dari Malang, Jawa Timur, yang membawakan cerita Panji; tiap topeng berwarna khas sesuai watak tokohnya.$q$,
 $q$Wayang topeng Malangan menampilkan penari bertopeng yang memerankan tokoh-tokoh cerita Panji, seperti Panji Asmorobangun dan Dewi Sekartaji, dengan iringan gamelan.

Topengnya dipahat dari kayu dan diwarnai. Warna dan bentuk wajah, misalnya mata, hidung, dan kumis, menunjukkan watak tokoh: halus, gagah, atau kasar.

Pemerintah Provinsi Jawa Timur rutin menggelar pertunjukannya untuk mengenalkan warisan ini kepada generasi muda.$q$,
 $q$karya$q$::public.content_kind, $q${"topeng","malang","panji","kriya kayu","pertunjukan"}$q$::text[], 4,
 $q$Antara Jatim: Pergelaran Wayang Topeng Malangan Asmarandhana (2026)$q$, $q$https://jatim.antaranews.com/berita/1092476/pergelaran-wayang-topeng-malangan-asmarandhana$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jawa Timur$q$, $q$seni_pertunjukan$q$, $q$[{"name": "Jurnal Sejarah dan Budaya UM: pewarisan Topeng Malangan (2024)", "url": "https://journal2.um.ac.id/index.php/sejarah-dan-budaya/article/download/54110/13947"}]$q$::jsonb),
($q$reog-ponorogo$q$, $q$Reog Ponorogo$q$,
 $q$Seni pertunjukan dari Ponorogo, Jawa Timur, dengan topeng besar dadak merak; tercatat UNESCO dalam Daftar Warisan yang Memerlukan Pelindungan Mendesak (2024).$q$,
 $q$Reog Ponorogo memadukan tari, musik gamelan, dan atraksi kekuatan. Tokoh utamanya adalah Singo Barong, dengan topeng kepala harimau berhias bulu merak yang disebut dadak merak. Topeng besar ini diangkat penari dengan kekuatan gigi dan leher.

Dalam seni rupa, dadak merak adalah contoh kriya topeng berukuran besar yang memadukan kayu, kulit, bambu, dan bulu.

UNESCO mencatat Reog Ponorogo pada 2024 dalam Daftar Warisan Budaya Takbenda yang Memerlukan Pelindungan Mendesak.$q$,
 $q$karya$q$::public.content_kind, $q${"reog","topeng","ponorogo","pertunjukan"}$q$::text[], 4,
 $q$UNESCO Intangible Cultural Heritage: Reog Ponorogo performing art (01969)$q$, $q$https://ich.unesco.org/en/USL/reog-ponorogo-performing-art-01969$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jawa Timur$q$, $q$seni_pertunjukan$q$, $q$[]$q$::jsonb),
($q$gendang-beleq$q$, $q$Gendang Beleq$q$,
 $q$Kesenian musik dan tari suku Sasak di Lombok dengan dua gendang besar (beleq berarti besar); dimainkan dalam prosesi adat seperti nyongkolan.$q$,
 $q$Gendang beleq dimainkan berkelompok oleh belasan orang. Dua penabuh gendang besar menjadi pusat pertunjukan, diiringi alat lain seperti suling dan ceng-ceng, sambil berbaris dan menari.

Kesenian ini mengiringi nyongkolan, yaitu arak-arakan dalam rangkaian perkawinan adat Sasak. Dahulu gendang beleq disebut mengiringi dan menyemangati prajurit.

Para pemain mengenakan busana adat Sasak yang berwarna-warni, sehingga pertunjukannya juga kaya unsur rupa.$q$,
 $q$karya$q$::public.content_kind, $q${"gendang beleq","sasak","lombok","musik","pertunjukan"}$q$::text[], 4,
 $q$Jurnal Sendratasik UNP: Nilai budaya kesenian Gendang Beleq di Wanasaba$q$, $q$https://ejournal.unp.ac.id/index.php/sendratasik/article/view/124435/0$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nusa Tenggara Barat$q$, $q$seni_pertunjukan$q$, $q$[{"name": "Detik Bali: Mengenal Gendang Beleq", "url": "https://www.detik.com/bali/budaya/d-7221668/mengenal-gendang-beleq-alat-musik-tradisional-dari-pulau-lombok"}]$q$::jsonb),
($q$tenun-ikat-sumba$q$, $q$Tenun Ikat Sumba Timur$q$,
 $q$Tenun ikat lungsi dari Sumba Timur, NTT, dengan pewarna alam; kain untuk pria disebut hinggi dan sarung perempuan disebut lawu.$q$,
 $q$Pada tenun ikat lungsi, benang lungsi diikat sesuai pola lalu dicelup, sehingga bagian yang terikat tidak terkena warna. Prosesnya panjang, bisa sampai berbulan-bulan, dan banyak penenun masih memakai pewarna alam.

Hinggi adalah kain besar untuk pria yang dipakai dalam pertukaran adat, sedangkan lawu adalah sarung perempuan. Motifnya mengambil bentuk manusia, hewan seperti kuda dan udang, serta tumbuhan.

Selain ikat, Sumba Timur juga memiliki teknik pahikung (sungkit).$q$,
 $q$karya$q$::public.content_kind, $q${"tenun ikat","sumba","hinggi","tekstil","pewarna alam"}$q$::text[], 4,
 $q$Jurnal Dimensi Trisakti: Hinggi Sumba Timur dan jahitan uttu$q$, $q$https://e-journal.trisakti.ac.id/index.php/dimensi/article/download/20228/12090/82162$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nusa Tenggara Timur$q$, $q$tekstil$q$, $q$[{"name": "ERIA: Kain tenun Sumba Timur (Rambu Raing McCullagh)", "url": "https://www.eria.org/uploads/7_ch_3-Sumba-Timur-Tenun.pdf"}]$q$::jsonb),
($q$mbaru-niang-wae-rebo$q$, $q$Mbaru Niang Wae Rebo$q$,
 $q$Rumah adat kerucut berlantai lima di Kampung Wae Rebo, Manggarai, Flores; pembangunan kembalinya meraih UNESCO Asia-Pacific Heritage Award of Excellence 2012.$q$,
 $q$Mbaru niang berarti rumah kerucut. Atapnya dari ijuk dan ilalang yang menutup hampir sampai ke tanah. Rumah ini memiliki lima tingkat dengan fungsi berbeda; tingkat pertama (lutur) menjadi tempat tinggal keluarga besar.

Wae Rebo adalah kampung terakhir di Manggarai yang masih mempertahankan rumah jenis ini. Pembangunan kembali rumah-rumahnya dilakukan secara gotong royong bersama warga.

Pada 2012 kampung ini menerima Award of Excellence dalam UNESCO Asia-Pacific Awards for Cultural Heritage Conservation.$q$,
 $q$karya$q$::public.content_kind, $q${"mbaru niang","wae rebo","arsitektur","flores","rumah adat"}$q$::text[], 4,
 $q$Indonesia Travel (Kemenparekraf): Wae Rebo$q$, $q$https://www.indonesia.travel/id/id/destination/bali-nusa-tenggara/east-nusa-tenggara/flores---wae-rebo-village$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nusa Tenggara Timur$q$, $q$arsitektur$q$, $q$[{"name": "The Best in Heritage: Mbaru Niang (2013)", "url": "https://presentations.thebestinheritage.com/2013/Mbaru Niang"}]$q$::jsonb),
($q$tari-bali-tiga-genre$q$, $q$Tiga Genre Tari Tradisional Bali$q$,
 $q$Tari Bali dalam tiga kelompok, yaitu tari wali (sakral), bebali (semi-sakral), dan balih-balihan (hiburan); tercatat UNESCO pada 2015.$q$,
 $q$UNESCO mencatat sembilan tari Bali yang mewakili tiga genre: wali yang dipentaskan di bagian dalam pura, bebali untuk upacara, dan balih-balihan sebagai tontonan masyarakat.

Tari Bali kaya unsur rupa: busana, hiasan kepala, kipas, topeng, serta ekspresi mata dan jari yang sangat khas.

Unsur rupa itu dapat menjadi bahan pengamatan dan sketsa gerak di kelas.$q$,
 $q$karya$q$::public.content_kind, $q${"tari bali","pertunjukan","bali","busana"}$q$::text[], 4,
 $q$UNESCO Intangible Cultural Heritage: Three genres of traditional dance in Bali (00617)$q$, $q$https://ich.unesco.org/en/RL/three-genres-of-traditional-dance-in-bali-00617$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Bali$q$, $q$seni_pertunjukan$q$, $q$[]$q$::jsonb),
($q$sasirangan$q$, $q$Kain Sasirangan$q$,
 $q$Kain khas Banjar, Kalimantan Selatan, yang motifnya dibuat dengan menjelujur (menyirang) kain, menariknya, lalu mencelupnya; ditetapkan sebagai Warisan Budaya Takbenda Indonesia pada 2013.$q$,
 $q$Nama sasirangan berasal dari kata sirang, yaitu menjelujur atau menjahit dengan tangan. Kain dijahit jelujur mengikuti pola, benangnya ditarik dan disimpul agar kain mengerut, lalu dicelup. Bagian yang terlipat rapat tidak terkena warna sehingga terbentuk motif.

Menurut cerita rakyat, sasirangan pertama kali dibuat pada masa Patih Lambung Mangkurat. Dahulu kain ini dibuat untuk keperluan ritual dan pengobatan; kini dipakai sebagai busana dan aneka produk.

Teknik ini termasuk teknik rintang warna, sekerabat dengan jumputan, dan dapat dicoba di kelas dengan kain katun dan pewarna.$q$,
 $q$teknik$q$::public.content_kind, $q${"sasirangan","jelujur","rintang warna","banjar","tekstil"}$q$::text[], 4,
 $q$RRI Banjarmasin: Sasirangan tetap lestari lewat inovasi dan ekonomi kreatif$q$, $q$https://rri.co.id/banjarmasin/budaya/2618285/sasirangan-tetap-lestari-lewat-inovasi-dan-ekonomi-kreatif$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Kalimantan Selatan$q$, $q$teknik$q$, $q$[{"name": "Jurnal Pendidikan Seni Rupa UNY: Kain tradisional sasirangan", "url": "https://journal.student.uny.ac.id/serupa/article/download/3422/3112"}]$q$::jsonb),
($q$rumah-radakng$q$, $q$Rumah Radakng$q$,
 $q$Rumah panjang (betang) suku Dayak Kanayatn di Kalimantan Barat; replikanya di Pontianak, diresmikan 2013, berukuran panjang 138 meter.$q$,
 $q$Radakng adalah sebutan Dayak Kanayatn untuk rumah panjang, yaitu rumah panggung memanjang yang dihuni banyak keluarga sekaligus. Rumah seperti ini mencerminkan nilai kebersamaan dan gotong royong.

Rumah radakng mulai langka sejak 1960-an. Untuk melestarikannya, replika besar dibangun di Pontianak dan diresmikan pada 2 Juli 2013. Bangunan itu kini dipakai untuk kegiatan adat dan kesenian Dayak.

Bagi pelajar, rumah panjang menarik dikaji dari bentuk panggung, pengulangan bilik, dan ornamen Dayak pada bangunannya.$q$,
 $q$karya$q$::public.content_kind, $q${"rumah betang","radakng","dayak","arsitektur"}$q$::text[], 4,
 $q$Indonesia Travel (Kemenparekraf): Rumah Radakng$q$, $q$https://www.indonesia.travel/id-id/destination/kalimantan/west-kalimantan/rumah-radakng/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Kalimantan Barat$q$, $q$arsitektur$q$, $q$[{"name": "GNFI: Rumah Radakng Pontianak (2026)", "url": "https://www.goodnewsfromindonesia.id/2026/06/26/rumah-radakng-pontianak-rumah-adat-terpanjang-di-indonesia-kebanggaan-dayak-kanayatn"}]$q$::jsonb),
($q$huma-betang$q$, $q$Huma Betang$q$,
 $q$Rumah panjang tradisional Dayak Ngaju di Kalimantan Tengah yang berdiri di tepian sungai; melambangkan kebersamaan, kesetaraan, dan musyawarah.$q$,
 $q$Huma betang adalah rumah panggung memanjang yang dihuni banyak keluarga, dibangun di atas tiang kayu tinggi untuk menghindari banjir. Permukimannya berada di sepanjang sungai besar seperti Kapuas, Kahayan, Barito, Mentaya, dan Katingan.

Di halaman depan dapat ditemukan sapundu, patung kayu berbentuk manusia yang diukir khas Dayak Ngaju dan dipakai dalam upacara.

Contoh yang dikaji para peneliti antara lain Huma Gantung Buntoi di Pulang Pisau dan Betang Toyoi di Gunung Mas.$q$,
 $q$karya$q$::public.content_kind, $q${"huma betang","dayak ngaju","arsitektur","sapundu"}$q$::text[], 4,
 $q$Jurnal Arsitektur Melayu dan Lingkungan: Studi arsitektur rumah betang Kalimantan Tengah (2014)$q$, $q$https://journal.unilak.ac.id/index.php/arsitektur/article/view/795$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Kalimantan Tengah$q$, $q$arsitektur$q$, $q$[{"name": "Indonesia Travel: Rumah Adat Huma Betang", "url": "https://www.indonesia.travel/id-id/travel-ideas/heritage/huma-betang-traditional-house/"}]$q$::jsonb),
($q$ulap-doyo$q$, $q$Tenun Ulap Doyo$q$,
 $q$Tenun suku Dayak Benuaq di Tanjung Isuy, Kutai Barat, Kalimantan Timur, yang benangnya dibuat dari serat daun doyo; salah satu dari 33 kain yang ditetapkan sebagai Warisan Budaya Takbenda.$q$,
 $q$Ulap doyo berarti daun doyo. Serat daun doyo kuat sehingga dapat dipilin menjadi benang lalu ditenun. Pewarnaannya secara tradisional memakai bahan alam.

Kain ini dipakai dalam upacara adat dan tarian, dan kini juga dibuat menjadi tas, dompet, dan pakaian.

Ulap doyo adalah contoh bagaimana bahan tumbuhan setempat menjadi dasar sebuah tradisi tekstil.$q$,
 $q$karya$q$::public.content_kind, $q${"ulap doyo","tenun","dayak benuaq","serat alam","tekstil"}$q$::text[], 4,
 $q$Jurnal Selonding ISI Yogyakarta: Pemayuq dan tenun ulap doyo Dayak Benuaq$q$, $q$https://journal.isi.ac.id/index.php/selonding/article/download/12501/3614$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Kalimantan Timur$q$, $q$tekstil$q$, $q$[{"name": "Jurnal Dimensi Trisakti: pewarna alami tenun doyo", "url": "https://e-journal.trisakti.ac.id/index.php/dimensi/article/download/2864/2500"}]$q$::jsonb),
($q$rumah-baloy-mayo$q$, $q$Rumah Baloy Mayo$q$,
 $q$Rumah adat suku Tidung di Kalimantan Utara yang kini dipakai sebagai balai adat dan tempat wisata budaya.$q$,
 $q$Baloy Mayo, atau Baloy Adat Tidung Mayo, adalah rumah adat suku Tidung, salah satu suku asli Kalimantan Utara yang mendiami sekitar Tarakan, Bulungan, dan Nunukan.

Bangunan ini menjadi simbol identitas budaya masyarakat Tidung dan kini dimanfaatkan sebagai balai adat sekaligus tujuan wisata budaya.

Kalimantan Utara adalah salah satu provinsi termuda di Indonesia, sehingga dokumentasi budayanya masih terus bertambah.$q$,
 $q$karya$q$::public.content_kind, $q${"baloy","tidung","arsitektur","kalimantan utara"}$q$::text[], 4,
 $q$GNFI: Melihat Rumah Baloy Mayo, ikon budaya suku Tidung (2026)$q$, $q$https://www.goodnewsfromindonesia.id/2026/05/19/melihat-rumah-baloy-mayo-ikon-budaya-suku-tidung-di-kalimantan-utara$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Kalimantan Utara$q$, $q$arsitektur$q$, $q$[]$q$::jsonb),
($q$ubek-dayak$q$, $q$Ubek Dayak$q$,
 $q$Karya budaya Dayak dari Kalimantan Utara yang ditetapkan sebagai Warisan Budaya Takbenda Indonesia.$q$,
 $q$Pemerintah menetapkan Ubek Dayak dari Kalimantan Utara sebagai Warisan Budaya Takbenda Indonesia. Pada acara yang sama, Batu Narit Pa'manit ditetapkan sebagai cagar budaya peringkat nasional.

Sumber yang kami temukan belum menjelaskan bentuk dan teknik Ubek Dayak secara rinci. Guru dapat menelusurinya bersama siswa melalui dinas kebudayaan setempat sebagai tugas riset kecil.$q$,
 $q$karya$q$::public.content_kind, $q${"dayak","kalimantan utara","warisan budaya"}$q$::text[], 7,
 $q$VOI: Ubek Dayak dan Batu Narit Pa'manit Kaltara masuk daftar warisan budaya nasional$q$, $q$https://voi.id/en/news/543879$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Kalimantan Utara$q$, $q$kriya$q$, $q$[]$q$::jsonb),
($q$sulaman-karawo$q$, $q$Sulaman Karawo$q$,
 $q$Sulaman khas Gorontalo yang dibuat dengan mengiris dan mencabut benang kain sebelum menyulam mengikuti pola kotak-kotak; ditetapkan sebagai Warisan Budaya Takbenda pada 2014.$q$,
 $q$Karawo berarti sulaman. Pengerjaannya dimulai dengan membuat desain di atas kertas berpetak, lalu benang kain diiris dan dicabut sesuai pola. Ruang yang terbentuk kemudian diisi sulaman dengan jarum.

Jumlah benang yang dicabut harus tepat dan disesuaikan dengan jenis serta kerapatan kain, sehingga pekerjaan ini menuntut ketelitian tinggi. Tradisinya diwariskan perempuan Gorontalo, diperkirakan sejak abad ke-17.

Pola berpetak karawo mirip dengan piksel: siswa dapat merancang motif karawo di kertas kotak.$q$,
 $q$teknik$q$::public.content_kind, $q${"karawo","sulam","gorontalo","tekstil","pola"}$q$::text[], 4,
 $q$InfoPublik: Sulam karawo, warisan abad ke-17$q$, $q$https://infopublik.id/kategori/sorot-sosial-budaya/940906/sulam-karawo-warisan-abad-ke-17-yang-berbenah-untuk-go-internasional$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Gorontalo$q$, $q$teknik$q$, $q$[{"name": "Antara Gorontalo: Karawo diusulkan ke UNESCO", "url": "https://gorontalo.antaranews.com/berita/199589/karawo-khas-gorontalo-diusulkan-menjadi-warisan-budaya-tak-benda-ke-unesco"}, {"name": "Jambura History and Culture Journal: Pergeseran motif karawo (2025)", "url": "https://ejurnal.ung.ac.id/index.php/jhcj/article/download/32337/11124"}]$q$::jsonb),
($q$tenun-donggala$q$, $q$Tenun Donggala (Buya Sabe)$q$,
 $q$Tenun khas Donggala, Sulawesi Tengah, yang disebut buya sabe; jenisnya antara lain buya bomba (tenun ikat) dan buya subi (songket).$q$,
 $q$Masyarakat setempat menyebut sarung tenun Donggala buya sabe. Jenis tenun ikatnya dikenal sebagai buya bomba, sedangkan jenis songketnya disebut buya subi. Buya bomba dianggap yang paling sulit dibuat dan memiliki belasan motif lama.

Sarung Donggala dipakai pada pernikahan, khitanan, dan upacara adat. Tenun Donggala telah memperoleh indikasi geografis.

Pemerintah daerah mendorong regenerasi penenun, karena jumlah penenun muda terus berkurang.$q$,
 $q$karya$q$::public.content_kind, $q${"donggala","buya bomba","tenun ikat","kaili","tekstil"}$q$::text[], 4,
 $q$Jurnal Societies UNM: Analisis ikonografi kain tenun Donggala bermotif buya bomba$q$, $q$https://ojs.unm.ac.id/societies/article/view/73950$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sulawesi Tengah$q$, $q$tekstil$q$, $q$[{"name": "Google Arts & Culture (Unit Pengelola Museum Seni): Buya Bomba Kota' Sarong", "url": "https://artsandculture.google.com/incognito/asset/buya-bomba-kota-sarong/UwHFSGXLjoEl6w"}]$q$::jsonb),
($q$perahu-sandeq$q$, $q$Perahu Sandeq$q$,
 $q$Perahu layar bercadik suku Mandar, Sulawesi Barat, yang ramping, berlayar segitiga, dan dikenal sangat cepat; tercatat sebagai Warisan Budaya Takbenda Indonesia sejak 2014.$q$,
 $q$Sandeq, atau lopi sandeq, adalah perahu layar tanpa mesin milik masyarakat Mandar di pesisir Sulawesi Barat. Bentuknya kecil dan runcing dengan layar segitiga, sehingga lincah dan cepat.

Sandeq digunakan untuk melaut dan menangkap ikan. Pembuatannya diwariskan turun-temurun dan disertai doa serta pantangan adat. Setiap tahun pemerintah daerah menggelar lomba Sandeq.

Bagi pelajar seni rupa, sandeq adalah contoh desain yang memadukan fungsi, keseimbangan, dan keindahan bentuk.$q$,
 $q$karya$q$::public.content_kind, $q${"sandeq","perahu","mandar","desain","maritim"}$q$::text[], 4,
 $q$Jurnal Environmental Science UNM: Kearifan lokal lopi sandeq (2022)$q$, $q$https://ojs.unm.ac.id/JES/article/view/38016$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sulawesi Barat$q$, $q$kriya$q$, $q$[{"name": "GNFI: Lopi Sandeq, perahu layar suku Mandar", "url": "https://www.goodnewsfromindonesia.id/2022/11/09/lopi-sandeq-perahu-layar-tercepat-di-dunia-peninggalan-suku-mandar"}]$q$::jsonb),
($q$kolintang$q$, $q$Kolintang$q$,
 $q$Alat musik pukul bilah kayu dari Minahasa, Sulawesi Utara; tercatat UNESCO pada 2024 bersama balafon dari Mali, Burkina Faso, dan Pantai Gading.$q$,
 $q$Kolintang terdiri atas bilah-bilah kayu yang disusun dari nada rendah ke tinggi dan dipukul dengan pemukul. Biasanya dimainkan dalam ansambel beberapa kolintang dengan ukuran dan wilayah nada berbeda.

UNESCO mencatatnya pada 2024 sebagai elemen bersama: praktik budaya yang terkait balafon dan kolintang. Ini menunjukkan bahwa alat musik serupa dapat tumbuh di tempat yang sangat berjauhan.

Dalam seni rupa, kolintang dapat diamati dari bentuk resonator dan ukiran pada rangkanya.$q$,
 $q$karya$q$::public.content_kind, $q${"kolintang","minahasa","musik","kriya kayu"}$q$::text[], 4,
 $q$UNESCO Intangible Cultural Heritage: Balafon and kolintang (02131)$q$, $q$https://ich.unesco.org/en/RL/cultural-practices-and-expressions-linked-to-balafon-and-kolintang-in-mali-burkina-faso-cote-d-ivoire-and-indonesia-02131$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sulawesi Utara$q$, $q$seni_pertunjukan$q$, $q$[]$q$::jsonb),
($q$waruga-minahasa$q$, $q$Waruga$q$,
 $q$Kubur batu peninggalan tradisi megalitik Minahasa, Sulawesi Utara, berbentuk kotak beratap dengan ragam hias manusia, hewan, tumbuhan, dan geometris; dilindungi sebagai cagar budaya.$q$,
 $q$Waruga terdiri atas wadah berbentuk kotak dan tutup menyerupai atap rumah. Batu yang dipakai umumnya batuan lunak sejenis tras. Banyak waruga kini tertata di Sawangan, Minahasa Utara.

Permukaannya dihias pahatan berpola manusia, hewan, tumbuhan, dan geometris, sebagian distilasi atau digayakan. Ragam hias ini kini juga menjadi sumber motif batik Minahasa.

Waruga dilindungi sebagai cagar budaya dan menjadi sumber belajar sejarah sekaligus seni pahat.$q$,
 $q$karya$q$::public.content_kind, $q${"waruga","megalitik","minahasa","seni pahat","ragam hias"}$q$::text[], 7,
 $q$Repositori Kemendikbud: Kubur batu waruga di sub-etnis Tou'mbulu, Sulawesi Utara$q$, $q$https://repositori.kemdikbud.go.id/4191/1/kubur%20batu%20waruga.pdf$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sulawesi Utara$q$, $q$motif$q$, $q$[{"name": "Jurnal Kompetensi UNIMA: Makna simbolis ragam hias waruga di Maumbi", "url": "https://ejurnal.unima.ac.id/index.php/kompetensi/article/download/2892/1204/9216"}]$q$::jsonb),
($q$tongkonan-passura$q$, $q$Tongkonan dan Ukiran Passura'$q$,
 $q$Rumah adat Toraja, Sulawesi Selatan, beratap melengkung seperti perahu, yang dindingnya dihias ukiran passura' berwarna; tiap motif memiliki nama dan makna.$q$,
 $q$Tongkonan adalah rumah panggung keluarga Toraja dengan atap melengkung tinggi. Di bagian depan sering dipasang kabongo, patung kepala kerbau, sebagai penanda kehormatan keluarga.

Dindingnya dihias ukiran yang disebut passura'. Motifnya banyak diambil dari hewan dan tumbuhan, misalnya pa' tedong (kerbau), pa' manuk londong (ayam jantan), dan pa' barre allo (matahari). Ukiran dipahat sebelum dinding dipasang dan diwarnai.

Passura' menjadi media pesan moral para leluhur kepada keturunannya.$q$,
 $q$karya$q$::public.content_kind, $q${"tongkonan","toraja","ukiran","passura","arsitektur"}$q$::text[], 4,
 $q$Indonesian Journal of Pedagogical and Social Sciences UNM: Simbol passura' pada tongkonan (2021)$q$, $q$https://ojs.unm.ac.id/ijpss/article/view/24653/0$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sulawesi Selatan$q$, $q$arsitektur$q$, $q$[{"name": "Indonesia Travel: Rumah Adat Tongkonan", "url": "https://www.indonesia.travel/id-id/travel-ideas/heritage/tongkonan-traditional-house/"}, {"name": "Badan Bahasa Kemendikbud: Tongkonan, Mahakarya Arsitektur Tradisional Suku Toraja (2017)", "url": "https://lobo.apps01.yorku.ca/wp-content/uploads/2021/09/Rahayu-2017.pdf"}]$q$::jsonb),
($q$pinisi$q$, $q$Pinisi$q$,
 $q$Seni pembuatan kapal layar dari Sulawesi Selatan, terutama Tana Beru, Bira, dan Batu Licin di Bulukumba; tercatat UNESCO pada 2017.$q$,
 $q$Pinisi adalah kapal layar kayu bertiang dua dengan tujuh layar. Yang diakui UNESCO adalah keterampilan membangunnya: pengetahuan tentang kayu, perhitungan bentuk, kerja tim tukang, dan upacara yang menyertai setiap tahap.

Keterampilan ini diwariskan turun-temurun di antara para tukang kapal di Bulukumba.

Pinisi adalah contoh desain dan rekayasa tradisional yang memadukan fungsi, kekuatan, dan keindahan.$q$,
 $q$karya$q$::public.content_kind, $q${"pinisi","kapal","bulukumba","desain","maritim"}$q$::text[], 4,
 $q$UNESCO Intangible Cultural Heritage: Pinisi, art of boatbuilding in South Sulawesi (01197)$q$, $q$https://ich.unesco.org/en/RL/pinisi-art-of-boatbuilding-in-south-sulawesi-01197$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sulawesi Selatan$q$, $q$kriya$q$, $q$[]$q$::jsonb),
($q$tenun-kamohu-buton$q$, $q$Tenun Kamohu dan Tenun Buton$q$,
 $q$Tenun Kamohu dari Desa Watarumbe, Buton Tengah, ditetapkan sebagai Warisan Budaya Takbenda; tenun Buton dari Baubau dikenal dengan motif garis dan kotak serta pewarna alam.$q$,
 $q$Tenun Kamohu berasal dari Desa Watarumbe, Kabupaten Buton Tengah, dan dipakai sebagai pakaian adat. Kemendikbud menetapkannya sebagai Warisan Budaya Takbenda.

Di Kota Baubau, terutama Kampung Sulaa, tenun Buton masih dikerjakan. Motifnya banyak berupa garis dan kotak dengan makna simbolis, dan sebagian penenun kembali memakai pewarna alam dari tumbuhan sekitar rumah.

Tenun Buton berkembang sejak masa Kesultanan Buton.$q$,
 $q$karya$q$::public.content_kind, $q${"tenun","buton","kamohu","sulawesi tenggara","tekstil"}$q$::text[], 4,
 $q$Merahputih: Kain Tenun Kumohu jadi Warisan Budaya Tak Benda (2021)$q$, $q$https://merahputih.com/post/read/kain-tenun-kumohu-jadi-warisan-budaya-tak-benda$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sulawesi Tenggara$q$, $q$tekstil$q$, $q$[{"name": "Mongabay: Menjaga tenun Buton di tengah krisis iklim (2024)", "url": "https://mongabay.co.id/2024/05/31/menjaga-tenun-buton-di-tengah-krisis-iklim/"}, {"name": "Repositori Kemendikdasmen: Tenunan tradisional Buton (2001)", "url": "https://repositori.kemendikdasmen.go.id/28141/"}]$q$::jsonb),
($q$tenun-ikat-tanimbar$q$, $q$Tenun Ikat Tanimbar$q$,
 $q$Tenun ikat dari Kepulauan Tanimbar, Maluku, yang dipakai untuk keperluan adat, tarian, dan hadiah penyambutan; ditetapkan sebagai warisan budaya oleh SK Mendikbud.$q$,
 $q$Benang tenun ikat Tanimbar diikat sesuai pola lalu dicelup, sehingga bagian yang terikat tidak terkena warna. Setelah ditenun, pola itu muncul pada kain.

Kain ini dipakai dalam adat, tarian daerah, dan sebagai hadiah penyambutan. Pola-polanya juga menarik dikaji dari sisi geometri, termasuk pengulangan dan simetri.

Tenun ikat Tanimbar telah memperoleh sertifikat kekayaan intelektual untuk melindungi para perajinnya.$q$,
 $q$karya$q$::public.content_kind, $q${"tenun ikat","tanimbar","maluku","tekstil","geometri"}$q$::text[], 4,
 $q$Antara Ambon: Tenun ikat Tanimbar dapat sertifikat HKI$q$, $q$https://ambon.antaranews.com/berita/41286/tenun-ikat-tanimbar-dapat-sertifikat-hki$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Maluku$q$, $q$tekstil$q$, $q$[{"name": "Jurnal Moda UC: Tenun ikat Tanimbar", "url": "https://journal.uc.ac.id/index.php/moda/article/download/1802/1485"}]$q$::jsonb),
($q$tari-soya-soya$q$, $q$Tari Soya-Soya$q$,
 $q$Tari tradisional dari Ternate dan Tidore, Maluku Utara, yang menggambarkan semangat juang; salah satu dari beberapa tari perang di Maluku Utara.$q$,
 $q$Soya-soya adalah tari tradisional Maluku Utara yang berasal dari wilayah Ternate dan Tidore. Tari ini menggambarkan semangat juang dan biasa dipentaskan dalam penyambutan tamu atau upacara adat.

Selain soya-soya, Maluku Utara juga memiliki tari perang lain seperti cakalele dan wo wa.

Untuk pengamatan seni rupa, perhatikan properti yang dibawa penari serta warna dan bentuk busananya.$q$,
 $q$karya$q$::public.content_kind, $q${"soya-soya","tari","ternate","tidore","maluku utara"}$q$::text[], 4,
 $q$Indonesia Travel (Kemenparekraf): Tari Soya-Soya$q$, $q$https://www.indonesia.travel/th-en/travel-ideas/tari-soya-soya$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Maluku Utara$q$, $q$seni_pertunjukan$q$, $q$[{"name": "RRI Ternate: Gubernur Malut terima penghargaan 10 WBTb (2025)", "url": "https://rri.co.id/ternate/daerah/2044068/gubernur-malut-terima-penghargaan-10-warisan-budaya-takbenda"}]$q$::jsonb),
($q$ukiran-asmat$q$, $q$Ukiran Asmat$q$,
 $q$Seni ukir kayu suku Asmat di Papua Selatan yang berkaitan dengan penghormatan kepada leluhur; pemahatnya disebut wow ipits.$q$,
 $q$Bagi orang Asmat, mengukir bukan sekadar membuat hiasan. Ukiran dan patung, seperti patung mbis, menghubungkan masyarakat dengan arwah leluhur dan dipakai dalam upacara. Pemahat Asmat disebut wow ipits.

Menurut legenda Asmat, manusia pertama, Fumeripits, memahat patung lalu menghidupkannya dengan tabuhan tifa. Kisah ini menunjukkan betapa sakralnya kegiatan memahat.

Karya Asmat dipamerkan di museum dunia. Tantangan pelestariannya antara lain bahan kayu yang makin sulit didapat dan berkurangnya minat generasi muda.$q$,
 $q$karya$q$::public.content_kind, $q${"asmat","ukiran","patung","papua","kriya kayu"}$q$::text[], 4,
 $q$Jubi: Seni ukir Asmat, warisan budaya yang mendunia (2024)$q$, $q$https://jubi.id/tanah-papua/2024/seni-ukir-asmat-warisan-budaya-yang-mendunia$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Papua Selatan$q$, $q$kriya$q$, $q$[{"name": "RRI Nabire: Tradisi ukiran Asmat di Papua (2026)", "url": "https://rri.co.id/nabire/budaya/2386893/tradisi-ukiran-asmat-di-papua-identitas-spiritualitas-dan-warisan-leluhur"}, {"name": "Mongabay: Kala kayu besi menipis, budaya ukir Asmat bisa terkikis (2016)", "url": "https://mongabay.co.id/2016/09/13/kala-kayu-besi-menipis-budaya-ukir-asmat-bisa-terkikis/"}]$q$::jsonb),
($q$honai$q$, $q$Honai$q$,
 $q$Rumah adat bulat beratap kerucut jerami dari pegunungan tengah Papua, terutama Lembah Baliem, yang dibangun suku Dani, Lani, dan Yali.$q$,
 $q$Honai berdinding kayu rapat, tanpa jendela, dengan atap kerucut dari jerami yang menjulur hampir menyentuh tanah. Bentuk ini menahan panas di dalam rumah sehingga cocok untuk udara malam pegunungan yang dingin.

Selain tempat tinggal, honai menjadi tempat musyawarah dan pendidikan adat. Dalam pembagian ruang masyarakat setempat dikenal rumah untuk laki-laki, untuk perempuan, dan untuk ternak.

Honai adalah contoh arsitektur yang menjawab iklim setempat dengan bahan dari alam sekitar.$q$,
 $q$karya$q$::public.content_kind, $q${"honai","papua","arsitektur","dani","baliem"}$q$::text[], 1,
 $q$Indonesia Travel (Kemenparekraf): Rumah Honai$q$, $q$https://www.indonesia.travel/id-id/travel-ideas/culture/rumah-honai/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Papua Pegunungan$q$, $q$arsitektur$q$, $q$[{"name": "RRI: Honai, the Papuan House", "url": "https://rri.co.id/en/art-and-culture/2631329/honai-the-papuan-house-now-recognized-as-indonesian-national-cultural-heritage"}]$q$::jsonb),
($q$lukisan-kulit-kayu-khombow$q$, $q$Lukisan Kulit Kayu Khombow$q$,
 $q$Lukisan di atas kulit kayu khombow dari Kampung Asei, Danau Sentani, Papua; ditetapkan sebagai Warisan Budaya Takbenda Indonesia pada 2016.$q$,
 $q$Masyarakat Pulau Asei di Danau Sentani melukis di atas kulit kayu khombow dengan pewarna alami. Dahulu lukisan ini diterapkan pada pakaian kulit kayu para ondoafi (pemimpin adat); kini dibuat sebagai lukisan.

Motifnya antara lain matahari, ular, cicak, ikan, kura-kura, kaki burung, dan pola geometris. Setiap motif bermakna dalam budaya Sentani.

Khombow adalah contoh seni lukis tradisional dengan media non-kertas yang dapat menginspirasi eksplorasi media di kelas.$q$,
 $q$karya$q$::public.content_kind, $q${"khombow","lukisan kulit kayu","sentani","papua","seni lukis"}$q$::text[], 4,
 $q$Antara Papua: Lukisan Khombouw, jejak budaya tetap lestari di Sentani$q$, $q$https://papua.antaranews.com/berita/737297/artikel-lukisan-khombouw-jejak-budaya-tetap-lestari-di-sentani$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Papua$q$, $q$kriya$q$, $q$[{"name": "Berkala Arkeologi BRIN: Perkembangan lukisan kulit kayu di Kampung Asei", "url": "https://ejournal.brin.go.id/berkalaarkeologi/article/view/6654"}, {"name": "Mongabay: Lukisan kulit kayu Khombow di Sentani (2018)", "url": "https://mongabay.co.id/2018/06/01/ketika-hiu-gergaji-satwa-dan-manusia-diabadikan-dalam-lukisan-kulit-kayu-khombow-di-sentani/"}]$q$::jsonb),
($q$noken$q$, $q$Noken$q$,
 $q$Tas rajut atau anyam dari serat kayu atau daun buatan masyarakat Papua; tercatat UNESCO dalam Daftar Warisan yang Memerlukan Pelindungan Mendesak (2012).$q$,
 $q$Noken dibuat dari serat kulit kayu atau daun yang dipilin menjadi benang lalu dirajut atau dianyam. Noken dipakai membawa hasil kebun, barang dagangan, bahkan bayi, dan biasanya digantung dari kepala.

Bagi masyarakat Papua, noken melambangkan kerja keras, kebersamaan, dan identitas. Keterampilan membuatnya banyak diwariskan para mama Papua.

UNESCO mencatat noken pada 2012 karena jumlah pembuatnya menurun dan bahan alamnya makin sulit didapat.$q$,
 $q$karya$q$::public.content_kind, $q${"noken","papua","anyaman","serat alam","kriya"}$q$::text[], 1,
 $q$UNESCO Intangible Cultural Heritage: Noken multifunctional knotted or woven bag (00619)$q$, $q$https://ich.unesco.org/en/USL/noken-multifunctional-knotted-or-woven-bag-handcraft-of-the-people-of-papua-00619$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Papua$q$, $q$kriya$q$, $q$[]$q$::jsonb),
($q$rumah-kaki-seribu$q$, $q$Rumah Kaki Seribu (Mod Aki Aksa)$q$,
 $q$Rumah adat suku Arfak di Papua Barat yang berdiri di atas puluhan hingga ratusan tiang kayu; ditetapkan sebagai Warisan Budaya Takbenda Indonesia pada 2016.$q$,
 $q$Masyarakat Arfak menyebutnya mod aki aksa atau igkojei. Rumah ini berdiri di atas banyak tiang kayu yang rapat sehingga tampak seperti berkaki seribu, hanya memiliki dua pintu, dan tanpa jendela.

Satu rumah dapat dihuni lebih dari satu keluarga. Bentuk panggungnya melindungi penghuni dari hewan dan udara dingin pegunungan, dan pembangunannya dilakukan secara gotong royong.

Rumah ini kini mulai ditinggalkan, sehingga dokumentasi dan pelestariannya penting.$q$,
 $q$karya$q$::public.content_kind, $q${"rumah kaki seribu","arfak","papua barat","arsitektur"}$q$::text[], 4,
 $q$Direktorat Warisan dan Diplomasi Budaya: Mod Aki Aksa/Igkojei/Rumah Kaki Seribu, WBTb 2016$q$, $q$https://kebudayaan.kemdikbud.go.id/ditwdb/mod-aki-aksaigkojeirumah-kaki-seribu-warisan-budaya-takbenda-indonesia-2016/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Papua Barat$q$, $q$arsitektur$q$, $q$[{"name": "GNFI: Rumah Kaki Seribu, rumah adat suku Arfak", "url": "https://www.goodnewsfromindonesia.id/ragam/budaya/tidak-hanya-hewan-rumah-khas-suku-arfak-pun-berkaki-seribu"}]$q$::jsonb),
($q$ukiran-kamoro$q$, $q$Ukiran Kamoro$q$,
 $q$Seni ukir kayu suku Kamoro di pesisir Mimika, Papua Tengah, dengan gaya memanjang dan kontur tegas; motifnya terkait marga dan alam sekitar.$q$,
 $q$Suku Kamoro tinggal di pesisir Mimika dan dekat dengan sungai, sagu, dan perahu. Ukirannya memakai kayu dari hutan bakau dan hutan pantai.

Ciri yang menonjol adalah bentuk memanjang dengan kontur tegas. Motifnya diambil dari alam, seperti insang ikan, sungai, dan awan, dan sebagian terkait marga: seorang pengukir hanya boleh mengukir lambang leluhurnya sendiri kecuali diizinkan.

Kini pemerintah daerah menggelar lomba ukir agar generasi muda Kamoro terus mengukir.$q$,
 $q$karya$q$::public.content_kind, $q${"kamoro","ukiran","mimika","papua tengah","kriya kayu"}$q$::text[], 4,
 $q$Indonesia Travel (Kemenparekraf): Kamoro Wood Carving$q$, $q$https://www.indonesia.travel/au-en/destination/maluku-papua/papua-tengah/ukiran-kamoro$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Papua Tengah$q$, $q$kriya$q$, $q$[{"name": "Detik: Nuansa magis di balik ukiran suku Kamoro (2021)", "url": "https://news.detik.com/berita/d-5833409/nuansa-magis-di-balik-ukiran-eksotis-suku-kamoro-papua"}]$q$::jsonb),
($q$kain-timur-papua$q$, $q$Kain Timur$q$,
 $q$Kain tenun bernilai tinggi yang menjadi harta adat dan mas kawin di kawasan Kepala Burung Papua, antara lain bagi masyarakat Maybrat dan Moi di Papua Barat Daya.$q$,
 $q$Di Sorong, Sorong Selatan, dan Maybrat, kain timur dipertukarkan dalam pernikahan dan penyelesaian urusan adat. Banyak kain ini berasal dari wilayah timur Nusantara seperti Timor dan Flores, sehingga disebut kain timur.

Dalam budaya Maybrat, orang yang menyimpan banyak kain, terutama kain pusaka, disebut bobot dan berpengaruh dalam masyarakat. Nilai kain ditentukan oleh asal dan usianya.

Kain timur menunjukkan bagaimana sebuah karya tekstil dapat menjadi penghubung antardaerah dan penanda nilai sosial.$q$,
 $q$karya$q$::public.content_kind, $q${"kain timur","maybrat","moi","papua barat daya","tekstil"}$q$::text[], 7,
 $q$Proceedings I-CMME 2021 (Atlantis Press): Ethnomathematics in Kain Timur making, Moi tribe$q$, $q$https://www.atlantis-press.com/proceedings/icmme-21/125964056$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Papua Barat Daya$q$, $q$tekstil$q$, $q$[{"name": "Jurnal STFT Fajar Timur: Kepemimpinan bobot dan kain timur Maybrat", "url": "https://jurnal.stft-fajartimur.ac.id/index.php/lim/article/download/162/143/518"}]$q$::jsonb),
($q$gamelan$q$, $q$Gamelan$q$,
 $q$Orkestra perkusi tradisional Indonesia beserta perangkat alat musiknya; tercatat UNESCO dalam Daftar Representatif pada 2021.$q$,
 $q$Gamelan merujuk pada ansambel musik dan sekaligus seperangkat alatnya, antara lain gong, bilah-bilah logam, kendang, simbal, alat musik gesek, dan suling bambu. Gamelan berkembang dengan ciri berbeda di Jawa, Bali, Sunda, dan Lombok.

Diwariskan di sekolah maupun di keluarga dan sanggar, gamelan mengiringi upacara, tari, dan wayang. Memainkannya bersama melatih sikap saling menghargai.

Dalam seni rupa, perangkat gamelan dapat diamati dari ukiran rancakan (rangka) dan bentuk gong yang dibuat pandai logam.$q$,
 $q$karya$q$::public.content_kind, $q${"gamelan","musik","jawa","bali","sunda"}$q$::text[], 1,
 $q$UNESCO Intangible Cultural Heritage: Gamelan (01607)$q$, $q$https://ich.unesco.org/en/RL/gamelan-01607$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nasional$q$, $q$seni_pertunjukan$q$, $q$[{"name": "UNESCO: Decision 16.COM 8.B.16", "url": "https://ich.unesco.org/en/decisions/16.COM/8.B.16"}]$q$::jsonb),
($q$angklung$q$, $q$Angklung$q$,
 $q$Alat musik dari tabung-tabung bambu yang digantung pada rangka bambu dan diikat rotan, berasal dari tanah Sunda; tercatat UNESCO pada 2010.$q$,
 $q$Satu angklung terdiri atas dua sampai empat tabung bambu yang menghasilkan satu nada ketika digoyangkan. Karena itu, sebuah lagu dimainkan bersama: setiap pemain memegang nada tertentu dan harus masuk tepat waktu.

Angklung tradisional memakai tangga nada pentatonis. Pada 1938, Daeng Soetigna mengembangkan angklung bertangga nada diatonis yang kemudian banyak dipakai di sekolah.

UNESCO mendorong pelestariannya, termasuk keterampilan membuat angklung dan budidaya bambu sebagai bahannya.$q$,
 $q$karya$q$::public.content_kind, $q${"angklung","bambu","sunda","musik"}$q$::text[], 1,
 $q$UNESCO Intangible Cultural Heritage: Indonesian Angklung (00393)$q$, $q$https://ich.unesco.org/en/RL/00393$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jawa Barat$q$, $q$seni_pertunjukan$q$, $q$[{"name": "UNESCO: Decision 5.COM 6.18", "url": "https://ich.unesco.org/en/decisions/5.COM/6.18"}]$q$::jsonb),
($q$pencak-silat$q$, $q$Tradisi Pencak Silat$q$,
 $q$Seni bela diri Indonesia yang mencakup aspek mental-spiritual, bela diri, olahraga, dan seni; tercatat UNESCO pada 2019.$q$,
 $q$Istilah pencak lebih dikenal di Jawa, sedangkan silat lebih dikenal di Sumatera Barat. Setiap daerah menyerap pencak silat ke dalam budayanya, termasuk musik pengiring, busana, dan ungkapan lisan.

Gerak pencak silat dipengaruhi unsur seni: ada kesatuan tubuh dan gerak yang selaras dengan musik. Pengetahuannya diajarkan di perguruan, termasuk salam, ungkapan filosofis, pantun, dan cara memainkan alat musik.

UNESCO menilai tradisi ini mempererat persahabatan dan saling menghormati.$q$,
 $q$karya$q$::public.content_kind, $q${"pencak silat","bela diri","seni gerak","musik"}$q$::text[], 4,
 $q$UNESCO Intangible Cultural Heritage: Traditions of Pencak Silat (01391)$q$, $q$https://ich.unesco.org/en/RL/traditions-of-pencak-silat-01391$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nasional$q$, $q$seni_pertunjukan$q$, $q$[{"name": "UNESCO: Decision 14.COM 10.B.15", "url": "https://ich.unesco.org/en/decisions/14.COM/10.B.15"}]$q$::jsonb),
($q$kebaya$q$, $q$Kebaya$q$,
 $q$Busana atasan berbukaan depan yang sering bersulam dan dipadukan dengan sarung; tercatat UNESCO pada 2024 sebagai elemen bersama lima negara termasuk Indonesia.$q$,
 $q$Kebaya dikancing dengan bros atau kancing, panjangnya beragam, dan biasanya dipadukan dengan kain atau sarung. Kebaya dipakai dalam acara sehari-hari maupun resmi, dan juga dalam tari, teater, dan film.

Membuat kebaya melibatkan keterampilan memilih dan memotong kain, merancang, menjahit, dan menyulam. Dahulu keterampilan ini diwariskan dari ibu ke anak perempuan; kini juga diajarkan di sekolah dan lokakarya.

Elemen ini diajukan bersama oleh Brunei Darussalam, Indonesia, Malaysia, Singapura, dan Thailand.$q$,
 $q$karya$q$::public.content_kind, $q${"kebaya","busana","sulam","tekstil"}$q$::text[], 4,
 $q$UNESCO Intangible Cultural Heritage: Kebaya, knowledge, skills, traditions and practices (02090)$q$, $q$https://ich.unesco.org/en/RL/kebaya-knowledge-skills-traditions-and-practices-02090$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nasional$q$, $q$tekstil$q$, $q$[]$q$::jsonb),
($q$raden-saleh$q$, $q$Raden Saleh$q$,
 $q$Pelukis (1811–1880) yang lama belajar dan berkarya di Eropa; lukisannya Penangkapan Pangeran Diponegoro (1857) menjadi salah satu lukisan paling terkenal di Indonesia.$q$,
 $q$Raden Saleh Sjarif Boestaman dianggap seniman Indonesia pertama yang secara serius mempelajari seni lukis Barat di Eropa. Ia dikenal dengan lukisan hewan, alam, dan peristiwa sejarah.

Penangkapan Pangeran Diponegoro (1857, cat minyak di kanvas, sekitar 112 × 178 cm) dibuatnya sebagai tanggapan atas lukisan serupa karya Nicolaas Pieneman. Dalam versi Raden Saleh, Diponegoro tampil bermartabat dan tidak ada bendera Belanda. Lukisan ini kini menjadi koleksi Istana Kepresidenan.

Bahan diskusi kelas: bandingkan dua versi lukisan itu dan bagaimana komposisi dapat menyampaikan sudut pandang.$q$,
 $q$tokoh$q$::public.content_kind, $q${"raden saleh","seni lukis","sejarah seni","diponegoro"}$q$::text[], 7,
 $q$Sekretariat Kabinet RI: Mengenal Koleksi Benda Seni Kenegaraan (Bag. 3)$q$, $q$https://setkab.go.id/mengenal-koleksi-benda-seni-kenegaraan-bag-3/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nasional$q$, $q$tokoh$q$, $q$[{"name": "Smarthistory: Raden Saleh, The Arrest of Prince Diponegoro", "url": "https://smarthistory.org/?p=78363"}, {"name": "National Gallery Singapore: Stealing Raden Saleh (Elly Kent, 2025)", "url": "https://www.nationalgallery.sg/sg/en/learn-about-art/magazine/stealing-raden-saleh--war-and-art-in-indonesia.html"}]$q$::jsonb),
($q$affandi$q$, $q$Affandi$q$,
 $q$Maestro seni lukis Indonesia (1907–1990) bergaya ekspresionis yang terkenal dengan teknik memencet cat langsung dari tube ke kanvas lalu membentuknya dengan jari.$q$,
 $q$Affandi Koesoema banyak berpameran di luar negeri sejak 1950-an dan melukis lebih dari 2.000 karya. Ia menyebut dirinya pelukis kerbau, julukan rendah hati yang sering ia pakai.

Teknik khasnya: cat dipencet langsung dari tube ke kanvas, kemudian disapukan dan dibentuk dengan jari, bukan kuas. Hasilnya garis tebal dan berenergi yang menonjolkan perasaan pelukis.

Karya-karyanya dapat dilihat di Museum Affandi, Yogyakarta, yang ia bangun di tepi Sungai Gajah Wong.$q$,
 $q$tokoh$q$::public.content_kind, $q${"affandi","seni lukis","ekspresionisme","teknik"}$q$::text[], 4,
 $q$Dinas Perpustakaan dan Arsip DIY: Museum Affandi Yogyakarta$q$, $q$https://dpad.jogjaprov.go.id/article/news/download/museum-affandi-yogyakarta-153$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nasional$q$, $q$tokoh$q$, $q$[{"name": "GNFI: Menikmati karya seni sang maestro di Museum Affandi", "url": "https://www.goodnewsfromindonesia.id/indonesiana/wisata/menikmati-karya-seni-sang-maestro-di-museum-affandi-yogyakarta"}]$q$::jsonb),
($q$s-sudjojono$q$, $q$S. Sudjojono$q$,
 $q$Pelukis yang disebut Bapak Seni Lukis Indonesia Baru; turut mendirikan PERSAGI dan merumuskan prinsip seni sebagai jiwa ketok (jiwa yang tampak).$q$,
 $q$Sudjojono menentang gaya Mooi Indie (Hindia molek) yang menurutnya hanya menampilkan pemandangan indah dan tidak menggambarkan kehidupan rakyat yang sebenarnya di bawah penjajahan.

Bersama Agus Djaya dan kawan-kawan, ia mendirikan Persatuan Ahli Gambar Indonesia (PERSAGI) dan menjadi juru bicaranya. Ia juga terlibat dalam Seniman Indonesia Muda.

Gagasannya tentang jiwa ketok menekankan bahwa karya seni adalah pancaran jiwa senimannya, bukan sekadar kecakapan teknik.$q$,
 $q$tokoh$q$::public.content_kind, $q${"sudjojono","persagi","seni lukis modern","jiwa ketok"}$q$::text[], 7,
 $q$Sekretariat Kabinet RI: Cerita di balik lukisan Mengungsi karya S. Sudjojono$q$, $q$https://setkab.go.id/cerita-di-balik-lukisan-mengungsi-salah-satu-lukisan-maestro-koleksi-istana-kepresidenan-karya-s-sudjojono/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nasional$q$, $q$tokoh$q$, $q$[{"name": "Sekretariat Kabinet RI: Mengenal Koleksi Benda Seni Kenegaraan (Bag. 7)", "url": "https://setkab.go.id/?p=27923"}, {"name": "Journal of Urban Society's Arts ISI Yogyakarta: Ikonografi Sudjojono", "url": "https://journal.isi.ac.id/index.php/JOUSA/article/download/784/142"}]$q$::jsonb),
($q$basoeki-abdullah$q$, $q$Basoeki Abdullah$q$,
 $q$Pelukis Indonesia (1915–1993) yang dikenal dengan lukisan potretnya; rumah dan koleksinya kini menjadi Museum Basoeki Abdullah di Jakarta.$q$,
 $q$Basoeki Abdullah termasuk pelukis penting abad ke-20 di Indonesia. Banyak karyanya menjadi koleksi Istana dan Museum Nasional.

Sebelum wafat pada 5 November 1993, ia berwasiat agar lukisan, koleksi pribadi, dan rumahnya di Cilandak, Jakarta Selatan, diserahkan kepada pemerintah. Wasiat itu terwujud menjadi Museum Basoeki Abdullah.

Potret membutuhkan pengamatan cermat terhadap proporsi dan ekspresi wajah, sehingga karyanya cocok dijadikan bahan belajar menggambar wajah.$q$,
 $q$tokoh$q$::public.content_kind, $q${"basoeki abdullah","seni lukis","potret"}$q$::text[], 4,
 $q$Indonesia Travel (Kemenparekraf): Basoeki Abdullah Museum$q$, $q$https://www.indonesia.travel/de-en/destination/java/jakarta/museum-basoeki-abdullah2$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nasional$q$, $q$tokoh$q$, $q$[{"name": "CNN Indonesia: Sulitnya menelusuri jejak karya Basoeki Abdullah (2015)", "url": "https://www.cnnindonesia.com/hiburan/20150930155149-241-81891/sulitnya-menelusuri-jejak-karya-basoeki-abdullah"}]$q$::jsonb),
($q$galeri-nasional-indonesia$q$, $q$Galeri Nasional Indonesia$q$,
 $q$Lembaga dan museum seni rupa di Jalan Medan Merdeka Timur, Jakarta, yang diresmikan 8 Mei 1999 dan menyimpan sekitar 1.700 koleksi.$q$,
 $q$Galeri Nasional Indonesia bertugas mengumpulkan, merawat, mendokumentasikan, dan memperkenalkan karya seni rupa kepada masyarakat melalui pameran dan program edukasi.

Koleksinya menggambarkan perjalanan seni rupa Indonesia dari berbagai zaman. Galeri ini juga menggelar pameran keliling koleksi negara ke berbagai kota.

Letaknya dekat Stasiun Gambir, sehingga mudah dikunjungi rombongan sekolah.$q$,
 $q$panduan$q$::public.content_kind, $q${"galeri nasional","museum","seni rupa","jakarta"}$q$::text[], 1,
 $q$Repositori Kemendikbud: Mengenal Lebih Dekat Galeri Nasional Indonesia$q$, $q$https://repositori.kemdikbud.go.id/29548/3/MENGENAL%20LEBIH%20DEKAT%20GALERI%20NASIONAL%20INDONESIA.PDF$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$DKI Jakarta$q$, $q$museum$q$, $q$[{"name": "Indonesia Travel: National Gallery of Indonesia", "url": "https://www.indonesia.travel/gb-en/destination/java/jakarta/galeri-nasional-indonesia2/"}]$q$::jsonb),
($q$museum-basoeki-abdullah$q$, $q$Museum Basoeki Abdullah$q$,
 $q$Museum seni di bekas rumah pelukis Basoeki Abdullah di Cilandak, Jakarta Selatan, diresmikan 25 September 2001; menyimpan 123 lukisan dan 720 benda koleksi pribadi.$q$,
 $q$Museum ini berdiri atas wasiat Basoeki Abdullah. Koleksinya meliputi lukisan, buku dan majalah, serta benda pribadi seperti patung, topeng, wayang, senjata tradisional, pakaian, dan peralatan melukis.

Museum juga menggelar pameran dan kompetisi seni, serta ruang memorial yang menggambarkan perjalanan hidup sang pelukis.

Museum ini dikelola pemerintah di bawah Kementerian Kebudayaan.$q$,
 $q$panduan$q$::public.content_kind, $q${"museum","basoeki abdullah","jakarta","seni lukis"}$q$::text[], 1,
 $q$RRI: Discovering the Artistic Legacy of Basoeki Abdullah$q$, $q$https://rri.co.id/en/art-and-culture/2537498/discovering-the-artistic-legacy-of-indonesian-maestro-basoeki-abdullah$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$DKI Jakarta$q$, $q$museum$q$, $q$[{"name": "Republika: Menengok perjalanan singkat Basoeki Abdullah (2018)", "url": "https://news.republika.co.id/berita/pjmty8330/menengok-perjalanan-singkat-basoeki-abdullah"}]$q$::jsonb),
($q$museum-affandi$q$, $q$Museum Affandi$q$,
 $q$Museum di Jalan Laksda Adisucipto, Yogyakarta, tepi Sungai Gajah Wong, yang dibangun Affandi sendiri dan menyimpan karya-karyanya.$q$,
 $q$Berbeda dengan banyak museum lain, Museum Affandi dibangun oleh senimannya sendiri dari hasil penjualan lukisan. Kompleksnya terdiri atas beberapa galeri dan sebuah sanggar untuk membina bakat melukis anak-anak.

Galeri 1 menampilkan karya Affandi, sedangkan galeri lain memajang karya pelukis yang pernah ia bantu. Affandi dimakamkan di lingkungan museum ini.

Kunjungan ke museum ini cocok untuk mengamati langsung tekstur cat tebal pada lukisan ekspresionis.$q$,
 $q$panduan$q$::public.content_kind, $q${"museum","affandi","yogyakarta","seni lukis"}$q$::text[], 1,
 $q$Dinas Perpustakaan dan Arsip DIY: Museum Affandi Yogyakarta$q$, $q$https://dpad.jogjaprov.go.id/article/news/download/museum-affandi-yogyakarta-153$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$DI Yogyakarta$q$, $q$museum$q$, $q$[{"name": "Situs resmi Museum Affandi", "url": "https://www.affandi.org/?p=1537"}]$q$::jsonb),
($q$museum-batik-pekalongan$q$, $q$Museum Batik Pekalongan$q$,
 $q$Museum batik di Jalan Jetayu, Pekalongan, yang diresmikan Presiden pada 12 Juli 2006; menjadi pusat pelestarian dan pelatihan batik, khususnya batik pesisir.$q$,
 $q$Museum ini menempati bangunan bersejarah dan menyimpan ribuan koleksi batik tua hingga modern dari berbagai daerah serta beberapa dari luar negeri. Koleksinya dipamerkan bergiliran dengan tema berbeda.

Selain pameran, museum menyediakan pelatihan membatik untuk pelajar dan umum. Program pendidikan batik di Pekalongan termasuk dalam elemen UNESCO tentang pendidikan dan pelatihan batik.

Museum ini dikelola Pemerintah Kota Pekalongan.$q$,
 $q$panduan$q$::public.content_kind, $q${"museum","batik","pekalongan","pelatihan"}$q$::text[], 1,
 $q$Visit Jawa Tengah (Pemprov Jateng): Museum Batik Pekalongan$q$, $q$https://visitjawatengah.jatengprov.go.id/en/destinations/museum-batik-pekalongan$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jawa Tengah$q$, $q$museum$q$, $q$[{"name": "UNESCO: Education and training in Indonesian Batik (BSP 00318)", "url": "https://ich.unesco.org/en/BSP/00318"}]$q$::jsonb),
($q$museum-seni-rupa-dan-keramik$q$, $q$Museum Seni Rupa dan Keramik$q$,
 $q$Museum di kawasan Kota Tua Jakarta yang menyimpan lukisan, patung, sketsa, grafis, dan keramik; dikelola Dinas Kebudayaan DKI Jakarta.$q$,
 $q$Gedungnya dahulu adalah Raad van Justitie (lembaga peradilan masa Belanda). Pada 1976 gedung ini menjadi Balai Seni Rupa, lalu digabung dengan museum keramik pada 1990.

Museum ini memamerkan karya seniman Indonesia, termasuk beberapa lukisan Raden Saleh, serta ruang keramik dari dalam dan luar negeri. Menurut data Dinas Kebudayaan 2025, koleksinya merupakan yang terbanyak di antara museum di Jakarta.

Letaknya di sisi timur Taman Fatahillah, berdekatan dengan Museum Sejarah Jakarta dan Museum Wayang.$q$,
 $q$panduan$q$::public.content_kind, $q${"museum","keramik","kota tua","jakarta"}$q$::text[], 1,
 $q$Indonesia Travel (Kemenparekraf): Museum Seni Rupa dan Keramik$q$, $q$https://www.indonesia.travel/hk-en/destination/java/jakarta/museum-seni-rupa-dan-keramik$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$DKI Jakarta$q$, $q$museum$q$, $q$[{"name": "GoodStats: 10 museum dengan koleksi terbanyak di Jakarta 2025", "url": "https://goodstats.id/article/10-museum-dengan-koleksi-terbanyak-di-jakarta-2025-mayoritas-berada-di-kota-tua-3JrTD"}]$q$::jsonb),
($q$museum-tekstil-jakarta$q$, $q$Museum Tekstil Jakarta$q$,
 $q$Museum khusus wastra Nusantara di dekat Tanah Abang, dibuka 28 Juli 1976; koleksinya meliputi kain tenun, batik, peralatan, dan koleksi campuran.$q$,
 $q$Museum Tekstil berfokus pada pelestarian, pengkajian, dan penyajian kain tradisional Indonesia, mulai dari fungsi sosial, makna simbolik, hingga teknik pembuatannya.

Di halaman belakang terdapat Taman Pewarna Alam berisi tanaman bahan pewarna. Pengunjung juga dapat mencoba membatik.

Museum ini dikelola Dinas Kebudayaan DKI Jakarta dan berjarak sekitar 500 meter dari Stasiun Tanah Abang.$q$,
 $q$panduan$q$::public.content_kind, $q${"museum","tekstil","wastra","jakarta","pewarna alam"}$q$::text[], 1,
 $q$Indonesia Travel (Kemenparekraf): Museum Tekstil$q$, $q$https://www.indonesia.travel/id/id/destination/java/jakarta/museum-tekstil$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$DKI Jakarta$q$, $q$museum$q$, $q$[{"name": "Antara: HWP dan Museum Tekstil hadirkan pameran wastra langka (2026)", "url": "https://m.antaranews.com/amp/berita/5620876/hwp-dan-museum-tekstil-hadirkan-pameran-wastra-langka"}]$q$::jsonb),
($q$motif-mega-mendung$q$, $q$Motif Mega Mendung$q$,
 $q$Motif batik Cirebon berbentuk awan bergumpal yang digayakan (distilasi); lahir dari perpaduan budaya Cirebon dan Tiongkok.$q$,
 $q$Mega mendung berarti awan mendung. Bentuk awannya disusun dari garis lengkung berlapis dengan gradasi warna, lalu digayakan sehingga menjadi dekoratif tanpa kehilangan ciri awannya.

Kajian ikonografi menghubungkan motif ini dengan ragam hias pada keramik dan barang dari Tiongkok yang masuk ke Cirebon, lalu dipadukan dengan budaya setempat. Motif ini sering dimaknai sebagai lambang kesabaran dan ketenangan.

Latihan kelas: gambar awan nyata, lalu ubah bertahap menjadi motif bergaya mega mendung.$q$,
 $q$konsep$q$::public.content_kind, $q${"mega mendung","batik","cirebon","stilisasi","motif"}$q$::text[], 4,
 $q$Jurnal Harmoni Unismuh: Kajian ikonografi motif Mega Mendung Cirebon$q$, $q$https://journal.unismuh.ac.id/index.php/harmoni/article/view/12698$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jawa Barat$q$, $q$motif$q$, $q$[{"name": "Indonesia Travel: Batik Motif Mega Mendung", "url": "https://www.indonesia.travel/id-id/travel-ideas/culture/batik-motif-mega-mendung/"}]$q$::jsonb),
($q$motif-kawung$q$, $q$Motif Kawung$q$,
 $q$Motif batik klasik berupa empat bentuk elips yang mengelilingi satu titik pusat dan diulang secara geometris; diilhami buah kawung (aren).$q$,
 $q$Kawung tersusun dari empat bulatan lonjong yang saling berhadapan mengelilingi satu poros, lalu diulang ke segala arah. Bentuknya sering dikaitkan dengan irisan buah aren (kolang-kaling).

Dalam filosofi Jawa, motif ini dimaknai sebagai harapan agar pemakainya berhati bersih dan hidupnya bermanfaat. Beberapa motif klasik dahulu termasuk corak yang penggunaannya dibatasi di lingkungan keraton.

Kawung adalah contoh pola ulang (repetisi) dan simetri putar. Coba susun di Art Lab: /art-lab/pola.$q$,
 $q$konsep$q$::public.content_kind, $q${"kawung","batik","motif geometris","simetri"}$q$::text[], 4,
 $q$Jurnal Filsafat UGM: Nilai kearifan lokal batik tradisional Kawung (2013)$q$, $q$https://journal.ugm.ac.id/wisdom/article/download/13217/9459$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jawa Tengah$q$, $q$motif$q$, $q$[{"name": "Mudra ISI Denpasar: Nilai filosofis motif Kawung (2020)", "url": "https://jurnal.isi-dps.ac.id/index.php/mudra/article/download/1001/469"}]$q$::jsonb),
($q$motif-parang$q$, $q$Motif Parang$q$,
 $q$Motif batik klasik Jawa berupa susunan diagonal berbentuk huruf S yang bersambung; dimaknai sebagai pesan untuk tidak mudah menyerah.$q$,
 $q$Parang tersusun dari deretan bentuk menyerupai huruf S yang miring dan bersambung, sehingga tercipta irama diagonal yang kuat. Variasinya antara lain parang rusak dan parang barong.

Motif parang dimaknai sebagai semangat pantang menyerah dan perjuangan mengendalikan diri. Pada masa lalu, beberapa jenis parang hanya boleh dipakai kalangan keraton.

Dalam seni rupa, parang mengajarkan unsur arah, irama, dan pengulangan.$q$,
 $q$konsep$q$::public.content_kind, $q${"parang","batik","motif","irama"}$q$::text[], 4,
 $q$Jurnal Filsafat UGM: batik tradisional dan corak larangan$q$, $q$https://journal.ugm.ac.id/wisdom/article/download/31609/19135$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$DI Yogyakarta$q$, $q$motif$q$, $q$[{"name": "NU Online: 6 motif batik masyhur dan filosofinya", "url": "https://nu.or.id/nasional/6-motif-batik-masyhur-di-indonesia-dan-filosofinya-q6qNr"}]$q$::jsonb),
($q$kerawang-gayo$q$, $q$Kerawang Gayo$q$,
 $q$Ragam hias khas suku Gayo, Aceh, yang diterapkan pada kain, kayu, dan logam; ditetapkan sebagai Warisan Budaya Takbenda melalui Kepmendikbud No. 270/P/2014.$q$,
 $q$Kerawang Gayo adalah sebutan untuk motif hias pada pakaian adat Gayo di Aceh Tengah dan sekitarnya. Motif yang sama diterapkan pada berbagai media: pada tenun disebut lintem, pada kayu disebut pahat, pada logam disebut ukiran, dan pada kain disebut bordir.

Kain kerawang biasanya berdasar gelap dengan motif berwarna cerah seperti merah, kuning, hijau, dan putih. Setiap motif memiliki makna, termasuk pesan moral.

Kerawang dari Gayo Lues, Aceh Tengah, dan Bener Meriah memiliki perbedaan warna, nama motif, dan maknanya.$q$,
 $q$karya$q$::public.content_kind, $q${"kerawang","gayo","aceh","motif","bordir"}$q$::text[], 4,
 $q$Aceh Anthropological Journal: Kerawang Gayo$q$, $q$https://garuda.kemdiktisaintek.go.id/documents/detail/2782475$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Aceh$q$, $q$motif$q$, $q$[{"name": "Gondang Unimed: Kerawang Gayo cloth's symbolic meaning (2024)", "url": "https://jurnal.unimed.ac.id/2012/index.php/GDG/article/view/64567"}, {"name": "RRI Takengon: Warisan Budaya Indonesia Kerawang Gayo (2023)", "url": "https://rri.co.id/daerah/390490/warisan-budaya-indonesia-kerawang-gayo"}]$q$::jsonb),
($q$jumputan$q$, $q$Jumputan (Kain Pelangi)$q$,
 $q$Teknik ikat-celup: kain dijumput, diikat, lalu dicelup sehingga bagian terikat membentuk pola; di Palembang dikenal dengan warna cerah dan disebut kain pelangi.$q$,
 $q$Kata jumput berarti memungut dengan ujung jari. Bagian kain dicubit dan diikat kuat, lalu kain dicelup pewarna. Bagian yang terikat tidak terkena warna sehingga muncul pola bulatan, garis, atau bentuk berulang.

Di Palembang, jumputan berkembang sejak masa Kesultanan Palembang Darussalam dan dipakai dalam acara seperti pernikahan. Warnanya cenderung cerah dan berani. Di Jawa, kain sejenis disebut kain kembangan.

Jumputan mudah dicoba di kelas dengan kain katun, karet gelang, dan pewarna.$q$,
 $q$teknik$q$::public.content_kind, $q${"jumputan","ikat celup","rintang warna","palembang","tekstil"}$q$::text[], 1,
 $q$Jurnal Kalpataru Univ. PGRI Palembang: Melestarikan budaya seni kain jumputan Palembang$q$, $q$https://jurnal.univpgri-palembang.ac.id/index.php/Kalpa/article/view/1312/1389$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sumatera Selatan$q$, $q$teknik$q$, $q$[{"name": "Google Arts & Culture: Unraveling Jumputan", "url": "https://artsandculture.google.com/story/2QUh26K86E8fng"}, {"name": "Jurnal Brikolase ISI Surakarta: Kain jumputan Palembang", "url": "https://jurnal.isi-ska.ac.id/index.php/brikolase/article/download/8432/4635/25477"}]$q$::jsonb),
($q$tenun-sasak-sukarara$q$, $q$Tenun Sasak Sukarara$q$,
 $q$Tenun songket dan tenun ikat suku Sasak dari Desa Sukarara, Lombok Tengah; menenun secara tradisional menjadi keterampilan yang diwariskan kepada anak perempuan.$q$,
 $q$Desa Sukarara di Kecamatan Jonggat dikenal sebagai desa tenun. Motifnya antara lain burung, tumbuhan, garis simetris, dan zigzag; sebagian diperkaya benang emas atau perak. Salah satu motif belah ketupat dikenal dengan nama subahnala.

Menurut tradisi Sasak, anak perempuan belajar menenun sejak kecil, dan dahulu kemampuan menenun dianggap tanda kedewasaan sebelum menikah. Setiap keluarga dapat memiliki motif khasnya sendiri.

Selain songket, ada tenun ikat untuk keperluan sehari-hari seperti selimut dan bedong bayi.$q$,
 $q$karya$q$::public.content_kind, $q${"tenun","sasak","lombok","songket","tekstil"}$q$::text[], 4,
 $q$Indonesia Travel (Kemenparekraf): Tenun Sasak$q$, $q$https://www.indonesia.travel/id-id/travel-ideas/culture/tenun-sasak-kain-tradisional-suku-sasak-yang-penuh-makna/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nusa Tenggara Barat$q$, $q$tekstil$q$, $q$[{"name": "CNN Indonesia: Dulu, menenun sempat dilarang (2015)", "url": "https://www.cnnindonesia.com/gaya-hidup/20151126115957-269-94201/dulu-menenun-sempat-dilarang"}]$q$::jsonb),
($q$tenun-endek$q$, $q$Tenun Endek$q$,
 $q$Kain tenun ikat Bali yang motifnya dibuat dengan mengikat dan mewarnai benang pakan sebelum ditenun; tercatat sebagai Kekayaan Intelektual Komunal pada 2020.$q$,
 $q$Pada endek, yang diikat dan diberi warna adalah benang pakan (benang melintang). Setelah ditenun bersama benang lungsi polos, pola pada pakan membentuk motif. Ini berbeda dari gringsing yang mengikat kedua benang.

Endek berkembang di beberapa sentra seperti Gianyar, Klungkung, Karangasem, dan Buleleng. Sebagian motif hanya dipakai untuk upacara adat, sedangkan yang lain untuk sehari-hari.

Pemerintah Provinsi Bali mendorong penggunaannya melalui Surat Edaran Gubernur Bali Nomor 4 Tahun 2021.$q$,
 $q$teknik$q$::public.content_kind, $q${"endek","tenun ikat","bali","tekstil"}$q$::text[], 4,
 $q$Antara Bali: Kain endek Sekar Jepun, kain tenun asli Kota Denpasar$q$, $q$https://bali.antaranews.com/berita/309729/kain-endek-sekar-jepun-kain-tenun-asli-kota-denpasar$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Bali$q$, $q$teknik$q$, $q$[{"name": "Indonesia Travel: Tenun Endek", "url": "https://www.indonesia.travel/id-id/travel-ideas/culture/tenun-endek/"}, {"name": "Jurnal Pendidikan Teknologi dan Kejuruan Undiksha: Motif kain tenun endek (2023)", "url": "https://ejournal.undiksha.ac.id/index.php/JPTK/article/download/68108/27395/193054"}]$q$::jsonb),
($q$motif-pucuk-rebung$q$, $q$Motif Pucuk Rebung (Tumpal)$q$,
 $q$Ragam hias Melayu berbentuk segitiga yang diambil dari tunas bambu; pada kain sering ditempatkan di kepala kain dan disebut motif tumpal.$q$,
 $q$Pucuk rebung adalah motif paling dominan pada tenun Melayu. Bentuk dasarnya segitiga menyerupai tunas bambu, sering dikelilingi sulur dan daun. Pada songket, motif ini banyak ditempatkan di ujung atau kepala kain sehingga disebut tumpal.

Maknanya berkaitan dengan kesuburan, kesabaran, dan kekuatan yang tumbuh dari dalam. Motif ini berkembang menjadi puluhan variasi bentuk dan juga dipakai pada ukiran serta anyaman.

Segitiga tumpal adalah contoh bagaimana bentuk geometris sederhana dapat menjadi motif yang kaya makna.$q$,
 $q$konsep$q$::public.content_kind, $q${"pucuk rebung","tumpal","melayu","motif","segitiga"}$q$::text[], 4,
 $q$Jurnal Gramatika: Pucuk rebung sebagai simbol Melayu Riau (2022)$q$, $q$https://garuda.kemdikbud.go.id/documents/detail/2710781$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Riau$q$, $q$motif$q$, $q$[{"name": "Jurnal Rupa Telkom University: motif pucuk rebung pada songket Melayu Riau", "url": "https://journals.telkomuniversity.ac.id/rupa/article/download/3773/1770"}]$q$::jsonb),
($q$tanjak-melayu$q$, $q$Tanjak Melayu$q$,
 $q$Penutup kepala tradisional laki-laki Melayu yang dibuat dengan melipat dan mengikat kain songket atau kain bermotif; setiap bentuk lipatan memiliki nama dan makna.$q$,
 $q$Tanjak, juga disebut tengkolok atau destar, dibentuk dari selembar kain yang dilipat dengan teknik khusus hingga berbentuk mahkota yang simetris.

Setiap gaya lipatan memiliki nama dan makna. Penelitian di Siak, misalnya, mencatat tanjak elang menyongsong angin (kebijaksanaan dan ketelitian) dan pial ayam (keberanian). Tanjak dahulu juga menandai kedudukan pemakainya.

Membuat tanjak dari kertas dapat menjadi latihan melipat dan memahami simetri tiga dimensi.$q$,
 $q$karya$q$::public.content_kind, $q${"tanjak","melayu","busana","lipat","simetri"}$q$::text[], 4,
 $q$Indonesia Travel (Kemenparekraf): Riau Malay Tanjak$q$, $q$https://www.indonesia.travel/ru-ru/destination/sumatra/riau/tanjak-melayu-riau$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Riau$q$, $q$kriya$q$, $q$[{"name": "Jurnal Serupa UNP: Bentuk, motif, dan makna tanjak di Siak", "url": "https://ejournal.unp.ac.id/index.php/serupa/article/view/100277/100111"}]$q$::jsonb),
($q$teknik-tenun-ikat$q$, $q$Teknik Tenun Ikat$q$,
 $q$Teknik membuat motif kain dengan mengikat bagian benang sesuai pola lalu mencelupnya sebelum ditenun; dikenal ikat lungsi, ikat pakan, dan ikat ganda.$q$,
 $q$Pada tenun ikat, benang diikat rapat di bagian tertentu lalu dicelup pewarna. Bagian yang terikat tidak terkena warna. Setelah ikatan dibuka dan benang ditenun, pola itu muncul pada kain.

Berdasarkan benang yang diikat, ada ikat lungsi (misalnya hinggi Sumba), ikat pakan (misalnya endek Bali), dan ikat ganda (gringsing Tenganan) yang mengikat kedua jenis benang.

Pola ikat biasanya tampak sedikit kabur di tepinya karena pewarna merembes; ciri ini menjadi keindahan tersendiri.$q$,
 $q$teknik$q$::public.content_kind, $q${"tenun ikat","teknik","tekstil","rintang warna"}$q$::text[], 4,
 $q$Jurnal Moda UC: tenun ikat Tanimbar (penjelasan proses ikat-celup)$q$, $q$https://journal.uc.ac.id/index.php/moda/article/download/1802/1485$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nasional$q$, $q$teknik$q$, $q$[{"name": "Australian Museum: Double Ikat Gringsing", "url": "https://australian.museum/learn/news/blog/balinese-expressions-double-ikat-gringsing/"}]$q$::jsonb),
($q$teknik-songket$q$, $q$Teknik Songket$q$,
 $q$Teknik tenun yang membentuk motif dengan menyisipkan benang tambahan, sering benang emas atau perak, sambil menjungkit benang lungsi.$q$,
 $q$Nama songket berkaitan dengan proses menjungkit (mengungkit) benang lungsi untuk menyisipkan benang tambahan. Benang tambahan itu membentuk motif yang tampak timbul di permukaan kain.

Songket berkembang di banyak daerah Melayu dan sekitarnya, antara lain Palembang, Minangkabau, Riau, Bangka Belitung (bersama teknik ikat pada cual), Lombok, dan Bali.

Karena motifnya disusun dari titik silang benang, pola songket mirip gambar piksel dan dapat dirancang di kertas berpetak.$q$,
 $q$teknik$q$::public.content_kind, $q${"songket","teknik","tenun","tekstil"}$q$::text[], 4,
 $q$Jurnal Dimensi Trisakti: Tafsir kain tenun songket Bukittinggi$q$, $q$https://e-journal.trisakti.ac.id/index.php/dimensi/article/download/1778/1538/3617$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nasional$q$, $q$teknik$q$, $q$[]$q$::jsonb),
($q$pakaian-adat-kepulauan-riau$q$, $q$Kebaya Labuh dan Teluk Belanga$q$,
 $q$Pakaian adat Melayu Kepulauan Riau: kebaya labuh untuk perempuan yang panjang hingga di bawah lutut, dan teluk belanga untuk laki-laki yang dipadukan dengan kain songket.$q$,
 $q$Busana adat Melayu di Kepulauan Riau mencerminkan nilai kesopanan dengan potongan longgar dan tertutup. Kebaya labuh adalah kebaya panjang untuk perempuan, sedangkan teluk belanga dipakai laki-laki bersama kain samping songket.

Aksesori seperti tanjak melengkapi busana laki-laki pada acara adat.

Busana ini dapat dipelajari dari potongan, panjang, dan kain pendampingnya untuk tugas desain busana sederhana.$q$,
 $q$karya$q$::public.content_kind, $q${"busana adat","melayu","kepulauan riau","kebaya labuh"}$q$::text[], 4,
 $q$Indonesia Travel (Kemenparekraf): Pakaian Adat Kepulauan Riau$q$, $q$https://www.indonesia.travel/id-id/travel-ideas/culture/traditional-clothing-of-the-riau-island-a-symbol-of-elegance/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Kepulauan Riau$q$, $q$tekstil$q$, $q$[]$q$::jsonb)
on conflict (slug) do nothing;

-- Entri awal migrasi 10 masuk kelompok Nasional agar tampil pada filter daerah.
update public.public_items set region = 'Nasional' where slug in ('batik-indonesia', 'keris-indonesia', 'wayang') and region like 'Indonesia%';

-- ===== 20261204000016_cp_fase_e_f.sql =====
-- RUPA EDU — CP Seni Rupa Fase E dan Fase F (3 Des 2026).
--
-- Fase F: DIGANTI dengan rumusan dari Panduan Guru Seni Rupa untuk SMA/MA Kelas XII (Edisi Revisi, 2025) terbitan
--   Kemendikdasmen, Panduan Umum hlm. 9–10, yang menyatakan berdasar Keputusan Kepala BSKAP 046/H/KR/2025.
--   Teks Fase F sebelumnya (migrasi 13) tidak cocok dengan CP 032/H/KR/2024 maupun rumusan 046 tersebut.
--   Satu salah ketik di sumber ("perasaaan") ditulis "perasaan".
-- Fase E: dari dokumen perangkat sekolah (CP Fase E, berjudul Keputusan BSKAP Nomor 32 Tahun 2024). Belum ada rumusan
--   046/H/KR/2025 untuk Fase E dari sumber resmi yang bisa diperiksa; super admin wajib mencocokkan sebelum menandai diperiksa.
-- Keduanya diperiksa = false.

insert into public.cp_reference (mapel, fase, kelas, capaian_umum, elemen, rasional, sumber, halaman, diperiksa, updated_by)
values ('seni_rupa', 'E', $cp$Umumnya untuk Kelas X SMA/MA/SMK/MAK/Program Paket C$cp$,
  $cp$Pada akhir Fase E, peserta didik mampu membuat karya rupa berdasarkan perasaan, minat, pengetahuan, peristiwa aktual, pengalaman, dan respons terhadap isu sosial dalam masyarakat, menggunakan gagasannya sendiri atau mengambil inspirasi dari luar dirinya dengan menggunakan dan mengembangkan variasi unsur rupa, prinsip desain, gaya, atau teknik tertentu yang dipilihnya, serta pengetahuan interdisipliner.

Peserta didik mampu mempresentasikan, memberi dan menerima umpan balik, menyatakan pendapat mengenai karya dan penciptaan karya seni rupa secara runtut dan terperinci dengan menggunakan kosa kata seni rupa yang tepat.$cp$,
  $cp$[{"nama": "Mengalami (Experiencing)", "deskripsi": "Peserta didik mengeksplorasi unsur-unsur rupa dan prinsip desain di lingkungan sekitarnya dan pada sebuah karya seni rupa. Peserta didik mengeksplorasi gaya seni rupa yang digunakan pada sebuah karya seni rupa. Peserta didik menyimpulkan hasil eksplorasi unsur-unsur rupa, prinsip desain, dan gaya seni rupa."}, {"nama": "Merefleksikan (Reflecting)", "deskripsi": "Peserta didik mempresentasikan, memberi dan menerima umpan balik, menyatakan pendapat mengenai karya dan penciptaan karya seni rupa secara runtut dan terperinci dengan menggunakan kosa kata seni rupa yang tepat."}, {"nama": "Berpikir dan Bekerja Artistik (Thinking and Working Artistically)", "deskripsi": "Peserta didik mengeksplorasi dan mengembangkan gagasan atau rencana untuk menciptakan karya seni rupa berdasarkan pengalaman, keterampilan, dan pengetahuan yang diperoleh dalam mata pelajaran seni rupa atau mata pelajaran lain. Peserta didik berkolaborasi dengan individu, kelompok, atau bidang keilmuan lain untuk menciptakan karya seni rupa. Peserta didik secara terampil menggunakan jenis alat, bahan, dan teknik spesifik yang dipilih untuk menciptakan karya seni rupa."}, {"nama": "Menciptakan (Making/ Creating)", "deskripsi": "Peserta didik membuat karya rupa berdasarkan gagasannya sendiri atau mengambil inspirasi dari luar dirinya dengan menggunakan dan menggabungkan pengetahuan unsur rupa, prinsip desain, gaya, atau teknik tertentu yang dipilihnya."}, {"nama": "Berdampak (Impacting)", "deskripsi": "Peserta didik memberikan respons terhadap kejadian sehari-hari, keadaan lingkungan sekitar, isu-isu kontemporer di masyarakat, perasaan atau emosinya, minat, dan pengalaman dirinya melalui karya seni rupa yang memberi dampak positif bagi diri dan lingkungan sekitarnya."}]$cp$::jsonb,
  $cp$Mata pelajaran Seni dan Budaya merupakan wahana untuk menumbuhkan kepekaan peserta didik terhadap keindahan. Kepekaan terhadap keindahan membantu seseorang untuk dapat memaknai hidupnya dan menjalani hidupnya dengan optimal. Pembelajaran seni sangat penting untuk membangun kemampuan olah rasa peserta didik, sehingga mereka mampu meregulasi dirinya, memiliki sifat mencintai keindahan, menghargai keberagaman, dan menjunjung perdamaian. Mata pelajaran Seni dan Budaya berfokus pada kemampuan seseorang untuk merespons sebuah situasi atau konflik melalui visual (seni rupa), bunyi (seni musik), pola dan gerak (seni tari), dan kesatuan gerak, ekspresi, dan suara (seni teater).

Pembelajaran seni rupa mendorong terbentuknya profil pelajar Pancasila, dengan membiasakan berpikir terbuka, kreatif, apresiatif, empatik, serta menghargai kearifan lokal dan kebinekaan global, mengolah rasa dan mengembangkan nilai- nilai estetika, logika, dan etika. Pembelajaran seni rupa juga memberikan pengalaman mengamati, menikmati keindahan, dan mengalami proses perenungan diri untuk diekspresikan menjadi karya seni rupa yang berdampak pada diri, lingkungan maupun masyarakat.$cp$,
  $cp$Dokumen CP Fase E Seni Rupa dari perangkat sekolah, berjudul Keputusan BSKAP Nomor 32 Tahun 2024 (diterima 3 Des 2026). Sudah diganti 046/H/KR/2025; belum dicocokkan$cp$,
  null, false, null)
on conflict (mapel, fase) do nothing;

update public.cp_reference set
  capaian_umum = $cp$Pada akhir Fase F, peserta didik memiliki kemampuan sebagai berikut.$cp$,
  elemen = $cp$[{"nama": "Mengalami (Experiencing)", "deskripsi": "Pada akhir fase F, peserta didik mampu mengembangkan unsur rupa dan prinsip desain dalam benda-benda di sekitar/karya seni rupa."}, {"nama": "Merefleksikan (Reflecting)", "deskripsi": "Pada akhir fase F, peserta didik merefleksikan, mengapresiasi, berdiskusi dan berargumentasi, serta menganalisis unsur rupa, prinsip desain, dan fungsi dalam karya diri sendiri dan teman sekelas menggunakan kosakata seni rupa yang sesuai."}, {"nama": "Berpikir dan Bekerja Artistik (Thinking and Working Artistically)", "deskripsi": "Pada akhir fase F, peserta didik memanfaatkan alternatif/potensi alat dan bahan yang ada di lingkungan sekitar dan terampil dalam menggunakannya. Peserta didik menghubungkan seni dan berkolaborasi dengan kelompok atau bidang keilmuan lain dalam berkarya seni rupa."}, {"nama": "Menciptakan (Making/ Creating)", "deskripsi": "Pada akhir fase F, peserta didik mampu membuat karya seni rupa berdasarkan pengalaman dan/atau hasil pengamatan terhadap lingkungan sekitar, dengan mempertimbangkan fungsi, menggunakan gaya atau teknik yang dikuasai."}, {"nama": "Berdampak (Impacting)", "deskripsi": "Pada akhir fase F, peserta didik mengembangkan karya seni rupa dengan tujuan mengajak orang lain merespons pengalaman sehari-hari, perasaan, minat, dan/atau isu sosial dalam masyarakat."}]$cp$::jsonb,
  sumber = $cp$Panduan Guru Seni Rupa untuk SMA/MA Kelas XII Edisi Revisi (Kemendikdasmen, 2025), Panduan Umum, mengutip Keputusan Kepala BSKAP 046/H/KR/2025$cp$,
  halaman = '9–10', diperiksa = false, updated_at = now()
where mapel = 'seni_rupa' and fase = 'F';

-- ===== 20261204000017_arena_kelas.sql =====
-- RUPA EDU — Arena Permainan: set soal buatan guru untuk kelasnya (4 Des 2026).
-- Guru kelas menulis/mengubah; siswa, wali, dan admin sekolah kelas itu hanya membaca set yang sudah terbit.
create table public.arena_sets (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references public.classes (id) on delete cascade,
  game        text not null check (game in ('kuis', 'memori', 'kelompok', 'urut', 'kata')),
  title       text not null check (char_length(title) between 3 and 120),
  data        jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 60000),
  published   boolean not null default false,
  created_by  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index arena_sets_class_idx on public.arena_sets (class_id, created_at desc);
alter table public.arena_sets enable row level security;

create policy arena_sets_read on public.arena_sets for select to authenticated
  using (public.manages_class(class_id) or (published and public.can_view_class(class_id)));
create policy arena_sets_insert on public.arena_sets for insert to authenticated
  with check (public.teaches_class(class_id) and created_by = auth.uid());
create policy arena_sets_update on public.arena_sets for update to authenticated
  using (public.teaches_class(class_id)) with check (public.teaches_class(class_id));
create policy arena_sets_delete on public.arena_sets for delete to authenticated
  using (public.teaches_class(class_id));

grant select, delete on public.arena_sets to authenticated;
grant insert (class_id, game, title, data, published) on public.arena_sets to authenticated;
grant update (title, data, published, updated_at) on public.arena_sets to authenticated;

-- ===== 20261204000018_gambar_berlisensi.sql =====
-- RUPA EDU — Foto berlisensi terbuka untuk entri pengetahuan/Nusantara (4 Des 2026).
-- Hanya dari upload.wikimedia.org (Wikimedia Commons). Setiap foto wajib punya halaman sumber, pembuat, dan lisensi terbuka.
alter table public.public_items
  add column if not exists image_url text check (image_url ~ '^https://upload\.wikimedia\.org/wikipedia/commons/' and char_length(image_url) <= 500),
  add column if not exists image_page text check (image_page ~ '^https://commons\.wikimedia\.org/wiki/File:' and char_length(image_page) <= 500),
  add column if not exists image_author text check (char_length(image_author) between 1 and 200),
  add column if not exists image_license text check (image_license in ('CC0', 'Public domain', 'CC BY 2.0', 'CC BY 3.0', 'CC BY 4.0', 'CC BY-SA 2.0', 'CC BY-SA 3.0', 'CC BY-SA 4.0')),
  add column if not exists image_alt text check (char_length(image_alt) between 5 and 300);

-- Foto tampil hanya bila datanya lengkap.
alter table public.public_items drop constraint if exists public_items_image_lengkap;
alter table public.public_items add constraint public_items_image_lengkap check (
  image_url is null or (image_page is not null and image_author is not null and image_license is not null and image_alt is not null));

-- ===== 20261205000019_daftar_siswa.sql =====
-- RUPA EDU — Daftar siswa per kelas dengan kode pribadi (5 Des 2026).
-- Guru mengimpor nama siswa (nama + rombel saja, tanpa NIS/surel). RUPA membuat kode pribadi 10 karakter per siswa
-- untuk dicetak. Siswa mendaftar dengan surelnya sendiri lalu memasukkan kode itu: otomatis masuk kelas yang benar
-- dan nama tampilannya mengikuti nama di daftar. Siswa tidak bisa melihat daftar; kode hanya dipakai sekali.

-- Kode acak dari huruf/angka yang tidak mirip satu sama lain (tanpa 0/O, 1/I/L).
create or replace function public.kode_acak(n int) returns text
language plpgsql volatile set search_path = '' as $$
declare abjad constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; k text := '';
begin
  for i in 1..n loop
    k := k || substr(abjad, (get_byte(uuid_send(gen_random_uuid()), 0) % 31) + 1, 1);
  end loop;
  return k;
end;
$$;

create table public.student_codes (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references public.classes (id) on delete cascade,
  nama        text not null check (char_length(nama) between 2 and 80),
  rombel      text check (char_length(rombel) <= 20),
  kode        text not null unique default public.kode_acak(10) check (kode ~ '^[A-Z0-9]{10}$'),
  claimed_by  uuid references public.profiles (id) on delete set null,
  claimed_at  timestamptz,
  created_by  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index student_codes_class_idx on public.student_codes (class_id, nama);
alter table public.student_codes enable row level security;

-- Hanya guru kelas dan admin sekolahnya yang melihat daftar (beserta kodenya). Siswa, wali, dan umum tidak.
create policy student_codes_read on public.student_codes for select to authenticated using (public.manages_class(class_id));
create policy student_codes_insert on public.student_codes for insert to authenticated
  with check (public.teaches_class(class_id) and created_by = auth.uid() and claimed_by is null);
-- Baris yang sudah dipakai siswa tidak dihapus dari sini (agar riwayat tautan tetap jelas).
create policy student_codes_delete on public.student_codes for delete to authenticated
  using (public.teaches_class(class_id) and claimed_by is null);

grant select, delete on public.student_codes to authenticated;
grant insert (class_id, nama, rombel) on public.student_codes to authenticated;

-- Ganti kode yang hilang/tersebar (hanya bila belum dipakai).
create or replace function public.roster_kode_baru(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.student_codes; k text;
begin
  select * into r from public.student_codes where id = p_id for update;
  if not found or not public.teaches_class(r.class_id) then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  if r.claimed_by is not null then raise exception 'Kode sudah dipakai siswa; tidak perlu diganti' using errcode = 'P0001'; end if;
  loop
    k := public.kode_acak(10);
    exit when not exists (select 1 from public.student_codes where kode = k);
  end loop;
  update public.student_codes set kode = k where id = p_id;
  perform public.log_event('roster.kode_baru', null, 'student_codes', p_id::text, '{}'::jsonb);
  return k;
end;
$$;
revoke all on function public.roster_kode_baru(uuid) from public;
grant execute on function public.roster_kode_baru(uuid) to authenticated;

-- join_with_code kini juga menerima kode siswa 10 karakter (urutan: kode siswa → kode guru → kode wali → kode kelas).
create or replace function public.join_with_code(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  s public.schools; c public.classes; g public.guardian_invites; r public.student_codes;
begin
  if auth.uid() is null then raise exception 'Harus masuk terlebih dahulu' using errcode = '42501'; end if;

  if v_code ~ '^[A-Z0-9]{10}$' then
    select * into r from public.student_codes where kode = v_code for update;
    if not found then raise exception 'Kode tidak dikenali' using errcode = 'P0001'; end if;
    if r.claimed_by is not null and r.claimed_by <> auth.uid() then
      raise exception 'Kode siswa ini sudah dipakai. Bila ini kodemu, minta guru membuat kode baru.' using errcode = 'P0001';
    end if;
    select * into c from public.classes where id = r.class_id;
    if public.has_school_role(c.school_id, array['teacher', 'school_admin']::public.app_role[]) then
      raise exception 'Akun guru atau admin tidak bisa bergabung sebagai siswa' using errcode = 'P0001';
    end if;
    insert into public.memberships (user_id, school_id, role) values (auth.uid(), c.school_id, 'student') on conflict do nothing;
    insert into public.enrollments (class_id, student_id) values (c.id, auth.uid()) on conflict do nothing;
    update public.student_codes set claimed_by = auth.uid(), claimed_at = coalesce(claimed_at, now()) where id = r.id;
    update public.profiles set display_name = r.nama, updated_at = now() where id = auth.uid();
    perform public.log_event('join.student_roster', c.school_id, 'classes', c.id::text, '{}'::jsonb);
    return jsonb_build_object('kind', 'siswa', 'school_id', c.school_id, 'class_id', c.id);
  end if;

  if v_code !~ '^[A-Z0-9]{8}$' then raise exception 'Kode tidak dikenali' using errcode = 'P0001'; end if;

  select * into s from public.schools where teacher_code = v_code;
  if found then
    insert into public.memberships (user_id, school_id, role) values (auth.uid(), s.id, 'teacher') on conflict do nothing;
    perform public.log_event('join.teacher', s.id, 'schools', s.id::text, '{}'::jsonb);
    return jsonb_build_object('kind', 'guru', 'school_id', s.id, 'class_id', null);
  end if;

  select * into g from public.guardian_invites gi where gi.code = v_code for update;
  if found then
    if g.used_at is not null or g.expires_at < now() then
      raise exception 'Kode wali sudah dipakai atau kedaluwarsa. Minta kode baru ke guru kelas.' using errcode = 'P0001';
    end if;
    if g.student_id = auth.uid() then raise exception 'Kode wali tidak bisa dipakai oleh siswa itu sendiri' using errcode = 'P0001'; end if;
    insert into public.memberships (user_id, school_id, role) values (auth.uid(), g.school_id, 'guardian') on conflict do nothing;
    insert into public.guardian_links (guardian_id, student_id, school_id, verified_at)
      values (auth.uid(), g.student_id, g.school_id, now())
      on conflict (guardian_id, student_id) do update set verified_at = now();
    update public.guardian_invites set used_by = auth.uid(), used_at = now() where guardian_invites.code = g.code;
    perform public.log_event('join.guardian', g.school_id, 'profiles', g.student_id::text, '{}'::jsonb);
    return jsonb_build_object('kind', 'wali', 'school_id', g.school_id, 'class_id', null);
  end if;

  select * into c from public.classes where join_code = v_code and join_enabled;
  if not found then raise exception 'Kode tidak dikenali' using errcode = 'P0001'; end if;
  if public.has_school_role(c.school_id, array['teacher', 'school_admin']::public.app_role[]) then
    raise exception 'Akun guru atau admin tidak bisa bergabung sebagai siswa' using errcode = 'P0001';
  end if;
  insert into public.memberships (user_id, school_id, role) values (auth.uid(), c.school_id, 'student') on conflict do nothing;
  insert into public.enrollments (class_id, student_id) values (c.id, auth.uid()) on conflict do nothing;
  perform public.log_event('join.student', c.school_id, 'classes', c.id::text, '{}'::jsonb);
  return jsonb_build_object('kind', 'siswa', 'school_id', c.school_id, 'class_id', c.id);
end;
$$;

-- ===== 20261206000020_masuk_siswa_kunjungan.sql =====
-- RUPA EDU — Login siswa dengan kode + PIN 4 angka tanpa email, dan rekap pengunjung umum (6 Des 2026).
--
-- Siswa: guru membuat kode per nomor absen (mis. XII1-01) dengan PIN 4 angka acak. Nama asli siswa TIDAK disimpan:
-- nama tampilan siswa = kodenya; guru mencocokkan kode dengan daftar nama miliknya sendiri di luar RUPA EDU.
-- Akun siswa memakai alamat buatan (tidak ada email sungguhan). Kata sandi akun = rahasia acak 32 karakter yang
-- hanya diberikan oleh masuk_siswa() setelah kode + PIN benar; 5 kali salah → kode terkunci 15 menit.
--
-- Pengunjung: hitungan anonim per hari dan bagian situs (tanpa nama, tanpa alamat IP, tanpa cookie pelacak).

-- ---------------------------------------------------------------- kode siswa per absen
alter table public.student_codes
  add column if not exists kode_login  text unique check (kode_login ~ '^[A-Z0-9]{1,10}-[0-9]{2,3}$'),
  add column if not exists pin         text check (pin ~ '^[0-9]{4}$'),
  add column if not exists absen       int check (absen between 1 and 999),
  add column if not exists gagal       int not null default 0,
  add column if not exists kunci_sampai timestamptz;

-- Rahasia login dipisah: RLS aktif tanpa policy → hanya fungsi security definer yang bisa membacanya.
create table public.student_code_secrets (
  code_id uuid primary key references public.student_codes (id) on delete cascade,
  token   text not null unique check (token ~ '^[a-f0-9]{32}$')
);
alter table public.student_code_secrets enable row level security;
revoke all on public.student_code_secrets from anon, authenticated;

create or replace function public.pin_acak() returns text
language sql volatile set search_path = '' as $$
  select lpad(((get_byte(uuid_send(gen_random_uuid()), 0) * 256 + get_byte(uuid_send(gen_random_uuid()), 1)) % 10000)::text, 4, '0');
$$;

create or replace function public.email_siswa(p_token text) returns text
language sql immutable set search_path = '' as $$ select 's' || p_token || '@siswa.rupa-edu.id' $$;

-- Guru kelas membuat kode untuk absen p_dari..p_sampai. Kode yang sudah ada dilewati. Mengembalikan jumlah kode baru.
create or replace function public.buat_kode_siswa(p_class uuid, p_rombel text, p_dari int, p_sampai int) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_prefix text := upper(regexp_replace(coalesce(p_rombel, ''), '[^A-Za-z0-9]', '', 'g'));
  v_kode text; v_id uuid; n int := 0;
begin
  if not public.teaches_class(p_class) then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  if v_prefix !~ '^[A-Z0-9]{1,10}$' then raise exception 'Rombel harus 1–10 huruf/angka, mis. XII-1' using errcode = 'P0001'; end if;
  if p_dari < 1 or p_sampai < p_dari or p_sampai > 999 or p_sampai - p_dari >= 60 then
    raise exception 'Nomor absen 1–999, paling banyak 60 sekali buat' using errcode = 'P0001';
  end if;
  for i in p_dari..p_sampai loop
    v_kode := v_prefix || '-' || lpad(i::text, 2, '0');
    continue when exists (select 1 from public.student_codes where kode_login = v_kode);
    insert into public.student_codes (class_id, nama, rombel, kode_login, pin, absen, created_by)
      values (p_class, v_kode, left(coalesce(p_rombel, ''), 20), v_kode, public.pin_acak(), i, auth.uid())
      returning id into v_id;
    insert into public.student_code_secrets (code_id, token) values (v_id, replace(gen_random_uuid()::text, '-', ''));
    n := n + 1;
  end loop;
  perform public.log_event('roster.buat_kode', null, 'classes', p_class::text, jsonb_build_object('jumlah', n));
  return n;
end $$;

-- Guru kelas: PIN baru dan buka kunci (kartu hilang / siswa lupa). Akun siswa tetap sama.
create or replace function public.pin_siswa_baru(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.student_codes; v text := public.pin_acak();
begin
  select * into r from public.student_codes where id = p_id;
  if not found or not public.teaches_class(r.class_id) then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  update public.student_codes set pin = v, gagal = 0, kunci_sampai = null where id = p_id;
  perform public.log_event('roster.pin_baru', null, 'student_codes', p_id::text, '{}'::jsonb);
  return v;
end $$;

-- Siapa pun (belum masuk): kode + PIN → alamat dan kata sandi akun siswa. Tidak melempar galat agar hitungan gagal tersimpan.
create or replace function public.masuk_siswa(p_kode text, p_pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_kode text := upper(regexp_replace(coalesce(p_kode, ''), '[^A-Za-z0-9-]', '', 'g'));
  r public.student_codes; t text;
begin
  select * into r from public.student_codes where kode_login = v_kode for update;
  if not found or r.pin is null then return jsonb_build_object('ok', false, 'pesan', 'Kode atau PIN salah.'); end if;
  if r.kunci_sampai is not null and r.kunci_sampai > now() then
    return jsonb_build_object('ok', false, 'pesan', 'Kode ini terkunci sementara karena PIN salah 5 kali. Coba lagi 15 menit lagi atau minta guru membuat PIN baru.');
  end if;
  if coalesce(p_pin, '') <> r.pin then
    if r.gagal + 1 >= 5 then
      -- Pengunjung belum masuk, jadi tidak ada jejak audit; guru melihat status "terkunci" di daftar siswa.
      update public.student_codes set gagal = 0, kunci_sampai = now() + interval '15 minutes' where id = r.id;
    else
      update public.student_codes set gagal = r.gagal + 1 where id = r.id;
    end if;
    return jsonb_build_object('ok', false, 'pesan', 'Kode atau PIN salah.');
  end if;
  update public.student_codes set gagal = 0, kunci_sampai = null where id = r.id;
  select token into t from public.student_code_secrets where code_id = r.id;
  return jsonb_build_object('ok', true, 'email', public.email_siswa(t), 'password', 'Rupa-' || t, 'baru', r.claimed_by is null);
end $$;

-- Akun siswa (alamat buatan dari rahasia kode) mengklaim kodenya: masuk sekolah & kelas, nama tampilan = kode.
create or replace function public.klaim_kode_siswa(p_kode text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_kode text := upper(regexp_replace(coalesce(p_kode, ''), '[^A-Za-z0-9-]', '', 'g'));
  r public.student_codes; c public.classes; t text;
begin
  if auth.uid() is null then raise exception 'Harus masuk terlebih dahulu' using errcode = '42501'; end if;
  select * into r from public.student_codes where kode_login = v_kode for update;
  if not found then raise exception 'Kode tidak dikenali' using errcode = 'P0001'; end if;
  select token into t from public.student_code_secrets where code_id = r.id;
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> public.email_siswa(t) then
    raise exception 'Akun ini bukan akun kode siswa tersebut' using errcode = '42501';
  end if;
  if r.claimed_by is not null and r.claimed_by <> auth.uid() then raise exception 'Kode siswa ini sudah dipakai' using errcode = 'P0001'; end if;
  select * into c from public.classes where id = r.class_id;
  insert into public.memberships (user_id, school_id, role) values (auth.uid(), c.school_id, 'student') on conflict do nothing;
  insert into public.enrollments (class_id, student_id) values (c.id, auth.uid()) on conflict do nothing;
  update public.student_codes set claimed_by = auth.uid(), claimed_at = coalesce(claimed_at, now()) where id = r.id;
  update public.profiles set display_name = r.kode_login, updated_at = now() where id = auth.uid();
  perform public.log_event('join.student_kode', c.school_id, 'classes', c.id::text, '{}'::jsonb);
  return jsonb_build_object('class_id', c.id);
end $$;

revoke all on function public.pin_acak(), public.email_siswa(text) from public;
grant execute on function public.buat_kode_siswa(uuid, text, int, int), public.pin_siswa_baru(uuid), public.klaim_kode_siswa(text) to authenticated;
grant execute on function public.masuk_siswa(text, text) to anon, authenticated;

-- ---------------------------------------------------------------- rekap pengunjung umum (anonim)
create table public.kunjungan_harian (
  tanggal  date not null default ((now() at time zone 'Asia/Jakarta')::date),
  bagian   text not null check (bagian in ('semua', 'beranda', 'pengetahuan', 'perpustakaan', 'artlab', 'nusantara', 'galeri', 'cari', 'lain')),
  jumlah   int not null default 0 check (jumlah >= 0),
  primary key (tanggal, bagian)
);
alter table public.kunjungan_harian enable row level security;
create policy kunjungan_read on public.kunjungan_harian for select to authenticated using (public.is_super_admin());
grant select on public.kunjungan_harian to authenticated;

create or replace function public.catat_kunjungan(p_bagian text) returns void
language plpgsql security definer set search_path = '' as $$
declare d date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if p_bagian not in ('semua', 'beranda', 'pengetahuan', 'perpustakaan', 'artlab', 'nusantara', 'galeri', 'cari', 'lain') then return; end if;
  insert into public.kunjungan_harian (tanggal, bagian, jumlah) values (d, p_bagian, 1)
    on conflict (tanggal, bagian) do update set jumlah = public.kunjungan_harian.jumlah + 1;
end $$;
grant execute on function public.catat_kunjungan(text) to anon, authenticated;

-- Kode siswa hanya dibuat lewat buat_kode_siswa (agar nama asli tidak masuk lewat jalur lain).
revoke insert on public.student_codes from authenticated;
drop policy if exists student_codes_insert on public.student_codes;

-- ===== 20261209000021_guru_tamu_bank_soal.sql =====
-- RUPA EDU — Guru tamu dan Bank Soal (9 Des 2026).
--
-- Guru tamu: guru Seni Rupa dari sekolah lain mengajukan akun; super admin menyetujui dan memberi kode pribadi
-- sekali pakai. Guru tamu boleh memakai Bank Soal dan Pembuat LKPD, tetapi TIDAK menjadi anggota sekolah:
-- tidak bisa membuat kelas, mengunggah foto karya, atau berpameran.
-- Bank Soal: satu baris per bab buku (JSON tervalidasi aplikasi), hanya super admin yang mengisi.

-- ---------------------------------------------------------------- permintaan akun guru tamu
create table public.permintaan_guru_tamu (
  id          uuid primary key default gen_random_uuid(),
  nama        text not null check (char_length(nama) between 3 and 100),
  kontak      text not null check (char_length(kontak) between 5 and 120),   -- surel atau nomor WhatsApp untuk mengirim kode
  sekolah     text not null check (char_length(sekolah) between 3 and 160),
  jenjang     text not null check (jenjang in ('SD', 'SMP', 'SMA', 'SMK', 'Lainnya')),
  kota        text not null check (char_length(kota) between 2 and 80),
  alasan      text not null default '' check (char_length(alasan) <= 600),
  status      text not null default 'menunggu' check (status in ('menunggu', 'disetujui', 'ditolak')),
  kode        text unique check (kode ~ '^[A-Z0-9]{8}$'),
  dipakai_oleh uuid references public.profiles (id) on delete set null,
  dipakai_at  timestamptz,
  catatan     text not null default '' check (char_length(catatan) <= 400),
  diputuskan_oleh uuid references public.profiles (id) on delete set null,
  diputuskan_at timestamptz,
  created_at  timestamptz not null default now()
);
alter table public.permintaan_guru_tamu enable row level security;
create policy permintaan_guru_tamu_read on public.permintaan_guru_tamu for select to authenticated using (public.is_super_admin());
grant select on public.permintaan_guru_tamu to authenticated;

create table public.guru_tamu (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  permintaan_id uuid references public.permintaan_guru_tamu (id) on delete set null,
  sekolah    text not null,
  jenjang    text not null,
  aktif      boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.guru_tamu enable row level security;
create policy guru_tamu_read on public.guru_tamu for select to authenticated using (user_id = auth.uid() or public.is_super_admin());
grant select on public.guru_tamu to authenticated;

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('tugas', 'kuis', 'pengumuman', 'nilai', 'kurasi', 'persetujuan_wali', 'materi', 'moderasi', 'tantangan', 'guru_tamu'));

-- Siapa pun boleh mengajukan (tanpa login). Batas: 3 permintaan menunggu per kontak; 30 menunggu secara total.
create or replace function public.ajukan_guru_tamu(p_nama text, p_kontak text, p_sekolah text, p_jenjang text, p_kota text, p_alasan text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; a record;
begin
  if (select count(*) from public.permintaan_guru_tamu where status = 'menunggu' and lower(kontak) = lower(trim(p_kontak))) >= 3
     or (select count(*) from public.permintaan_guru_tamu where status = 'menunggu') >= 30 then
    raise exception 'Permintaan sedang menumpuk. Coba lagi beberapa hari lagi.' using errcode = 'P0001';
  end if;
  insert into public.permintaan_guru_tamu (nama, kontak, sekolah, jenjang, kota, alasan)
    values (trim(p_nama), trim(p_kontak), trim(p_sekolah), p_jenjang, trim(p_kota), coalesce(trim(p_alasan), ''))
    returning id into v_id;
  for a in select distinct m.user_id from public.memberships m where m.role = 'super_admin' loop
    insert into public.notifications (user_id, kind, ref_id, title, body, link)
      values (a.user_id, 'guru_tamu', v_id, left('Permintaan akun guru tamu: ' || trim(p_nama), 200), left(trim(p_sekolah) || ' · ' || p_jenjang || ' · ' || trim(p_kota), 500), '/admin/guru-tamu')
      on conflict do nothing;
  end loop;
end $$;

create or replace function public.putuskan_guru_tamu(p_id uuid, p_setuju boolean, p_catatan text default '') returns text
language plpgsql security definer set search_path = '' as $$
declare v_kode text := null;
begin
  if not public.is_super_admin() then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  if p_setuju then
    loop
      v_kode := public.kode_acak(8);
      exit when not exists (select 1 from public.permintaan_guru_tamu where kode = v_kode) and not exists (select 1 from public.schools where teacher_code = v_kode)
        and not exists (select 1 from public.classes where join_code = v_kode) and not exists (select 1 from public.guardian_invites where code = v_kode);
    end loop;
  end if;
  update public.permintaan_guru_tamu
     set status = case when p_setuju then 'disetujui' else 'ditolak' end, kode = v_kode, catatan = left(coalesce(p_catatan, ''), 400),
         diputuskan_oleh = auth.uid(), diputuskan_at = now()
   where id = p_id and status <> 'disetujui';
  if not found then raise exception 'Permintaan tidak ditemukan atau sudah disetujui' using errcode = 'P0001'; end if;
  perform public.log_event(case when p_setuju then 'guru_tamu.setuju' else 'guru_tamu.tolak' end, null, 'permintaan_guru_tamu', p_id::text, '{}'::jsonb);
  return v_kode;
end $$;

-- Guru yang sudah membuat akun memasukkan kodenya. Kode sekali pakai.
create or replace function public.klaim_kode_guru_tamu(p_kode text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_code text := upper(regexp_replace(coalesce(p_kode, ''), '[^A-Za-z0-9]', '', 'g')); r public.permintaan_guru_tamu;
begin
  if auth.uid() is null then raise exception 'Harus masuk terlebih dahulu' using errcode = '42501'; end if;
  select * into r from public.permintaan_guru_tamu where kode = v_code and status = 'disetujui' for update;
  if not found then raise exception 'Kode tidak dikenali' using errcode = 'P0001'; end if;
  if r.dipakai_oleh is not null and r.dipakai_oleh <> auth.uid() then raise exception 'Kode guru tamu ini sudah dipakai' using errcode = 'P0001'; end if;
  insert into public.guru_tamu (user_id, permintaan_id, sekolah, jenjang) values (auth.uid(), r.id, r.sekolah, r.jenjang)
    on conflict (user_id) do update set aktif = true, permintaan_id = excluded.permintaan_id, sekolah = excluded.sekolah, jenjang = excluded.jenjang;
  update public.permintaan_guru_tamu set dipakai_oleh = auth.uid(), dipakai_at = coalesce(dipakai_at, now()) where id = r.id;
  update public.profiles set display_name = r.nama, updated_at = now() where id = auth.uid() and display_name is distinct from r.nama;
  perform public.log_event('join.guru_tamu', null, 'permintaan_guru_tamu', r.id::text, '{}'::jsonb);
  return jsonb_build_object('kind', 'guru_tamu');
end $$;

create or replace function public.atur_guru_tamu(p_user uuid, p_aktif boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_super_admin() then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  update public.guru_tamu set aktif = p_aktif where user_id = p_user;
  perform public.log_event('guru_tamu.aktif', null, 'guru_tamu', p_user::text, jsonb_build_object('aktif', p_aktif));
end $$;

-- Boleh memakai perangkat guru (Bank Soal, LKPD): super admin, guru/admin sekolah, atau guru tamu aktif.
create or replace function public.boleh_perangkat() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    public.is_super_admin()
    or exists (select 1 from public.memberships m where m.user_id = auth.uid() and m.role in ('teacher', 'school_admin'))
    or exists (select 1 from public.guru_tamu g where g.user_id = auth.uid() and g.aktif));
$$;

grant execute on function public.ajukan_guru_tamu(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.putuskan_guru_tamu(uuid, boolean, text), public.klaim_kode_guru_tamu(text), public.atur_guru_tamu(uuid, boolean), public.boleh_perangkat() to authenticated;

-- ---------------------------------------------------------------- bank soal per bab
create table public.bank_soal_bab (
  id          uuid primary key default gen_random_uuid(),
  buku_slug   text not null check (buku_slug ~ '^[a-z0-9-]{2,120}$'),
  jenjang     text not null check (jenjang in ('SD', 'SMP', 'SMA')),
  kelas       int not null check (kelas between 1 and 12),
  fase        text not null check (fase in ('A', 'B', 'C', 'D', 'E', 'F')),
  bab_nomor   text not null check (char_length(bab_nomor) between 1 and 10),
  bab_judul   text not null check (char_length(bab_judul) between 1 and 200),
  jumlah      int not null check (jumlah between 1 and 60),
  data        jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 3000000),
  terbit      boolean not null default false,
  diperbarui  timestamptz not null default now(),
  oleh        uuid references public.profiles (id) on delete set null,
  unique (buku_slug, bab_nomor)
);
create index bank_soal_bab_kelas_idx on public.bank_soal_bab (kelas, bab_nomor);
alter table public.bank_soal_bab enable row level security;
create policy bank_soal_read on public.bank_soal_bab for select to authenticated using (public.is_super_admin() or (terbit and public.boleh_perangkat()));
create policy bank_soal_insert on public.bank_soal_bab for insert to authenticated with check (public.is_super_admin());
create policy bank_soal_update on public.bank_soal_bab for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin());
create policy bank_soal_delete on public.bank_soal_bab for delete to authenticated using (public.is_super_admin());
grant select, insert, update, delete on public.bank_soal_bab to authenticated;

-- ===== 20261211000022_pameran_3d.sql =====
-- RUPA EDU — Ruang Pameran 3D, Fase 6a: data, pengajuan, kurasi, daftar hadir (11 Des 2026).
--
-- Alur: guru atau umum (akun non-siswa) menyusun pengajuan berisi minimal 20 karya, lalu mengajukannya.
-- Kurator (super admin atau guru yang ditunjuk lewat email) meninjau: setujui + jadwal + teks kuratorial,
-- kembalikan untuk revisi, tolak, atau turunkan. Pameran tampil untuk umum sejak waktu mulai; setelah
-- selesai ia menjadi arsip yang tetap bisa dikunjungi.
-- Karya siswa RUPA hanya bisa masuk lewat Jejak Karya dan hanya tampil bila lolos 3 syarat (artwork_is_public).
-- Daftar hadir: siswa tanpa nomor HP (UU 27/2022 Pasal 25); nomor HP guru/umum hanya terbaca kurator dan
-- dihapus 90 hari setelah diisi.

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('tugas', 'kuis', 'pengumuman', 'nilai', 'kurasi', 'persetujuan_wali', 'materi', 'moderasi', 'tantangan', 'guru_tamu', 'pameran'));

-- ---------------------------------------------------------------- kurator
create table public.kurator_pameran (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  ditambah_oleh uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
alter table public.kurator_pameran enable row level security;

create or replace function public.is_kurator_pameran() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (public.is_super_admin()
    or exists (select 1 from public.kurator_pameran k where k.user_id = auth.uid()));
$$;

create policy kurator_pameran_read on public.kurator_pameran for select to authenticated
  using (user_id = auth.uid() or public.is_super_admin());
grant select on public.kurator_pameran to authenticated;

-- Super admin menunjuk kurator lewat alamat email. Akun harus sudah ada dan berperan guru/admin sekolah.
create or replace function public.tambah_kurator_pameran(p_email text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  if not public.is_super_admin() then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  select u.id into v_user from auth.users u where lower(u.email) = lower(trim(p_email)) limit 1;
  if v_user is null or not exists (select 1 from public.memberships m where m.user_id = v_user and m.role in ('teacher', 'school_admin', 'super_admin')) then
    raise exception 'Akun dengan email itu belum terdaftar sebagai guru' using errcode = 'P0001';
  end if;
  insert into public.kurator_pameran (user_id, ditambah_oleh) values (v_user, auth.uid()) on conflict (user_id) do nothing;
  perform public.log_event('pameran.kurator_tambah', null, 'kurator_pameran', v_user::text, '{}'::jsonb);
  return v_user;
end $$;

create or replace function public.hapus_kurator_pameran(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_super_admin() then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  delete from public.kurator_pameran where user_id = p_user;
  perform public.log_event('pameran.kurator_hapus', null, 'kurator_pameran', p_user::text, '{}'::jsonb);
end $$;

-- Daftar kurator dengan nama dan email (super admin saja).
create or replace function public.daftar_kurator_pameran()
returns table (user_id uuid, nama text, email text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select k.user_id, p.display_name, u.email::text, k.created_at
  from public.kurator_pameran k join public.profiles p on p.id = k.user_id join auth.users u on u.id = k.user_id
  where public.is_super_admin() order by k.created_at;
$$;

-- ---------------------------------------------------------------- pameran
create table public.pameran_3d (
  id               uuid primary key default gen_random_uuid(),
  pengaju_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  judul            text not null check (char_length(judul) between 3 and 120),
  tema             text not null default '' check (char_length(tema) <= 1500),   -- gagasan pameran dari pengaju
  pengaju_nama     text not null check (char_length(pengaju_nama) between 3 and 100),
  pengaju_kategori text not null check (pengaju_kategori in ('guru', 'umum')),
  pengaju_instansi text not null default '' check (char_length(pengaju_instansi) <= 160),
  pengaju_hp       text not null check (pengaju_hp ~ '^\+?[0-9]{9,15}$'),
  pernyataan_izin  boolean not null default false,  -- pengaju berhak/diizinkan memamerkan semua karya
  status           text not null default 'draf' check (status in ('draf', 'diajukan', 'revisi', 'disetujui', 'ditolak', 'diturunkan')),
  catatan_kurator  text not null default '' check (char_length(catatan_kurator) <= 1000),
  teks_kuratorial  text not null default '' check (char_length(teks_kuratorial) <= 6000),
  mulai            timestamptz,
  selesai          timestamptz,
  diajukan_at      timestamptz,
  diputuskan_oleh  uuid references public.profiles (id) on delete set null,
  diputuskan_at    timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint pameran_3d_jadwal check (selesai is null or mulai is null or selesai > mulai),
  constraint pameran_3d_disetujui_lengkap check (status <> 'disetujui' or (mulai is not null and selesai is not null and char_length(teks_kuratorial) >= 50))
);
create index pameran_3d_pengaju_idx on public.pameran_3d (pengaju_id, created_at desc);
create index pameran_3d_tayang_idx on public.pameran_3d (mulai desc) where status = 'disetujui';
alter table public.pameran_3d enable row level security;

-- Tampil untuk umum: disetujui dan waktu mulai sudah lewat (berjalan atau arsip).
create or replace function public.pameran_3d_tampil(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pameran_3d p where p.id = p_id and p.status = 'disetujui' and p.mulai <= now());
$$;

create or replace function public.boleh_ubah_pameran_3d(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_kurator_pameran()
      or exists (select 1 from public.pameran_3d p where p.id = p_id and p.pengaju_id = auth.uid() and p.status in ('draf', 'revisi'));
$$;

create or replace function public.pameran_3d_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare via_rpc boolean := coalesce(current_setting('rupa.pameran_rpc', true), '') = '1';
begin
  if tg_op = 'INSERT' then
    if auth.uid() is null or public.is_student_anywhere(auth.uid()) then
      raise exception 'Akun siswa tidak bisa mengajukan pameran; karya siswa masuk lewat guru' using errcode = '42501';
    end if;
    new.pengaju_id := auth.uid(); new.status := 'draf'; new.catatan_kurator := ''; new.teks_kuratorial := '';
    new.mulai := null; new.selesai := null; new.diajukan_at := null; new.diputuskan_oleh := null; new.diputuskan_at := null;
    new.created_at := now(); new.updated_at := now();
    return new;
  end if;
  new.id := old.id; new.pengaju_id := old.pengaju_id; new.created_at := old.created_at; new.updated_at := now();
  if not via_rpc then
    new.status := old.status; new.diajukan_at := old.diajukan_at; new.diputuskan_oleh := old.diputuskan_oleh; new.diputuskan_at := old.diputuskan_at;
    if not public.is_kurator_pameran() then
      new.catatan_kurator := old.catatan_kurator; new.teks_kuratorial := old.teks_kuratorial; new.mulai := old.mulai; new.selesai := old.selesai;
    end if;
  end if;
  return new;
end $$;
create trigger pameran_3d_guard before insert or update on public.pameran_3d
  for each row execute function public.pameran_3d_guard();

create policy pameran_3d_read on public.pameran_3d for select to authenticated
  using (pengaju_id = auth.uid() or public.is_kurator_pameran());
create policy pameran_3d_insert on public.pameran_3d for insert to authenticated
  with check (pengaju_id = auth.uid());
create policy pameran_3d_update on public.pameran_3d for update to authenticated
  using (public.boleh_ubah_pameran_3d(id)) with check (public.boleh_ubah_pameran_3d(id) or public.is_kurator_pameran());
create policy pameran_3d_delete on public.pameran_3d for delete to authenticated
  using (public.is_kurator_pameran() or (pengaju_id = auth.uid() and status in ('draf', 'revisi', 'ditolak')));
grant select, insert, update, delete on public.pameran_3d to authenticated;

-- ---------------------------------------------------------------- karya dalam pameran
create table public.pameran_3d_karya (
  id          uuid primary key default gen_random_uuid(),
  pameran_id  uuid not null references public.pameran_3d (id) on delete cascade,
  urutan      int not null default 0 check (urutan between 0 and 999),
  sumber      text not null default 'unggah' check (sumber in ('unggah', 'jejak')),
  artwork_id  uuid references public.artworks (id) on delete cascade,
  judul       text not null check (char_length(judul) between 1 and 120),
  seniman     text not null check (char_length(seniman) between 1 and 80),   -- nama seniman / nama panggilan
  konsep      text not null default '' check (char_length(konsep) <= 1500),
  dimensi     text not null check (dimensi in ('2D', '3D')),
  jenis       text not null check (jenis in ('lukisan', 'gambar', 'grafis', 'fotografi', 'desain', 'poster', 'kolase', 'ilustrasi digital',
                                             'patung', 'kriya', 'keramik', 'instalasi', 'lainnya')),
  media       text not null default '' check (char_length(media) <= 120),
  tahun       int check (tahun between 1900 and 2100),
  lebar_cm    numeric(7, 1) not null check (lebar_cm > 0 and lebar_cm <= 2000),
  tinggi_cm   numeric(7, 1) not null check (tinggi_cm > 0 and tinggi_cm <= 2000),
  dalam_cm    numeric(7, 1) check (dalam_cm > 0 and dalam_cm <= 2000),
  foto        text[] not null default '{}' check (cardinality(foto) <= 6),
  model_glb   text,
  created_at  timestamptz not null default now(),
  constraint pameran_3d_karya_sumber check ((sumber = 'jejak') = (artwork_id is not null)),
  constraint pameran_3d_karya_3d check (dimensi = '2D' or dalam_cm is not null),
  constraint pameran_3d_karya_glb check (model_glb is null or dimensi = '3D'),
  constraint pameran_3d_karya_foto check (sumber = 'jejak' or cardinality(foto) >= 1)
);
create index pameran_3d_karya_idx on public.pameran_3d_karya (pameran_id, urutan);
create unique index pameran_3d_karya_artwork_unik on public.pameran_3d_karya (pameran_id, artwork_id) where artwork_id is not null;
alter table public.pameran_3d_karya enable row level security;

create or replace function public.pameran_3d_karya_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a public.artworks; pfx text;
begin
  if tg_op = 'DELETE' then
    -- Ikut terhapus bersama pamerannya (cascade): induk sudah tidak ada.
    if not exists (select 1 from public.pameran_3d p where p.id = old.pameran_id) then return old; end if;
    if not public.boleh_ubah_pameran_3d(old.pameran_id) then raise exception 'Pameran tidak bisa diubah sekarang' using errcode = '42501'; end if;
    return old;
  end if;
  if tg_op = 'UPDATE' then new.id := old.id; new.pameran_id := old.pameran_id; new.created_at := old.created_at; end if;
  if not public.boleh_ubah_pameran_3d(new.pameran_id) then raise exception 'Pameran tidak bisa diubah sekarang' using errcode = '42501'; end if;
  if tg_op = 'INSERT' and (select count(*) from public.pameran_3d_karya k where k.pameran_id = new.pameran_id) >= 80 then
    raise exception 'Satu pameran paling banyak 80 karya' using errcode = 'P0001';
  end if;
  pfx := new.pameran_id::text || '/';
  if exists (select 1 from unnest(new.foto) f where f !~ ('^' || pfx || '[A-Za-z0-9_.-]{1,80}\.(jpg|jpeg|png|webp)$'))
     or (new.model_glb is not null and new.model_glb !~ ('^' || pfx || '[A-Za-z0-9_.-]{1,80}\.glb$')) then
    raise exception 'Alamat berkas tidak valid' using errcode = '22023';
  end if;
  if new.sumber = 'jejak' then
    select * into a from public.artworks where id = new.artwork_id;
    if not found or not public.artwork_is_public(a.id)
       or not (a.owner_id = auth.uid() or public.curates_artwork(a.owner_id, a.school_id)) then
      raise exception 'Karya Jejak harus sudah tayang publik (3 syarat) dan Anda guru/admin siswa itu' using errcode = '42501';
    end if;
    -- Judul dan nama samaran selalu dari Jejak Karya; nama asli siswa tidak pernah disalin.
    new.judul := a.title; new.seniman := a.public_credit; new.foto := '{}';
  end if;
  return new;
end $$;
create trigger pameran_3d_karya_guard before insert or update or delete on public.pameran_3d_karya
  for each row execute function public.pameran_3d_karya_guard();

create policy pameran_3d_karya_read on public.pameran_3d_karya for select to authenticated
  using (public.is_kurator_pameran() or exists (select 1 from public.pameran_3d p where p.id = pameran_id and p.pengaju_id = auth.uid()));
create policy pameran_3d_karya_write on public.pameran_3d_karya for all to authenticated
  using (public.boleh_ubah_pameran_3d(pameran_id)) with check (public.boleh_ubah_pameran_3d(pameran_id));
grant select, insert, update, delete on public.pameran_3d_karya to authenticated;

-- ---------------------------------------------------------------- alur: ajukan & putuskan
create or replace function public.ajukan_pameran_3d(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.pameran_3d; n int; k record;
begin
  select * into p from public.pameran_3d where id = p_id for update;
  if not found or p.pengaju_id <> auth.uid() then raise exception 'Pameran tidak ditemukan' using errcode = '42501'; end if;
  if p.status not in ('draf', 'revisi') then raise exception 'Pameran ini sudah diajukan' using errcode = 'P0001'; end if;
  if not p.pernyataan_izin then raise exception 'Centang pernyataan izin terlebih dahulu' using errcode = 'P0001'; end if;
  select count(*) into n from public.pameran_3d_karya where pameran_id = p_id;
  if n < 20 then raise exception 'Minimal 20 karya; baru ada %', n using errcode = 'P0001'; end if;
  perform set_config('rupa.pameran_rpc', '1', true);
  update public.pameran_3d set status = 'diajukan', diajukan_at = now() where id = p_id;
  perform set_config('rupa.pameran_rpc', '', true);
  for k in select distinct m.user_id from public.memberships m where m.role = 'super_admin'
           union select kp.user_id from public.kurator_pameran kp loop
    insert into public.notifications (user_id, kind, ref_id, title, body, link)
      values (k.user_id, 'pameran', p_id, left('Pengajuan pameran: ' || p.judul, 200), left(p.pengaju_nama || ' · ' || n || ' karya', 500), '/admin/pameran')
      on conflict do nothing;
  end loop;
  perform public.log_event('pameran.ajukan', null, 'pameran_3d', p_id::text, jsonb_build_object('karya', n));
end $$;

-- p_keputusan: setujui | revisi | tolak | turunkan
create or replace function public.putuskan_pameran_3d(p_id uuid, p_keputusan text, p_catatan text default '',
  p_mulai timestamptz default null, p_selesai timestamptz default null) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.pameran_3d; v_status text;
begin
  if not public.is_kurator_pameran() then raise exception 'Tidak berwenang' using errcode = '42501'; end if;
  select * into p from public.pameran_3d where id = p_id for update;
  if not found then raise exception 'Pameran tidak ditemukan' using errcode = 'P0001'; end if;
  v_status := case p_keputusan when 'setujui' then 'disetujui' when 'revisi' then 'revisi' when 'tolak' then 'ditolak'
                               when 'turunkan' then 'diturunkan' end;
  if v_status is null then raise exception 'Keputusan tidak dikenal' using errcode = '22023'; end if;
  if v_status in ('disetujui', 'revisi', 'ditolak') and p.status not in ('diajukan', 'disetujui', 'diturunkan') then
    raise exception 'Pameran belum diajukan' using errcode = 'P0001';
  end if;
  if v_status = 'diturunkan' and p.status <> 'disetujui' then raise exception 'Hanya pameran yang disetujui yang bisa diturunkan' using errcode = 'P0001'; end if;
  if v_status = 'disetujui' and (select count(*) from public.pameran_3d_karya where pameran_id = p_id) < 20 then
    raise exception 'Minimal 20 karya' using errcode = 'P0001';
  end if;
  perform set_config('rupa.pameran_rpc', '1', true);
  update public.pameran_3d
     set status = v_status, catatan_kurator = left(coalesce(p_catatan, ''), 1000),
         mulai = case when v_status = 'disetujui' then coalesce(p_mulai, mulai) else mulai end,
         selesai = case when v_status = 'disetujui' then coalesce(p_selesai, selesai) else selesai end,
         diputuskan_oleh = auth.uid(), diputuskan_at = now()
   where id = p_id;
  perform set_config('rupa.pameran_rpc', '', true);
  insert into public.notifications (user_id, kind, ref_id, title, body, link)
    values (p.pengaju_id, 'pameran', p_id,
            left(case v_status when 'disetujui' then 'Pameran disetujui: ' when 'revisi' then 'Pameran perlu revisi: '
                               when 'ditolak' then 'Pameran tidak disetujui: ' else 'Pameran diturunkan: ' end || p.judul, 200),
            left(coalesce(p_catatan, ''), 500), '/pameran/ajukan/' || p_id::text)
    on conflict do nothing;
  perform public.log_event('pameran.' || p_keputusan, null, 'pameran_3d', p_id::text, '{}'::jsonb);
end $$;

-- ---------------------------------------------------------------- tampilan umum (kolom aman saja)
create or replace function public.pameran_3d_daftar()
returns table (id uuid, judul text, tema text, pengaju_nama text, mulai timestamptz, selesai timestamptz, keadaan text, karya bigint, sampul text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.judul, p.tema, p.pengaju_nama, p.mulai, p.selesai,
         case when now() < p.selesai then 'berjalan' else 'arsip' end,
         count(k.id) filter (where k.sumber = 'unggah' or public.artwork_is_public(k.artwork_id)),
         (array_agg(k.foto[1] order by k.urutan, k.created_at) filter (where k.sumber = 'unggah'))[1]
  from public.pameran_3d p left join public.pameran_3d_karya k on k.pameran_id = p.id
  where p.status = 'disetujui' and p.mulai <= now()
  group by p.id
  order by (now() < p.selesai) desc, p.mulai desc;
$$;

-- Satu pameran untuk ruang 3D. Karya Jejak memakai foto dari Jejak Karya (wadah 'karya') dan hanya bila masih publik.
create or replace function public.pameran_3d_buka(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'judul', p.judul, 'tema', p.tema, 'pengaju_nama', p.pengaju_nama, 'teks_kuratorial', p.teks_kuratorial,
    'mulai', p.mulai, 'selesai', p.selesai, 'keadaan', case when now() < p.selesai then 'berjalan' else 'arsip' end,
    'karya', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', k.id, 'urutan', k.urutan, 'sumber', k.sumber,
               'judul', coalesce(a.title, k.judul), 'seniman', coalesce(a.public_credit, k.seniman),
               'konsep', case when a.id is not null then a.description else k.konsep end,
               'dimensi', k.dimensi, 'jenis', k.jenis, 'media', case when a.id is not null and k.media = '' then a.technique else k.media end,
               'tahun', k.tahun, 'lebar_cm', k.lebar_cm, 'tinggi_cm', k.tinggi_cm, 'dalam_cm', k.dalam_cm,
               'foto', case when a.id is not null then to_jsonb(a.images) else to_jsonb(k.foto) end,
               'wadah', case when a.id is not null then 'karya' else 'pameran3d' end,
               'model_glb', k.model_glb)
             order by k.urutan, k.created_at)
      from public.pameran_3d_karya k left join public.artworks a on a.id = k.artwork_id
      where k.pameran_id = p.id and (k.sumber = 'unggah' or public.artwork_is_public(k.artwork_id))), '[]'::jsonb))
  from public.pameran_3d p
  where p.id = p_id and (public.pameran_3d_tampil(p.id) or public.is_kurator_pameran() or p.pengaju_id = auth.uid());
$$;

-- ---------------------------------------------------------------- daftar hadir
create table public.pameran_3d_hadir (
  id          uuid primary key default gen_random_uuid(),
  pameran_id  uuid not null references public.pameran_3d (id) on delete cascade,
  kategori    text not null check (kategori in ('siswa', 'guru', 'umum')),
  nama        text not null check (char_length(nama) between 1 and 30),   -- nama panggilan; tampil di atas avatar
  sekolah     text not null default '' check (char_length(sekolah) <= 160),
  kelas       text not null default '' check (char_length(kelas) <= 30),
  domisili    text not null default '' check (char_length(domisili) <= 80),
  hp          text check (hp ~ '^\+?[0-9]{9,15}$'),
  created_at  timestamptz not null default now(),
  constraint pameran_3d_hadir_isian check (
    (kategori = 'siswa' and hp is null and char_length(sekolah) >= 2 and char_length(kelas) >= 1)
    or (kategori = 'guru' and char_length(sekolah) >= 2)
    or (kategori = 'umum' and char_length(domisili) >= 2))
);
create index pameran_3d_hadir_idx on public.pameran_3d_hadir (pameran_id, created_at desc);
create index pameran_3d_hadir_hp_idx on public.pameran_3d_hadir (created_at) where hp is not null;
alter table public.pameran_3d_hadir enable row level security;
create policy pameran_3d_hadir_read on public.pameran_3d_hadir for select to authenticated using (public.is_kurator_pameran());
grant select on public.pameran_3d_hadir to authenticated;

-- Siapa pun (tanpa login) mengisi daftar hadir sebelum masuk ruang. Mengembalikan id kunjungan.
create or replace function public.isi_hadir_pameran_3d(p_pameran uuid, p_kategori text, p_nama text, p_sekolah text default '',
  p_kelas text default '', p_domisili text default '', p_hp text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_hp text := nullif(regexp_replace(coalesce(p_hp, ''), '[\s.-]', '', 'g'), '');
begin
  if not public.pameran_3d_tampil(p_pameran) then raise exception 'Pameran tidak ditemukan' using errcode = 'P0001'; end if;
  if p_kategori = 'siswa' then v_hp := null;
  elsif v_hp is null or v_hp !~ '^\+?[0-9]{9,15}$' then raise exception 'Nomor HP tidak valid' using errcode = '22023';
  end if;
  if (select count(*) from public.pameran_3d_hadir where pameran_id = p_pameran and created_at > now() - interval '1 day') >= 5000 then
    raise exception 'Kunjungan hari ini sudah penuh. Coba lagi besok.' using errcode = 'P0001';
  end if;
  -- Retensi: nomor HP dihapus 90 hari setelah diisi.
  update public.pameran_3d_hadir set hp = null where hp is not null and created_at < now() - interval '90 days';
  insert into public.pameran_3d_hadir (pameran_id, kategori, nama, sekolah, kelas, domisili, hp)
    values (p_pameran, p_kategori, trim(p_nama), trim(coalesce(p_sekolah, '')), trim(coalesce(p_kelas, '')),
            case when p_kategori = 'umum' then trim(coalesce(p_domisili, '')) else '' end, v_hp)
    returning id into v_id;
  return v_id;
end $$;

-- Jumlah pengunjung (pengaju dan kurator). Tanpa identitas.
create or replace function public.rekap_hadir_pameran_3d(p_pameran uuid)
returns table (kategori text, jumlah bigint)
language sql stable security definer set search_path = '' as $$
  select h.kategori, count(*) from public.pameran_3d_hadir h
  where h.pameran_id = p_pameran
    and (public.is_kurator_pameran() or exists (select 1 from public.pameran_3d p where p.id = p_pameran and p.pengaju_id = auth.uid()))
  group by h.kategori;
$$;

-- ---------------------------------------------------------------- berkas (wadah privat 'pameran3d')
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pameran3d', 'pameran3d', false, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'model/gltf-binary'])
on conflict (id) do nothing;

create or replace function public.pameran3d_path_ok(p_name text, p_write boolean) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare parts text[] := string_to_array(p_name, '/'); pid uuid;
begin
  if cardinality(parts) <> 2 then return false; end if;
  begin pid := parts[1]::uuid; exception when others then return false; end;
  if parts[2] !~ '^[A-Za-z0-9_.-]{1,80}\.(jpg|jpeg|png|webp|glb)$' then return false; end if;
  if p_write then return public.boleh_ubah_pameran_3d(pid); end if;
  return public.pameran_3d_tampil(pid) or public.is_kurator_pameran()
      or exists (select 1 from public.pameran_3d p where p.id = pid and p.pengaju_id = auth.uid());
end $$;

-- Pengaju boleh membersihkan berkas pengajuan yang ditolak (sebelum menghapus pengajuannya).
create or replace function public.pameran3d_hapus_ok(p_name text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare pid uuid;
begin
  if public.pameran3d_path_ok(p_name, true) then return true; end if;
  begin pid := split_part(p_name, '/', 1)::uuid; exception when others then return false; end;
  return exists (select 1 from public.pameran_3d p where p.id = pid and p.pengaju_id = auth.uid() and p.status = 'ditolak');
end $$;

create policy pameran3d_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'pameran3d' and public.pameran3d_path_ok(name, false));
create policy pameran3d_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'pameran3d' and public.pameran3d_path_ok(name, true));
create policy pameran3d_delete on storage.objects for delete to authenticated
  using (bucket_id = 'pameran3d' and public.pameran3d_hapus_ok(name));

-- ---------------------------------------------------------------- hak eksekusi
revoke execute on function public.pameran_3d_guard(), public.pameran_3d_karya_guard() from public, anon, authenticated;
grant execute on function public.is_kurator_pameran(), public.pameran_3d_tampil(uuid), public.boleh_ubah_pameran_3d(uuid),
  public.pameran3d_path_ok(text, boolean), public.pameran3d_hapus_ok(text), public.pameran_3d_daftar(), public.pameran_3d_buka(uuid),
  public.isi_hadir_pameran_3d(uuid, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.tambah_kurator_pameran(text), public.hapus_kurator_pameran(uuid), public.daftar_kurator_pameran(),
  public.ajukan_pameran_3d(uuid), public.putuskan_pameran_3d(uuid, text, text, timestamptz, timestamptz),
  public.rekap_hadir_pameran_3d(uuid) to authenticated;

-- ===== seed.sql (12 artikel demo) =====
-- DIBUAT OTOMATIS oleh scripts/build-seed-sql.mjs dari src/content/demo-items.json. Jangan diedit manual.
-- Konten DEMO: ditulis tim RUPA EDU sebagai contoh, belum ditinjau guru/ahli. is_demo = true.
insert into public.public_items (slug, title, summary, body, kind, topics, min_grade, source_name, source_url, license, is_demo, published)
values
  ('unsur-seni-rupa', 'Unsur-unsur seni rupa', 'Karya seni rupa dibangun dari unsur dasar: titik, garis, bidang, bentuk, warna, tekstur, dan ruang. Memahami unsur ini membantu kita membaca dan membuat karya.', 'Titik adalah unsur paling sederhana. Garis terbentuk dari titik yang bergerak dan dapat lurus, lengkung, atau patah-patah. Bidang adalah area datar yang dibatasi garis, misalnya persegi atau lingkaran. Bentuk (volume) memiliki panjang, lebar, dan tinggi. Warna memberi suasana, tekstur menunjukkan kesan permukaan (halus, kasar), dan ruang memberi kesan jarak serta kedalaman.', 'konsep'::public.content_kind, array['unsur seni rupa', 'titik', 'garis', 'bidang', 'bentuk', 'tekstur', 'ruang']::text[], 1, 'RUPA EDU (konten demo)', null, 'Konten demo RUPA EDU, belum ditinjau ahli', true, true),
  ('lingkaran-warna', 'Lingkaran warna: primer, sekunder, tersier', 'Lingkaran warna menyusun warna secara melingkar agar hubungan antarwarna mudah dilihat. Dalam model pigmen tradisional, warna primer adalah merah, kuning, dan biru.', 'Warna sekunder dibuat dengan mencampur dua warna primer: merah dan kuning menjadi jingga, kuning dan biru menjadi hijau, biru dan merah menjadi ungu. Warna tersier dibuat dengan mencampur satu warna primer dengan warna sekunder di sebelahnya, misalnya kuning-hijau. Model ini dipakai dalam pembelajaran seni lukis; layar komputer memakai model cahaya merah, hijau, biru (RGB).', 'konsep'::public.content_kind, array['warna', 'teori warna', 'warna primer', 'warna sekunder', 'roda warna']::text[], 3, 'RUPA EDU (konten demo)', null, 'Konten demo RUPA EDU, belum ditinjau ahli', true, true),
  ('warna-komplementer', 'Warna komplementer', 'Warna komplementer adalah pasangan warna yang letaknya berseberangan pada lingkaran warna, seperti merah dan hijau atau biru dan jingga. Jika berdampingan, keduanya terlihat kontras dan saling menonjolkan.', 'Pasangan komplementer sering dipakai untuk menarik perhatian, misalnya pada poster. Jika dua warna komplementer dicampur sebagai cat, hasilnya cenderung menjadi warna yang lebih kusam atau kecokelatan. Karena kontrasnya kuat, gunakan salah satu sebagai warna utama dan yang lain sebagai aksen.', 'konsep'::public.content_kind, array['warna', 'teori warna', 'kontras', 'harmoni warna']::text[], 4, 'RUPA EDU (konten demo)', null, 'Konten demo RUPA EDU, belum ditinjau ahli', true, true),
  ('warna-analog', 'Warna analog', 'Warna analog adalah tiga sampai lima warna yang bersebelahan pada lingkaran warna, misalnya kuning, kuning-jingga, dan jingga. Kombinasinya terasa selaras dan tenang.', 'Skema analog cocok untuk suasana yang harmonis, seperti pemandangan senja. Agar tidak monoton, pilih satu warna dominan dan variasikan gelap-terangnya.', 'konsep'::public.content_kind, array['warna', 'teori warna', 'harmoni warna']::text[], 4, 'RUPA EDU (konten demo)', null, 'Konten demo RUPA EDU, belum ditinjau ahli', true, true),
  ('perspektif-satu-titik', 'Perspektif satu titik hilang', 'Perspektif satu titik hilang menggambarkan ruang seolah semua garis yang menjauh bertemu di satu titik pada garis cakrawala. Cocok untuk menggambar jalan lurus, lorong, atau rel kereta.', 'Langkah dasarnya: buat garis cakrawala setinggi mata, tentukan satu titik hilang di garis itu, lalu tarik garis-garis bantu dari sudut benda menuju titik hilang. Garis vertikal tetap tegak, dan garis horizontal yang menghadap kita tetap sejajar dengan cakrawala.', 'teknik'::public.content_kind, array['perspektif', 'menggambar', 'ruang', 'titik hilang']::text[], 7, 'RUPA EDU (konten demo)', null, 'Konten demo RUPA EDU, belum ditinjau ahli', true, true),
  ('perspektif-dua-titik', 'Perspektif dua titik hilang', 'Perspektif dua titik hilang dipakai ketika sebuah benda dilihat dari sudutnya, sehingga dua sisi benda menjauh ke dua titik hilang berbeda pada garis cakrawala.', 'Tentukan garis cakrawala dan dua titik hilang di kiri dan kanan. Gambar sudut terdekat benda sebagai garis vertikal, lalu tarik garis dari ujung atas dan bawahnya ke masing-masing titik hilang. Teknik ini umum dipakai untuk menggambar bangunan dan benda berbentuk kotak.', 'teknik'::public.content_kind, array['perspektif', 'menggambar', 'ruang', 'titik hilang', 'arsitektur']::text[], 8, 'RUPA EDU (konten demo)', null, 'Konten demo RUPA EDU, belum ditinjau ahli', true, true),
  ('gelap-terang', 'Gelap terang (arsiran)', 'Gelap terang memberi kesan volume pada gambar. Bagian yang terkena cahaya dibuat terang, bagian yang membelakangi cahaya dibuat gelap, dan ada bayangan jatuh di permukaan sekitar.', 'Teknik arsiran antara lain arsir sejajar, arsir silang, titik-titik (pointilis), dan gosok (blending). Mulailah dengan menentukan arah sumber cahaya, lalu bagi benda menjadi area terang, peralihan, gelap, dan bayangan jatuh.', 'teknik'::public.content_kind, array['menggambar', 'arsir', 'cahaya', 'bayangan', 'volume']::text[], 5, 'RUPA EDU (konten demo)', null, 'Konten demo RUPA EDU, belum ditinjau ahli', true, true),
  ('keseimbangan-komposisi', 'Keseimbangan dalam komposisi', 'Keseimbangan adalah kesan stabil dalam susunan karya. Keseimbangan simetris membagi karya menjadi dua sisi yang sama, sedangkan asimetris menyeimbangkan unsur yang berbeda ukuran atau warna.', 'Selain simetris dan asimetris, ada keseimbangan radial, yaitu unsur yang menyebar dari satu pusat seperti kelopak bunga. Keseimbangan termasuk prinsip seni rupa bersama kesatuan, irama, penekanan, dan proporsi.', 'konsep'::public.content_kind, array['komposisi', 'prinsip seni rupa', 'keseimbangan', 'simetri']::text[], 6, 'RUPA EDU (konten demo)', null, 'Konten demo RUPA EDU, belum ditinjau ahli', true, true),
  ('serif-dan-sans-serif', 'Huruf serif dan sans-serif', 'Huruf serif memiliki kait kecil di ujung garisnya, sedangkan sans-serif tidak. Pemilihan jenis huruf memengaruhi kesan dan keterbacaan sebuah desain.', 'Huruf serif sering memberi kesan klasik dan resmi, sedangkan sans-serif terasa modern dan bersih. Dalam satu desain, biasanya cukup memakai dua keluarga huruf: satu untuk judul dan satu untuk isi teks.', 'konsep'::public.content_kind, array['tipografi', 'desain grafis', 'huruf']::text[], 7, 'RUPA EDU (konten demo)', null, 'Konten demo RUPA EDU, belum ditinjau ahli', true, true),
  ('kontras-desain-grafis', 'Kontras dalam desain grafis', 'Kontras adalah perbedaan yang jelas antara unsur, misalnya ukuran, warna, atau ketebalan huruf. Kontras membantu mata pembaca menemukan bagian terpenting lebih dulu.', 'Pada poster, judul biasanya dibuat paling besar dan paling kontras. Kontras warna antara teks dan latar juga penting agar tulisan mudah dibaca, termasuk oleh orang dengan penglihatan rendah.', 'konsep'::public.content_kind, array['desain grafis', 'kontras', 'poster', 'hierarki visual']::text[], 7, 'RUPA EDU (konten demo)', null, 'Konten demo RUPA EDU, belum ditinjau ahli', true, true),
  ('batik-teknik-rintang-warna', 'Batik: teknik rintang warna dengan malam', 'Batik dibuat dengan menutup bagian kain memakai malam (lilin) agar tidak terkena pewarna. Batik Indonesia diakui UNESCO sebagai Warisan Budaya Takbenda pada 2 Oktober 2009.', 'Pada batik tulis, malam dioleskan dengan canting; pada batik cap, malam dicetak dengan cap tembaga. Setelah pewarnaan, malam dilorod (dihilangkan) dengan air panas. Proses menutup dan mewarnai dapat diulang untuk menghasilkan beberapa warna. Tanggal 2 Oktober diperingati sebagai Hari Batik Nasional.', 'teknik'::public.content_kind, array['batik', 'kriya', 'budaya Nusantara', 'tekstil', 'motif']::text[], 4, 'RUPA EDU (konten demo)', null, 'Konten demo RUPA EDU, belum ditinjau ahli', true, true),
  ('pola-dan-ragam-hias', 'Pola dan ragam hias', 'Pola adalah susunan motif yang diulang secara teratur. Ragam hias Nusantara memakai motif geometris, tumbuhan, dan hewan dengan makna dan asal yang berbeda di tiap daerah.', 'Cara menyusun pola antara lain berulang (repetisi), berselang-seling, dan simetris. Saat mempelajari motif daerah, catat asal daerah dan sumbernya agar makna budaya tidak salah dipahami.', 'konsep'::public.content_kind, array['pola', 'ragam hias', 'motif', 'budaya Nusantara']::text[], 3, 'RUPA EDU (konten demo)', null, 'Konten demo RUPA EDU, belum ditinjau ahli', true, true)
on conflict (slug) do update set
  title = excluded.title, summary = excluded.summary, body = excluded.body, kind = excluded.kind,
  topics = excluded.topics, min_grade = excluded.min_grade, is_demo = true, published = true;
