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
