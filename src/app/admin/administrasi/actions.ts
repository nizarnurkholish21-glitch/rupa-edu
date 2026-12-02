'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { parseKalender, KalenderIn } from '@/lib/administrasi/kalender';
import type { FormState } from '@/app/kelas/actions';

async function ctx() {
  const user = await getCurrentUser();
  if (!user) redirect('/masuk?lanjut=/admin/administrasi');
  return { db: await createServerSupabase(), user };
}
const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const uuid = z.string().uuid();
const friendly = (m: string) => (/row-level security|permission denied/i.test(m) ? 'Anda tidak berwenang (khusus admin sekolah ini atau super admin; pastikan verifikasi dua langkah aktif).' : m);
// Bila RLS menyaring baris, Supabase tidak mengembalikan galat: periksa jumlah baris agar kegagalan tidak diam-diam.
const NOL = 'Tidak ada yang tersimpan: akun ini belum berwenang untuk sekolah tersebut (admin sekolah itu atau super admin dengan verifikasi dua langkah). Muat ulang halaman lalu coba lagi; bila tetap gagal, kirim tangkapan layar.';
const back = (school: string, extra = '') => `/admin/administrasi?s=${school}${extra}`;

/** Super admin: buka/tutup Administrasi Guru untuk satu sekolah. */
export async function setFitur(fd: FormData) {
  const { db } = await ctx();
  const school = str(fd, 'school_id');
  if (!uuid.safeParse(school).success) return;
  if (str(fd, 'on') === '1') await db.from('school_features').insert({ school_id: school, feature: 'administrasi_guru' });
  else await db.from('school_features').delete().eq('school_id', school).eq('feature', 'administrasi_guru');
  revalidatePath('/guru/administrasi');
  revalidatePath('/admin/administrasi');
}

