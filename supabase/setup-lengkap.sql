-- RUPA EDU — penyiapan database lengkap (dibuat otomatis oleh scripts/build-setup-sql.mjs; jangan diedit langsung).
-- Jalankan SEKALI di proyek Supabase yang masih kosong: SQL Editor → New query → tempel semua isi berkas ini → Run.
-- Isi: 20261127000001_foundation.sql, 20261127000002_library.sql, 20261127000003_public_books_chapter_search.sql, 20261130000004_lms.sql, 20261130000005_jejak_karya.sql, 20261130000006_absensi_notifikasi.sql, 20261130000007_modul_ajar.sql, 20261201000008_keamanan.sql, 20261201000009_moderasi_tantangan.sql, 20261201000010_nusantara.sql, 20261201000011_paket_claude.sql, 20261202000012_administrasi_guru.sql, 20261202000013_kop_cp.sql, 20261203000014_asesmen_nilai.sql, seed.sql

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
