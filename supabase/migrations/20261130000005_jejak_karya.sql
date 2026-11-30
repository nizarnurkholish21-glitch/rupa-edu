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