const Profil = z.object({
  nama_resmi: z.string().trim().min(2, 'Isi nama resmi sekolah.').max(200),
  npsn: z.string().trim().regex(/^(\d{8})?$/, 'NPSN 8 angka (boleh kosong).').transform((v) => v || null),
  yayasan: z.string().trim().max(200).transform((v) => v || null),
  alamat: z.string().trim().max(300).transform((v) => v || null),
  kota: z.string().trim().max(80).transform((v) => v || null),
  kontak: z.string().trim().max(200).transform((v) => v || null),
  kepala_nama: z.string().trim().max(120).transform((v) => v || null),
  kepala_nip: z.string().trim().max(40).transform((v) => v || null),
  akreditasi: z.string().trim().max(60).transform((v) => v || null),
  warna_kop: z.string().trim().transform((v) => v.replace(/^#/, '')).refine((v) => !v || /^[0-9A-Fa-f]{6}$/.test(v), 'Warna kop tidak valid.').transform((v) => v || null),
});

export async function saveProfil(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const school = str(fd, 'school_id');
  if (!uuid.safeParse(school).success) return { error: 'Sekolah tidak dikenal.' };
  const r = Profil.safeParse(Object.fromEntries(['nama_resmi', 'npsn', 'yayasan', 'alamat', 'kota', 'kontak', 'kepala_nama', 'kepala_nip', 'akreditasi', 'warna_kop'].map((k) => [k, str(fd, k)])));
  if (!r.success) return { error: r.error.issues[0]!.message };
  const { data: ada } = await db.from('school_profiles').select('school_id').eq('school_id', school).maybeSingle();
  const { data: saved, error } = ada ? await db.from('school_profiles').update(r.data).eq('school_id', school).select('school_id') : await db.from('school_profiles').insert({ school_id: school, ...r.data }).select('school_id');
  if (error) return { error: friendly(error.message) };
  if (!saved?.length) return { error: NOL };
  revalidatePath('/admin/administrasi');
  return { ok: 'Kop sekolah tersimpan. Dokumen guru memakai data ini.' };
}

/** Dipanggil setelah berkas terunggah ke Storage (jalur sudah dibatasi policy). Berkas lama dihapus. */
export async function catatBerkas(input: { school: string; kind: 'logo' | 'format' | 'kalender'; path: string; tahun?: string }): Promise<FormState> {
  const { db } = await ctx();
  if (!uuid.safeParse(input.school).success || !input.path.startsWith(`${input.school}/${input.kind}/`)) return { error: 'Jalur berkas tidak valid.' };
  if (input.kind === 'kalender') {
    if (!/^20\d{2}\/20\d{2}$/.test(input.tahun ?? '')) return { error: 'Tahun ajaran tidak valid.' };
    const { data: old } = await db.from('academic_calendars').select('id,file_path').eq('school_id', input.school).eq('tahun_ajaran', input.tahun!).maybeSingle();
    const { data: saved, error } = old ? await db.from('academic_calendars').update({ file_path: input.path }).eq('id', old.id).select('id')
      : await db.from('academic_calendars').insert({ school_id: input.school, tahun_ajaran: input.tahun, file_path: input.path }).select('id');
    if (error) return { error: friendly(error.message) };
    if (!saved?.length) return { error: NOL };
    if (old?.file_path && old.file_path !== input.path) await db.storage.from('administrasi').remove([old.file_path as string]);
  } else {
    const col = input.kind === 'logo' ? 'logo_path' : 'format_path';
    const { data: p } = await db.from('school_profiles').select(`school_id,${col}`).eq('school_id', input.school).maybeSingle();
    if (!p) return { error: 'Simpan kop sekolah (nama resmi) terlebih dahulu, lalu unggah lagi.' };
    const { data: saved, error } = await db.from('school_profiles').update({ [col]: input.path }).eq('school_id', input.school).select('school_id');
    if (error) return { error: friendly(error.message) };
    if (!saved?.length) return { error: NOL };
    const old = (p as Record<string, unknown>)[col] as string | null;
    if (old && old !== input.path) await db.storage.from('administrasi').remove([old]);
  }
  revalidatePath('/admin/administrasi');
  return { ok: 'Berkas tersimpan.' };
}

export async function saveKalender(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const school = str(fd, 'school_id'), tahun = str(fd, 'tahun');
  if (!uuid.safeParse(school).success) return { error: 'Sekolah tidak dikenal.' };
  const r = parseKalender(String(fd.get('teks') ?? ''));
  if ('error' in r) return { error: r.error };
  if (r.ok.tahun_ajaran !== tahun) return { error: `Kalender yang ditempel untuk ${r.ok.tahun_ajaran}, bukan ${tahun}. Pilih tahun ajaran yang sesuai.` };
  const { data: old } = await db.from('academic_calendars').select('id').eq('school_id', school).eq('tahun_ajaran', tahun).maybeSingle();
  const row = { data: r.ok, dikonfirmasi: false };
  const { data: saved, error } = old ? await db.from('academic_calendars').update(row).eq('id', old.id).select('id') : await db.from('academic_calendars').insert({ school_id: school, tahun_ajaran: tahun, ...row }).select('id');
  if (error) return { error: friendly(error.message) };
  if (!saved?.length) return { error: NOL };
  revalidatePath('/admin/administrasi');
  return { ok: 'Kalender terbaca. Periksa daftar minggu di bawah (ketuk untuk mengoreksi), lalu tekan Konfirmasi kalender.' };
}

async function ubahKalender(db: Awaited<ReturnType<typeof createServerSupabase>>, school: string, tahun: string, fn: (d: z.infer<typeof KalenderIn>) => void, konfirmasi?: boolean) {
  const { data } = await db.from('academic_calendars').select('id,data').eq('school_id', school).eq('tahun_ajaran', tahun).maybeSingle();
  const k = data?.data ? KalenderIn.safeParse(data.data) : null;
  if (!data || !k?.success) return;
  fn(k.data);
  await db.from('academic_calendars').update({ data: k.data, dikonfirmasi: konfirmasi ?? false }).eq('id', data.id);
}

/** Admin mengubah status satu minggu (efektif ↔ tidak efektif). Konfirmasi dibatalkan sampai dikonfirmasi ulang. */
export async function koreksiMinggu(fd: FormData) {
  const { db } = await ctx();
  const school = str(fd, 'school_id'), tahun = str(fd, 'tahun'), senin = str(fd, 'senin'), ke = str(fd, 'efektif') === '1';
  if (!uuid.safeParse(school).success || !/^\d{4}-\d{2}-\d{2}$/.test(senin)) return;
  await ubahKalender(db, school, tahun, (d) => { d.koreksi[senin] = ke; });
  revalidatePath('/admin/administrasi');
  redirect(back(school, `&t=${encodeURIComponent(tahun)}#kalender`));
}

export async function konfirmasiKalender(fd: FormData) {
  const { db } = await ctx();
  const school = str(fd, 'school_id'), tahun = str(fd, 'tahun'), on = str(fd, 'on') === '1';
  if (!uuid.safeParse(school).success) return;
  await ubahKalender(db, school, tahun, () => undefined, on);
  revalidatePath('/admin/administrasi');
  redirect(back(school, `&t=${encodeURIComponent(tahun)}#kalender`));
}

const Cp = z.object({
  fase: z.enum(['E', 'F']),
  kelas: z.string().trim().min(1).max(60),
  capaian_umum: z.string().trim().min(10, 'Isi capaian umum fase.').max(6000),
  rasional: z.string().trim().max(12000).transform((v) => v || null),
  sumber: z.string().trim().min(10, 'Sumber wajib (mis. Keputusan Kepala BSKAP Nomor 046/H/KR/2025, Lampiran …).').max(400),
  halaman: z.string().trim().max(60).transform((v) => v || null),
  diperiksa: z.boolean(),
});

/** Super admin: simpan CP resmi satu fase (elemen sebagai pasangan nama/deskripsi). */
export async function saveCp(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const r = Cp.safeParse({ fase: str(fd, 'fase'), kelas: str(fd, 'kelas'), capaian_umum: str(fd, 'capaian_umum'), rasional: str(fd, 'rasional'), sumber: str(fd, 'sumber'), halaman: str(fd, 'halaman'), diperiksa: fd.get('diperiksa') === 'on' });
  if (!r.success) return { error: r.error.issues[0]!.message };
  const elemen = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ nama: str(fd, `elemen_nama_${i}`), deskripsi: str(fd, `elemen_isi_${i}`) })).filter((e) => e.nama && e.deskripsi);
  if (!elemen.length) return { error: 'Isi minimal satu elemen beserta capaiannya.' };
  if (elemen.some((e) => e.nama.length > 80 || e.deskripsi.length > 4000)) return { error: 'Nama elemen maks. 80 karakter; capaian per elemen maks. 4000 karakter.' };
  const { data: ada } = await db.from('cp_reference').select('id').eq('mapel', 'seni_rupa').eq('fase', r.data.fase).maybeSingle();
  const row = { ...r.data, elemen };
  const { data: saved, error } = ada ? await db.from('cp_reference').update(row).eq('id', ada.id).select('id') : await db.from('cp_reference').insert({ mapel: 'seni_rupa', ...row }).select('id');
  if (error) return { error: friendly(error.message) };
  if (!saved?.length) return { error: NOL };
  revalidatePath('/admin/administrasi/cp');
  return { ok: `CP Fase ${r.data.fase} tersimpan${r.data.diperiksa ? ' dan ditandai sudah diperiksa' : ' (belum ditandai diperiksa)'}.` };
}
