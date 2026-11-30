import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { supabaseConfig } from '@/lib/config';
import { classRole, getClass } from './queries';

/** Memuat kelas + peran pengguna. 404 bila kelas tidak terlihat (RLS) atau id tidak valid. */
export async function loadClass(id: string) {
  if (!supabaseConfig()) notFound();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect(`/masuk?lanjut=/kelas/${id}`);
  const cls = await getClass(id);
  if (!cls) notFound();
  const role = await classRole(user, cls);
  return { user, cls, role, isTeacher: role === 'guru' };
}
