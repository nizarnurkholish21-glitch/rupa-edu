'use server';
// Aksi pengaju pameran 3D. Validasi isian di sini; siapa boleh apa ditegakkan database (RLS + pemicu + fungsi).
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import type { FormState } from '@/app/kelas/actions';

async function ctx() {
  const user = await getCurrentUser();
  if (!user) redirect('/masuk?lanjut=/pameran/ajukan');
  return { db: await createServerSupabase(), user };
}
const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const friendly = (msg: string) =>
  /row-level security|permission denied|Tidak berwenang/i.test(msg) ? 'Anda tidak berwenang melakukan ini, atau pameran sudah diajukan.' : msg.replace(/^.*?ERROR:\s*/, '');

const Data = z.object({
  judul: z.string().min(3, 'Judul pameran minimal 3 huruf.').max(120),
  tema: z.string().max(1500),
  pengaju_nama: z.string().min(3, 'Nama pengaju minimal 3 huruf.').max(100),
  pengaju_kategori: z.enum(['guru', 'umum'], { message: 'Pilih kategori pengaju.' }),
  pengaju_instansi: z.string().max(160),
  pengaju_hp: z.string().transform((v) => v.replace(/[\s.-]/g, '')).pipe(z.string().regex(/^\+?[0-9]{9,15}$/, 'Nomor HP 9–15 angka.')),
});
const baca = (fd: FormData) => Data.safeParse({
  judul: str(fd, 'judul'), tema: str(fd, 'tema'), pengaju_nama: str(fd, 'pengaju_nama'), pengaju_kategori: str(fd, 'pengaju_kategori'),
  pengaju_instansi: str(fd, 'pengaju_instansi'), pengaju_hp: str(fd, 'pengaju_hp'),
});

export async function buatPameran(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const p = baca(fd);
  if (!p.success) return { error: p.error.issues[0]?.message ?? 'Isian tidak valid.' };
  const { data, error } = await db.from('pameran_3d').insert(p.data).select('id').single();
  if (error) return { error: friendly(error.message) };
  redirect(`/pameran/ajukan/${data.id}`);
}

export async function simpanPameran(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const id = z.string().uuid().parse(fd.get('id'));
  const p = baca(fd);
  if (!p.success) return { error: p.error.issues[0]?.message ?? 'Isian tidak valid.' };
  const { data, error } = await db.from('pameran_3d').update({ ...p.data, pernyataan_izin: fd.get('pernyataan_izin') === 'on' }).eq('id', id).select('id');
  if (error) return { error: friendly(error.message) };
  if (!data?.length) return { error: 'Pameran ini sedang ditinjau kurator dan tidak bisa diubah.' };
  revalidatePath(`/pameran/ajukan/${id}`);
  return { ok: 'Data pameran tersimpan.' };
}

export async function ajukanPameran(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const id = z.string().uuid().parse(fd.get('id'));
  const { error } = await db.rpc('ajukan_pameran_3d', { p_id: id });
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/pameran/ajukan/${id}`);
  revalidatePath('/pameran/ajukan');
  return { ok: 'Pengajuan terkirim ke kurator. Anda akan mendapat notifikasi setelah ditinjau.' };
}

export async function hapusPameran(fd: FormData) {
  const { db } = await ctx();
  const id = z.string().uuid().parse(fd.get('id'));
  const { data: berkas } = await db.storage.from('pameran3d').list(id, { limit: 1000 });
  if (berkas?.length) await db.storage.from('pameran3d').remove(berkas.map((b) => `${id}/${b.name}`));
  await db.from('pameran_3d').delete().eq('id', id);
  revalidatePath('/pameran/ajukan');
  redirect('/pameran/ajukan');
}
