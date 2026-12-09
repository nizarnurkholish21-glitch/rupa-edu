'use server';
// Pendaftaran mandiri WAJIB dengan kode (kode guru dari sekolah, atau kode kelas dari guru).
// Akun tanpa kode yang sah tidak mendapat peran apa pun, sehingga hanya bisa melihat konten publik.
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { supabaseConfig } from '@/lib/config';
import { createServerSupabase } from '@/lib/supabase/server';
import { normalizeCode } from '@/lib/lms/format';

export interface SignupState { error?: string; info?: string }

const Schema = z.object({
  name: z.string().trim().min(2, 'Isi nama (minimal 2 huruf)').max(80),
  email: z.string().trim().email('Format email tidak valid').max(254),
  password: z.string().min(10, 'Kata sandi minimal 10 karakter').max(200),
  kode: z.string(),
});

export async function signup(_p: SignupState, fd: FormData): Promise<SignupState> {
  if (!supabaseConfig()) return { error: 'Pendaftaran belum tersedia: layanan akun belum dikonfigurasi.' };
  const p = Schema.safeParse({ name: fd.get('name'), email: fd.get('email'), password: fd.get('password'), kode: fd.get('kode') ?? '' });
  if (!p.success) return { error: p.error.issues[0]?.message };
  const code = normalizeCode(p.data.kode);
  if (!code) return { error: 'Kode terdiri dari 8 huruf/angka (mis. ABCD-2345) atau kode pribadi siswa 10 huruf/angka (mis. ABCDE-23456). Mintalah kepada guru atau admin sekolah.' };

  const db = await createServerSupabase();
  const { data, error } = await db.auth.signUp({ email: p.data.email, password: p.data.password, options: { data: { display_name: p.data.name } } });
  if (error) {
    if (/not allowed|disabled/i.test(error.message)) return { error: 'Pendaftaran mandiri belum dibuka oleh admin platform.' };
    if (/already|registered|exists/i.test(error.message)) return { error: 'Email ini sudah terdaftar. Silakan masuk, lalu buka halaman Gabung dengan kode.' };
    if (/password/i.test(error.message)) return { error: 'Kata sandi terlalu lemah. Pakai minimal 10 karakter campuran huruf dan angka.' };
    return { error: 'Pendaftaran gagal. Coba lagi beberapa saat lagi.' };
  }
  if (!data.session) {
    // Konfirmasi email masih aktif di Supabase: kode dipakai setelah pengguna masuk.
    return { info: 'Akun dibuat. Buka email Anda untuk konfirmasi, lalu masuk dan buka halaman "Gabung dengan kode" untuk memasukkan kode yang sama.' };
  }
  const { data: j, error: je } = await db.rpc('join_with_code', { p_code: code });
  if (je && /Kode tidak dikenali/.test(je.message)) {
    const t = await db.rpc('klaim_kode_guru_tamu', { p_kode: code });
    if (!t.error) redirect('/guru/bank-soal?ok=guru-tamu');
  }
  if (je) redirect(`/gabung?galat=${encodeURIComponent(/Kode tidak dikenali/.test(je.message) ? 'kode' : 'lain')}`);
  const r = j as { kind: 'guru' | 'siswa' | 'wali'; class_id: string | null };
  redirect(r.kind === 'siswa' && r.class_id ? `/kelas/${r.class_id}?ok=bergabung` : r.kind === 'wali' ? '/karya?ok=wali' : '/ruang?ok=guru');
}
