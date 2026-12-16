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
