'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { bahanKelas, cpFase, semesterInfo } from '@/lib/administrasi/data';
import { rapikanTp } from '@/lib/administrasi/rapikan';
import { isTingkatSma, TP_SEKOLAH } from '@/lib/administrasi/referensi-sekolah';
import { parsePerencanaan, readPerencanaan, type Tp } from '@/lib/administrasi/perencanaan';
import { parseSoalSet, readSoalSets, totalSkor } from '@/lib/administrasi/soal';
import { parseCanvasCsv, readImpor } from '@/lib/administrasi/nilai';
import { parseRombel } from '@/lib/administrasi/rombel';
import type { FormState } from '@/app/kelas/actions';

async function ctx() {
  const user = await getCurrentUser();
  if (!user) redirect('/masuk?lanjut=/guru/administrasi');
  return { db: await createServerSupabase(), user };
}
const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const friendly = (m: string) => {
  if (/belum dibuka untuk sekolah/i.test(m)) return 'Administrasi Guru belum dibuka untuk sekolah ini. Hubungi super admin RUPA EDU.';
  if (/Fase E untuk kelas X/.test(m)) return 'Fase E untuk kelas X; fase F untuk kelas XI dan XII.';
  if (/duplicate key/.test(m)) return 'Anda sudah punya Data Kelas Seni Rupa untuk tingkat dan tahun ajaran ini.';
  return /row-level security|permission denied|Bukan sekolah/i.test(m) ? 'Anda tidak berwenang melakukan ini.' : m;
};

const Kelas = z.object({
  school_id: z.string().uuid('Pilih sekolah.'),
  tahun_ajaran: z.string().regex(/^20\d{2}\/20\d{2}$/, 'Tahun ajaran contoh: 2026/2027.').refine((t) => Number(t.slice(5)) === Number(t.slice(0, 4)) + 1, 'Tahun ajaran harus berurutan.'),
  tingkat: z.enum(['X', 'XI', 'XII'], { message: 'Pilih kelas X, XI, atau XII.' }),
  rombel: z.array(z.string().regex(/^[A-Za-z0-9 ._-]{1,20}$/, 'Nama rombel hanya huruf, angka, spasi, titik, garis.')).min(1, 'Isi minimal satu rombel.').max(20),
  jp_per_minggu: z.coerce.number().int().min(1, 'JP per minggu 1–10.').max(10, 'JP per minggu 1–10.'),
  menit_per_jp: z.coerce.number().int().min(30, 'Menit per JP 30–60.').max(60, 'Menit per JP 30–60.'),
  guru_nama: z.string().trim().min(2, 'Isi nama guru.').max(120),
  guru_nip: z.string().trim().max(40).optional().transform((v) => v || null),
});

export async function saveKelas(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const id = str(fd, 'id');
  const r = Kelas.safeParse({
    school_id: str(fd, 'school_id'), tahun_ajaran: str(fd, 'tahun_ajaran'), tingkat: str(fd, 'tingkat'), rombel: parseRombel(str(fd, 'rombel')),
    jp_per_minggu: str(fd, 'jp_per_minggu'), menit_per_jp: str(fd, 'menit_per_jp') || 45, guru_nama: str(fd, 'guru_nama'), guru_nip: str(fd, 'guru_nip'),
  });
  if (!r.success) return { error: r.error.issues[0]!.message };
  const v = { ...r.data, fase: r.data.tingkat === 'X' ? 'E' : 'F' };
  if (id) {
    if (!z.string().uuid().safeParse(id).success) return { error: 'Data kelas tidak dikenal.' };
    const upd: Partial<typeof v> = { ...v };
    delete upd.school_id; delete upd.tahun_ajaran;
    const { data: saved, error } = await db.from('teaching_assignments').update(upd).eq('id', id).select('id');
    if (error) return { error: friendly(error.message) };
    if (!saved?.length) return { error: 'Tidak ada yang tersimpan (Data Kelas ini bukan milik akun Anda).' };
    revalidatePath(`/guru/administrasi/kelas/${id}`);
    return { ok: 'Data kelas tersimpan.' };
  }
  const { data, error } = await db.from('teaching_assignments').insert(v).select('id').single();
  if (error || !data) return { error: friendly(error?.message ?? 'Gagal menyimpan.') };
  redirect(`/guru/administrasi/kelas/${data.id}?ok=baru`);
}

