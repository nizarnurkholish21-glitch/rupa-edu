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
