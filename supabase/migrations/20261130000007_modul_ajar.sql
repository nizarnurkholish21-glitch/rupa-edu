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