export async function deleteKelas(fd: FormData) {
  const { db } = await ctx();
  const id = str(fd, 'id');
  if (z.string().uuid().safeParse(id).success) await db.from('teaching_assignments').delete().eq('id', id);
  redirect('/guru/administrasi');
}

export async function savePerencanaan(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const id = z.string().uuid().safeParse(str(fd, 'id'));
  if (!id.success) return { error: 'Data kelas tidak dikenal.' };
  const text = String(fd.get('teks') ?? '');
  if (!text.trim()) return { error: 'Tempel jawaban Claude terlebih dahulu.' };
  if (text.length > 400_000) return { error: 'Tempelan terlalu panjang.' };
  const { data: k } = await db.from('teaching_assignments').select('fase').eq('id', id.data).maybeSingle();
  if (!k) return { error: 'Data kelas tidak ditemukan.' };
  const cp = await cpFase(db, k.fase as string);
  const r = parsePerencanaan(text, cp?.elemen.map((e) => e.nama) ?? []);
  if ('error' in r) return { error: r.error };
  const { data: saved, error } = await db.from('teaching_assignments').update({ perencanaan: r.ok }).eq('id', id.data).select('id');
  if (error) return { error: friendly(error.message) };
  if (!saved?.length) return { error: 'Tidak ada yang tersimpan (Data Kelas ini bukan milik akun Anda).' };
  revalidatePath(`/guru/administrasi/kelas/${id.data}`);
  revalidatePath('/guru/administrasi');
  return { ok: `Tersimpan: ${r.ok.tp.length} TP (semester 1: ${r.ok.tp.filter((t) => t.semester === 1).length}, semester 2: ${r.ok.tp.filter((t) => t.semester === 2).length}).${r.notes.length ? ` Catatan: ${r.notes.join('; ')}.` : ''} Dokumen sudah bisa diunduh.` };
}

/** Muat TP dari dokumen perangkat sekolah (ATP + Prota) untuk kelas X–XII. Menggantikan TP sebelumnya; guru meninjau. */
async function simpanRapi(db: Awaited<ReturnType<typeof ctx>>['db'], id: string, tp: Tp[]): Promise<{ error?: string; jumlah?: number; catatan?: string[] }> {
  const x = await bahanKelas(db, id, false);
  if (!x) return { error: 'Data kelas tidak ditemukan.' };
  const sem = semesterInfo(x.bahan.kalender, x.kelas.jp_per_minggu, x.kelas.tingkat as 'X' | 'XI' | 'XII');
  const jpTersedia = Object.fromEntries(sem.map((s) => [s.ke, s.jp])) as Partial<Record<1 | 2, number>>;
  const rapi = rapikanTp(tp, { namaElemenCp: x.bahan.cp?.elemen.map((e) => e.nama) ?? [], jpTersedia });
  if (!sem.length) rapi.catatan.push('JP belum disesuaikan karena kalender akademik belum dikonfirmasi admin');
  const r = parsePerencanaan(JSON.stringify({ rupa_perencanaan: 1, tp: rapi.tp }));
  if ('error' in r) return { error: r.error };
  const { data: saved, error } = await db.from('teaching_assignments').update({ perencanaan: r.ok }).eq('id', id).select('id');
  if (error) return { error: friendly(error.message) };
  if (!saved?.length) return { error: 'Tidak ada yang tersimpan (Data Kelas ini bukan milik akun Anda).' };
  revalidatePath(`/guru/administrasi/kelas/${id}`);
  revalidatePath('/guru/administrasi');
  return { jumlah: r.ok.tp.length, catatan: rapi.catatan };
}

