import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Bahan, Kop } from './docx';
import { KalenderIn, mingguSemester, type Kalender } from './kalender';
import { readPerencanaan } from './perencanaan';
import type { CpRow } from './prompt';

export interface KelasDb { id: string; school_id: string; tahun_ajaran: string; fase: 'E' | 'F'; tingkat: 'X' | 'XI' | 'XII'; rombel: string[]; jp_per_minggu: number; menit_per_jp: number; guru_nama: string; guru_nip: string | null; perencanaan: unknown; owner_id: string; updated_at: string }
export const KELAS_COLS = 'id,school_id,tahun_ajaran,fase,tingkat,rombel,jp_per_minggu,menit_per_jp,guru_nama,guru_nip,perencanaan,owner_id,updated_at';

/** Sekolah tempat pengguna menjadi guru/admin dan fitur Administrasi Guru sudah dibuka. */
export async function sekolahBerfitur(db: SupabaseClient, schoolIds: string[]): Promise<{ id: string; name: string }[]> {
  if (!schoolIds.length) return [];
  const { data: f } = await db.from('school_features').select('school_id').eq('feature', 'administrasi_guru').in('school_id', schoolIds);
  const ids = (f ?? []).map((x) => x.school_id as string);
  if (!ids.length) return [];
  const { data: s } = await db.from('schools').select('id,name').in('id', ids).order('name');
  return (s ?? []) as { id: string; name: string }[];
}

export async function cpFase(db: SupabaseClient, fase: string): Promise<CpRow | null> {
  const { data } = await db.from('cp_reference').select('fase,kelas,capaian_umum,elemen,rasional,sumber,halaman,diperiksa').eq('mapel', 'seni_rupa').eq('fase', fase).maybeSingle();
  return (data as CpRow | null) ?? null;
}

export async function kalenderSekolah(db: SupabaseClient, school: string, tahun: string): Promise<{ data: Kalender | null; dikonfirmasi: boolean; file_path: string | null; id: string | null }> {
  const { data } = await db.from('academic_calendars').select('id,data,dikonfirmasi,file_path').eq('school_id', school).eq('tahun_ajaran', tahun).maybeSingle();
  const parsed = data?.data ? KalenderIn.safeParse(data.data) : null;
  return { data: parsed?.success ? parsed.data : null, dikonfirmasi: Boolean(data?.dikonfirmasi), file_path: (data?.file_path as string | null) ?? null, id: (data?.id as string | null) ?? null };
}

export async function kopSekolah(db: SupabaseClient, school: string, withLogo: boolean): Promise<Kop & { ada: boolean; format_path: string | null; logo_path: string | null; diperbarui: string | null }> {
  const [{ data: p }, { data: s }] = await Promise.all([
    db.from('school_profiles').select('*').eq('school_id', school).maybeSingle(),
    db.from('schools').select('name').eq('id', school).maybeSingle(),
  ]);
  let logo: Kop['logo'] = null;
  if (withLogo && p?.logo_path) {
    const { data: blob } = await db.storage.from('administrasi').download(p.logo_path as string);
    if (blob) logo = { data: new Uint8Array(await blob.arrayBuffer()), type: /\.png$/i.test(p.logo_path as string) ? 'png' : 'jpg' };
  }
  return { ada: Boolean(p), nama: (p?.nama_resmi as string) ?? (s?.name as string) ?? 'Sekolah', akreditasi: p?.akreditasi ?? null, warna: p?.warna_kop ?? null, yayasan: p?.yayasan ?? null, alamat: p?.alamat ?? null, kota: p?.kota ?? null, kontak: p?.kontak ?? null,
    npsn: p?.npsn ?? null, kepala_nama: p?.kepala_nama ?? null, kepala_nip: p?.kepala_nip ?? null, logo, format_path: p?.format_path ?? null, logo_path: p?.logo_path ?? null, diperbarui: (p?.updated_at as string | undefined) ?? null };
}

/** Semua bahan dokumen untuk satu Data Kelas. Kalender dipakai hanya bila sudah dikonfirmasi admin. */
export async function bahanKelas(db: SupabaseClient, id: string, withLogo = true): Promise<{ kelas: KelasDb; bahan: Bahan; kalender: Awaited<ReturnType<typeof kalenderSekolah>>; kopAda: boolean } | null> {
  const { data } = await db.from('teaching_assignments').select(KELAS_COLS).eq('id', id).maybeSingle();
  if (!data) return null;
  const kelas = data as KelasDb;
  const [kop, cp, kal] = await Promise.all([kopSekolah(db, kelas.school_id, withLogo), cpFase(db, kelas.fase), kalenderSekolah(db, kelas.school_id, kelas.tahun_ajaran)]);
  const bahan: Bahan = {
    kop, cp, rencana: readPerencanaan(kelas.perencanaan), kalender: kal.dikonfirmasi ? kal.data : null,
    kelas: { tahun_ajaran: kelas.tahun_ajaran, fase: kelas.fase, tingkat: kelas.tingkat, rombel: kelas.rombel, jp_per_minggu: kelas.jp_per_minggu, menit_per_jp: kelas.menit_per_jp, guru_nama: kelas.guru_nama, guru_nip: kelas.guru_nip },
    tanggal: new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10),
  };
  return { kelas, bahan, kalender: kal, kopAda: kop.ada };
}

export function semesterInfo(kal: Kalender | null, jp: number, tingkat?: 'X' | 'XI' | 'XII') {
  if (!kal) return [];
  return kal.semester.map((s) => { const n = mingguSemester(kal, s.ke, tingkat).filter((w) => w.efektif).length; return { ke: s.ke, mingguEfektif: n, jp: n * jp }; });
}

/** Status siap/belum tiap dokumen untuk dasbor. */
export function statusDokumen(b: Bahan): { cp: string | null; tp: string | null; kalender: string | null } {
  return {
    cp: b.cp ? null : 'CP resmi belum dimuat',
    tp: b.rencana?.tp.length ? null : 'TP belum disusun',
    kalender: b.kalender ? null : 'kalender akademik belum dikonfirmasi admin',
  };
}
