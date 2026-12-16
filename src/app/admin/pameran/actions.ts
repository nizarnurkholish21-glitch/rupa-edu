'use server';
// Aksi kurator pameran 3D. Kewenangan (super admin / kurator tunjukan) ditegakkan database.
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createServerSupabase } from '@/lib/supabase/server';
import { wibInputToIso } from '@/lib/lms/format';
import type { FormState } from '@/app/kelas/actions';

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const friendly = (msg: string) => {
  if (/row-level security|permission denied|Tidak berwenang/i.test(msg)) return 'Anda tidak berwenang melakukan ini.';
  if (/disetujui_lengkap/.test(msg)) return 'Sebelum menyetujui, isi teks kuratorial (minimal 50 huruf) serta waktu mulai dan selesai, lalu simpan.';
  if (/pameran_3d_jadwal/.test(msg)) return 'Waktu selesai harus sesudah waktu mulai.';
  return msg.replace(/^.*?ERROR:\s*/, '');
};
const segarkan = (id?: string) => { revalidatePath('/admin/pameran'); if (id) revalidatePath(`/admin/pameran/${id}`); };

export async function simpanKurasi(_p: FormState, fd: FormData): Promise<FormState> {
  const db = await createServerSupabase();
  const id = z.string().uuid().parse(fd.get('id'));
  let mulai: string | null, selesai: string | null;
  try { mulai = wibInputToIso(str(fd, 'mulai')); selesai = wibInputToIso(str(fd, 'selesai')); } catch { return { error: 'Format tanggal tidak valid.' }; }
  if (mulai && selesai && Date.parse(selesai) <= Date.parse(mulai)) return { error: 'Waktu selesai harus sesudah waktu mulai.' };
  const judul = str(fd, 'judul');
  if (judul.length < 3 || judul.length > 120) return { error: 'Judul 3–120 huruf.' };
  const { data, error } = await db.from('pameran_3d').update({
    judul, tema: str(fd, 'tema').slice(0, 1500), teks_kuratorial: str(fd, 'teks_kuratorial').slice(0, 6000), mulai, selesai,
  }).eq('id', id).select('id');
  if (error) return { error: friendly(error.message) };
  if (!data?.length) return { error: 'Anda tidak berwenang melakukan ini.' };
  segarkan(id);
  return { ok: 'Kurasi tersimpan.' };
}

export async function putuskanPameran(_p: FormState, fd: FormData): Promise<FormState> {
  const db = await createServerSupabase();
  const id = z.string().uuid().parse(fd.get('id'));
  const keputusan = z.enum(['setujui', 'revisi', 'tolak', 'turunkan']).parse(fd.get('keputusan'));
  const catatan = str(fd, 'catatan').slice(0, 1000);
  if ((keputusan === 'revisi' || keputusan === 'tolak' || keputusan === 'turunkan') && catatan.length < 5) {
    return { error: 'Tuliskan catatan untuk pengaju (apa yang perlu diperbaiki atau alasannya).' };
  }
  const { error } = await db.rpc('putuskan_pameran_3d', { p_id: id, p_keputusan: keputusan, p_catatan: catatan });
  if (error) return { error: friendly(error.message) };
  segarkan(id);
  return { ok: { setujui: 'Pameran disetujui dan akan tayang sesuai jadwal.', revisi: 'Dikembalikan ke pengaju untuk revisi.', tolak: 'Pengajuan ditolak.', turunkan: 'Pameran diturunkan dari tampilan umum.' }[keputusan] };
}

export async function tambahKurator(_p: FormState, fd: FormData): Promise<FormState> {
  const db = await createServerSupabase();
  const email = z.string().trim().email('Alamat email tidak valid.').safeParse(fd.get('email'));
  if (!email.success) return { error: email.error.issues[0]?.message };
  const { error } = await db.rpc('tambah_kurator_pameran', { p_email: email.data });
  if (error) return { error: friendly(error.message) };
  segarkan();
  return { ok: `${email.data} sekarang menjadi kurator pameran.` };
}

export async function hapusKurator(fd: FormData) {
  const db = await createServerSupabase();
  await db.rpc('hapus_kurator_pameran', { p_user: z.string().uuid().parse(fd.get('user_id')) });
  segarkan();
}