/** Muat TP dari dokumen perangkat sekolah (ATP + Prota) untuk kelas X–XII, lalu isi usulan elemen CP dan sesuaikan JP. */
export async function muatTpSekolah(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const id = z.string().uuid().safeParse(str(fd, 'id'));
  const tingkat = str(fd, 'tingkat');
  if (!id.success || !isTingkatSma(tingkat)) return { error: 'Data kelas atau tingkat tidak dikenal.' };
  const r = await simpanRapi(db, id.data, TP_SEKOLAH[tingkat]);
  if (r.error) return { error: r.error };
  return { ok: `Dimuat ${r.jumlah} TP dari ATP dan Prota sekolah kelas ${tingkat}.${r.catatan?.length ? ` ${r.catatan.join('; ')}.` : ''} Periksa elemen, kegiatan, dan asesmen.` };
}

/** Rapikan TP yang sudah tersimpan: isi elemen kosong (usulan) dan sesuaikan JP dengan minggu efektif. */
export async function rapikanTpKelas(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const id = z.string().uuid().safeParse(str(fd, 'id'));
  if (!id.success) return { error: 'Data kelas tidak dikenal.' };
  const { data: k } = await db.from('teaching_assignments').select('perencanaan').eq('id', id.data).maybeSingle();
  const rencana = readPerencanaan(k?.perencanaan);
  if (!rencana?.tp.length) return { error: 'Belum ada TP untuk dirapikan.' };
  const r = await simpanRapi(db, id.data, rencana.tp);
  if (r.error) return { error: r.error };
  return { ok: r.catatan?.length ? `Dirapikan: ${r.catatan.join('; ')}.` : 'TP sudah rapi: elemen terisi dan JP sudah sesuai.' };
}

// ---------------------------------------------------------------- bank soal (harian, sumatif, STS, SAS)
export async function saveSoal(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const id = z.string().uuid().safeParse(str(fd, 'id'));
  if (!id.success) return { error: 'Data kelas tidak dikenal.' };
  const text = String(fd.get('teks') ?? '');
  if (!text.trim()) return { error: 'Tempel jawaban Claude terlebih dahulu.' };
  if (text.length > 300_000) return { error: 'Tempelan terlalu panjang.' };
  const { data: k } = await db.from('teaching_assignments').select('perencanaan,asesmen').eq('id', id.data).maybeSingle();
  if (!k) return { error: 'Data kelas tidak ditemukan.' };
  const tp = readPerencanaan(k.perencanaan)?.tp.map((t) => t.kode) ?? [];
  const r = parseSoalSet(text, tp);
  if ('error' in r) return { error: r.error };
  const sets = readSoalSets(k.asesmen);
  if (sets.length >= 40) return { error: 'Sudah ada 40 set soal di Data Kelas ini. Hapus yang tidak dipakai lebih dahulu.' };
  const { data: saved, error } = await db.from('teaching_assignments').update({ asesmen: [r.ok, ...sets] }).eq('id', id.data).select('id');
  if (error) return { error: /check constraint/i.test(error.message) ? 'Set soal terlalu besar untuk disimpan. Pecah menjadi beberapa set.' : friendly(error.message) };
  if (!saved?.length) return { error: 'Tidak ada yang tersimpan (Data Kelas ini bukan milik akun Anda).' };
  revalidatePath(`/guru/administrasi/kelas/${id.data}`);
  return { ok: `Tersimpan: ${r.ok.judul} (${r.ok.soal.length} soal, skor maksimal ${totalSkor(r.ok)}).${r.notes.length ? ` Catatan: ${r.notes.join('; ')}.` : ''} Periksa kunci di berkas Kisi-kisi sebelum dipakai.` };
}

export async function deleteSoal(fd: FormData) {
  const { db } = await ctx();
  const id = z.string().uuid().parse(str(fd, 'id'));
  const set = str(fd, 'set');
  const { data: k } = await db.from('teaching_assignments').select('asesmen').eq('id', id).maybeSingle();
  if (k) await db.from('teaching_assignments').update({ asesmen: readSoalSets(k.asesmen).filter((s) => s.id !== set) }).eq('id', id);
  revalidatePath(`/guru/administrasi/kelas/${id}`);
}

