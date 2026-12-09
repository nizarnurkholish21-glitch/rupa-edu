'use server';
import { z } from 'zod';
import { createServerSupabase } from '@/lib/supabase/server';
import type { FormState } from '@/app/kelas/actions';

const Schema = z.object({
  nama: z.string().trim().min(3, 'Isi nama lengkap').max(100),
  kontak: z.string().trim().min(5, 'Isi surel atau nomor WhatsApp').max(120),
  sekolah: z.string().trim().min(3, 'Isi nama sekolah').max(160),
  jenjang: z.enum(['SD', 'SMP', 'SMA', 'SMK', 'Lainnya']),
  kota: z.string().trim().min(2, 'Isi kota/kabupaten').max(80),
  alasan: z.string().trim().max(600).default(''),
});

export async function ajukanGuruTamu(_p: FormState, fd: FormData): Promise<FormState> {
  if (fd.get('situs')) return { ok: 'Terima kasih.' }; // jebakan bot (kolom tersembunyi)
  const p = Schema.safeParse(Object.fromEntries(['nama', 'kontak', 'sekolah', 'jenjang', 'kota', 'alasan'].map((k) => [k, fd.get(k) ?? ''])));
  if (!p.success) return { error: p.error.issues[0]?.message ?? 'Periksa isian.' };
  if (fd.get('setuju') !== 'on') return { error: 'Centang persetujuan penggunaan data kontak.' };
  const db = await createServerSupabase();
  const { error } = await db.rpc('ajukan_guru_tamu', { p_nama: p.data.nama, p_kontak: p.data.kontak, p_sekolah: p.data.sekolah, p_jenjang: p.data.jenjang, p_kota: p.data.kota, p_alasan: p.data.alasan });
  if (error) return { error: /menumpuk/.test(error.message) ? error.message : 'Permintaan belum terkirim. Coba lagi sebentar lagi.' };
  return { ok: 'Permintaan terkirim. Bila disetujui, Anda menerima kode guru tamu lewat kontak yang Anda tulis.' };
}
