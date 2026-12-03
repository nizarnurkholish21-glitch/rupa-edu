-- RUPA EDU — Arena Permainan: set soal buatan guru untuk kelasnya (4 Des 2026).
-- Guru kelas menulis/mengubah; siswa, wali, dan admin sekolah kelas itu hanya membaca set yang sudah terbit.
create table public.arena_sets (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references public.classes (id) on delete cascade,
  game        text not null check (game in ('kuis', 'memori', 'kelompok', 'urut', 'kata')),
  title       text not null check (char_length(title) between 3 and 120),
  data        jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 60000),
  published   boolean not null default false,
  created_by  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index arena_sets_class_idx on public.arena_sets (class_id, created_at desc);
alter table public.arena_sets enable row level security;

create policy arena_sets_read on public.arena_sets for select to authenticated
  using (public.manages_class(class_id) or (published and public.can_view_class(class_id)));
create policy arena_sets_insert on public.arena_sets for insert to authenticated
  with check (public.teaches_class(class_id) and created_by = auth.uid());
create policy arena_sets_update on public.arena_sets for update to authenticated
  using (public.teaches_class(class_id)) with check (public.teaches_class(class_id));
create policy arena_sets_delete on public.arena_sets for delete to authenticated
  using (public.teaches_class(class_id));

grant select, delete on public.arena_sets to authenticated;
grant insert (class_id, game, title, data, published) on public.arena_sets to authenticated;
grant update (title, data, published, updated_at) on public.arena_sets to authenticated;
