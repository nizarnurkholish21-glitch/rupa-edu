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
