'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { slugify } from '@/lib/library/rows';

export interface SchoolState { error?: string }

export async function createSchool(_p: SchoolState, fd: FormData): Promise<SchoolState> {
  if (!(await getCurrentUser())) redirect('/masuk');
  const p = z.object({ name: z.string().trim().min(2, 'Isi nama sekolah').max(160) }).safeParse({ name: fd.get('name') });
  if (!p.success) return { error: p.error.issues[0]?.message };
  const slug = (str(fd, 'slug') || slugify(p.data.name)).slice(0, 60);
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) return { error: 'Slug hanya huruf kecil, angka, dan tanda hubung.' };
  const db = await createServerSupabase();
  const { error } = await db.rpc('create_school', { p_name: p.data.name, p_slug: slug, p_is_demo: fd.get('is_demo') === 'on' });
  if (error) return { error: /duplicate|unique/.test(error.message) ? 'Slug sudah dipakai sekolah lain.' : /super admin/.test(error.message) ? 'Hanya super admin yang boleh membuat sekolah.' : 'Gagal membuat sekolah.' };
  revalidatePath('/admin/sekolah');
  redirect('/admin/sekolah?ok=1');
}

export async function rotateTeacherCode(fd: FormData) {
  const db = await createServerSupabase();
  const id = z.string().uuid().parse(fd.get('school_id'));
  const { error } = await db.rpc('rotate_teacher_code', { p_school: id });
  if (error) throw new Error('Tidak berwenang');
  revalidatePath('/admin/sekolah');
  redirect('/admin/sekolah');
}

function str(fd: FormData, k: string) { return String(fd.get(k) ?? '').trim(); }
