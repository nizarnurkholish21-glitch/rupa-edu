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
