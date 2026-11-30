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
