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
