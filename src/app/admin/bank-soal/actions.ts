'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { periksaBab } from '@/lib/banksoal/periksa';
import type { FormState } from '@/app/kelas/actions';

/** Impor satu bab (berkas JSON rupa_banksoal). Bab yang sama (buku + nomor bab) diganti; status terbit dipertahankan. */
export async function imporBab(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user?.memberships.some((m) => m.role === 'super_admin')) return { error: 'Hanya super admin.' };
  const f = fd.get('berkas');
  if (!(f instanceof File) || !f.size) return { error: 'Pilih berkas .json.' };
  if (f.size > 2_800_000) return { error: 'Berkas terlalu besar (maks. 2,8 MB).' };
  let json: unknown;
  try { json = JSON.parse(await f.text()); } catch { return { error: 'Berkas bukan JSON yang valid.' }; }
  const { data, laporan } = periksaBab(json);
  if (!data || laporan.galat.length) return { error: `Ditolak: ${laporan.galat.slice(0, 6).join(' · ')}` };
  const db = await createServerSupabase();
  const { error } = await db.from('bank_soal_bab').upsert({
    buku_slug: data.buku.slug, jenjang: data.jenjang, kelas: data.kelas, fase: data.fase, bab_nomor: data.bab.nomor, bab_judul: data.bab.judul,
    jumlah: data.soal.length, data, diperbarui: new Date().toISOString(), oleh: user.id,
  }, { onConflict: 'buku_slug,bab_nomor' });
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  revalidatePath('/admin/bank-soal'); revalidatePath('/guru/bank-soal');
  const r = laporan.ringkasan;
  return { ok: `Tersimpan: Kelas ${data.kelas} Bab ${data.bab.nomor}, ${data.soal.length} soal (mudah ${r.kesukaran?.mudah ?? 0}, sedang ${r.kesukaran?.sedang ?? 0}, sukar ${r.kesukaran?.sukar ?? 0}; literasi ${r.kompetensi?.literasi ?? 0}, numerasi ${r.kompetensi?.numerasi ?? 0}).${laporan.peringatan.length ? ` Catatan: ${laporan.peringatan.slice(0, 3).join(' · ')}` : ''} Status belum terbit sampai Anda menerbitkannya.` };
}

export async function aturTerbit(fd: FormData) {
  const db = await createServerSupabase();
  await db.from('bank_soal_bab').update({ terbit: fd.get('terbit') === '1' }).eq('id', z.string().uuid().parse(fd.get('id')));
  revalidatePath('/admin/bank-soal'); revalidatePath('/guru/bank-soal');
}

export async function hapusBab(fd: FormData) {
  if (fd.get('konfirmasi') !== 'HAPUS') return;
  const db = await createServerSupabase();
  await db.from('bank_soal_bab').delete().eq('id', z.string().uuid().parse(fd.get('id')));
  revalidatePath('/admin/bank-soal'); revalidatePath('/guru/bank-soal');
}
