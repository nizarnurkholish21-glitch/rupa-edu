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
