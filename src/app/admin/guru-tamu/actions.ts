'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createServerSupabase } from '@/lib/supabase/server';

export async function putuskan(fd: FormData) {
  const db = await createServerSupabase();
  const id = z.string().uuid().parse(fd.get('id'));
  await db.rpc('putuskan_guru_tamu', { p_id: id, p_setuju: fd.get('setuju') === '1', p_catatan: String(fd.get('catatan') ?? '').slice(0, 400) });
  revalidatePath('/admin/guru-tamu');
}

export async function aturAktif(fd: FormData) {
  const db = await createServerSupabase();
  const id = z.string().uuid().parse(fd.get('user_id'));
  await db.rpc('atur_guru_tamu', { p_user: id, p_aktif: fd.get('aktif') === '1' });
  revalidatePath('/admin/guru-tamu');
}
