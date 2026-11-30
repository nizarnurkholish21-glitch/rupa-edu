-- RUPA EDU — Tahap A keamanan: verifikasi dua langkah (TOTP) untuk peran pengelola.
-- Begitu super admin atau admin sekolah mengaktifkan 2FA, kewenangan pengelolanya hanya berlaku pada sesi
-- yang sudah lolos kode (aal2). Sesi yang hanya memakai kata sandi tetap bisa masuk sebagai pengguna biasa.
-- Ditegakkan di database, bukan hanya di tampilan.
create or replace function public.mfa_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified');
$$;

create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m where m.user_id = auth.uid() and m.role = 'super_admin') and public.mfa_ok();
$$;

create or replace function public.has_school_role(p_school uuid, p_roles public.app_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m
                 where m.user_id = auth.uid() and m.school_id = p_school and m.role = any (p_roles)
                   and (m.role <> 'school_admin' or public.mfa_ok()));
$$;

-- Status keamanan akun sendiri (untuk pengingat di antarmuka).
create or replace function public.my_security() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'mfa', exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'),
    'aal', coalesce(auth.jwt() ->> 'aal', 'aal1'),
    'manager', exists (select 1 from public.memberships m where m.user_id = auth.uid() and m.role in ('super_admin', 'school_admin', 'moderator')));
$$;

revoke execute on function public.mfa_ok(), public.my_security() from public, anon;
grant execute on function public.mfa_ok(), public.my_security() to authenticated;