// ---------------------------------------------------------------- nilai & presensi
export async function saveKelasLms(_p: FormState, fd: FormData): Promise<FormState> {
  const { db, user } = await ctx();
  const id = z.string().uuid().safeParse(str(fd, 'id'));
  if (!id.success) return { error: 'Data kelas tidak dikenal.' };
  const { data: k } = await db.from('teaching_assignments').select('rombel').eq('id', id.data).maybeSingle();
  if (!k) return { error: 'Data kelas tidak ditemukan.' };
  const { data: mine } = await db.from('class_teachers').select('class_id').eq('user_id', user.id);
  const allowed = new Set((mine ?? []).map((r) => r.class_id as string));
  const map: Record<string, string> = {};
  for (const [i, r] of (k.rombel as string[]).entries()) {
    const v = str(fd, `lms_${i}`);
    if (!v) continue;
    if (!allowed.has(v)) return { error: `Kelas untuk rombel ${r} bukan kelas yang Anda ampu.` };
    map[r] = v;
  }
  const { data: saved, error } = await db.from('teaching_assignments').update({ kelas_lms: map }).eq('id', id.data).select('id');
  if (error) return { error: friendly(error.message) };
  if (!saved?.length) return { error: 'Tidak ada yang tersimpan (Data Kelas ini bukan milik akun Anda).' };
  revalidatePath(`/guru/administrasi/kelas/${id.data}`);
  return { ok: `Tersimpan: ${Object.keys(map).length} rombel tertaut ke kelas RUPA.` };
}

export async function importCanvas(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const id = z.string().uuid().safeParse(str(fd, 'id'));
  if (!id.success) return { error: 'Data kelas tidak dikenal.' };
  const rombel = str(fd, 'rombel');
  const file = fd.get('berkas');
  if (!(file instanceof File) || !file.size) return { error: 'Pilih berkas CSV dari Canvas.' };
  if (file.size > 2_000_000) return { error: 'Berkas terlalu besar (maks. 2 MB).' };
  if (!/\.csv$/i.test(file.name)) return { error: 'Berkas harus .csv (Canvas → Grades → Export → Export Entire Gradebook).' };
  const { data: k } = await db.from('teaching_assignments').select('rombel,nilai_canvas').eq('id', id.data).maybeSingle();
  if (!k) return { error: 'Data kelas tidak ditemukan.' };
  if (!(k.rombel as string[]).includes(rombel)) return { error: 'Pilih rombel.' };
  const r = parseCanvasCsv(await file.text(), rombel, file.name);
  if ('error' in r) return { error: r.error };
  // Satu impor per rombel: yang baru menggantikan yang lama.
  const list = [r.ok, ...readImpor(k.nilai_canvas).filter((x) => x.rombel !== rombel)];
  const { data: saved, error } = await db.from('teaching_assignments').update({ nilai_canvas: list }).eq('id', id.data).select('id');
  if (error) return { error: /check constraint/i.test(error.message) ? 'Data nilai terlalu besar untuk disimpan.' : friendly(error.message) };
  if (!saved?.length) return { error: 'Tidak ada yang tersimpan (Data Kelas ini bukan milik akun Anda).' };
  revalidatePath(`/guru/administrasi/kelas/${id.data}`);
  return { ok: `Nilai Canvas ${rombel}: ${r.ok.siswa.length} siswa, ${r.ok.kolom.length} kolom. Hanya nama dan angka yang disimpan.` };
}

export async function deleteImpor(fd: FormData) {
  const { db } = await ctx();
  const id = z.string().uuid().parse(str(fd, 'id'));
  const { data: k } = await db.from('teaching_assignments').select('nilai_canvas').eq('id', id).maybeSingle();
  if (k) await db.from('teaching_assignments').update({ nilai_canvas: readImpor(k.nilai_canvas).filter((x) => x.id !== str(fd, 'impor')) }).eq('id', id);
  revalidatePath(`/guru/administrasi/kelas/${id}`);
}
