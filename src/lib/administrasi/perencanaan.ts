import { z } from 'zod';
import type { Minggu } from './kalender';

/**
 * RUPA-PERENCANAAN: Tujuan Pembelajaran (TP) dan Alur Tujuan Pembelajaran (ATP) satu tingkat kelas untuk satu tahun ajaran.
 * Disusun Claude dari CP resmi + minggu efektif, ditempel balik guru. Urutan TP di daftar = urutan ATP.
 * Dari sini RUPA menyusun Prota, Promes, dan Silabus tanpa AI.
 */
const T = (max: number, min = 0) => z.union([z.string(), z.number()]).transform((v) => String(v).trim())
  .pipe(z.string().min(min)).transform((v) => (v.length > max ? `${v.slice(0, max - 1)}…` : v));
const list = (max: number, n: number) => z.union([z.array(z.union([z.string(), z.number()])), z.string()])
  .transform((v) => (Array.isArray(v) ? v : v.split(/[;,]\s*/)).map((x) => String(x).trim()).filter(Boolean).slice(0, n).map((x) => x.slice(0, max)));

export const TpIn = z.object({
  kode: T(20, 1),
  semester: z.coerce.number().int().min(1).max(2),
  elemen: list(80, 5).default([]),
  tujuan: T(600, 10),
  materi: T(400, 2),
  kegiatan: T(1200).default(''),
  asesmen: T(600).default(''),
  karya: T(300).default(''),
  jp: z.coerce.number().int().min(1).max(60),
  sumber: T(400).default(''),
});
export const PerencanaanIn = z.object({
  rupa_perencanaan: z.literal(1),
  tp: z.array(TpIn).min(1).max(40),
});
export type Tp = z.infer<typeof TpIn>;
export interface Perencanaan { rupa_perencanaan: 1; tp: Tp[]; diperbarui?: string }

export function parsePerencanaan(text: string, elemenCp: string[] = []): { ok: Perencanaan; notes: string[] } | { error: string } {
  const fence = [...text.matchAll(/```(?:json)?\s*\n([\s\S]*?)```/g)].map((m) => m[1]!).filter((b) => b.includes('rupa_perencanaan'));
  const raw = fence.length ? fence[fence.length - 1]! : text.slice(Math.max(0, text.indexOf('{')), text.lastIndexOf('}') + 1);
  if (!raw.trim()) return { error: 'Tidak menemukan blok JSON RUPA-PERENCANAAN. Salin blok yang diawali {"rupa_perencanaan": 1, ...}.' };
  let json: unknown;
  try { json = JSON.parse(raw); } catch (e) { return { error: `JSON tidak terbaca (${(e as Error).message}). Minta Claude menulis ulang blok sebagai JSON yang valid.` }; }
  const r = PerencanaanIn.safeParse(json);
  if (!r.success) {
    const i = r.error.issues[0]!;
    const where = i.path.map((p) => (typeof p === 'number' ? `#${p + 1}` : String(p))).join(' › ') || 'akar';
    const msg = i.code === 'too_small' ? 'terlalu pendek atau kosong' : i.code === 'too_big' ? 'terlalu besar/banyak' : i.code === 'invalid_type' ? 'jenis isian salah' : i.message;
    return { error: `Isi belum sesuai di ${where}: ${msg}.` };
  }
  const notes: string[] = [];
  const kode = r.data.tp.map((t) => t.kode);
  if (new Set(kode).size !== kode.length) return { error: 'Ada kode TP yang ganda. Minta Claude memberi kode unik (mis. 10.1, 10.2, …).' };
  if (elemenCp.length) {
    const norm = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
    const known = new Set(elemenCp.map(norm));
    const asing = [...new Set(r.data.tp.flatMap((t) => t.elemen).filter((e) => !known.has(norm(e))))];
    if (asing.length) notes.push(`elemen yang tidak ada di CP: ${asing.join(', ')} (periksa)`);
  }
  return { ok: { rupa_perencanaan: 1, tp: r.data.tp, diperbarui: new Date().toISOString() }, notes };
}

export function readPerencanaan(v: unknown): Perencanaan | null {
  if (!v || typeof v !== 'object') return null;
  const p = v as Perencanaan;
  return p.rupa_perencanaan === 1 && Array.isArray(p.tp) ? p : null;
}

export interface Alokasi { /** jp per TP per Senin minggu efektif */ grid: Map<number, Map<string, number>>; tersedia: number; terpakai: number; sisa: number; lebih: number; selesai: Map<number, string> }

/**
 * Bagikan JP setiap TP (urutan ATP) ke minggu efektif semesternya, jp_per_minggu tiap minggu.
 * TP boleh berbagi minggu (sisa JP minggu itu dipakai TP berikutnya). Bila JP melebihi minggu efektif, kelebihannya dilaporkan.
 */
export function alokasi(tp: Tp[], minggu: Minggu[], jpPerMinggu: number, semester: number): Alokasi {
  const ef = minggu.filter((w) => w.efektif);
  const grid = new Map<number, Map<string, number>>();
  const selesai = new Map<number, string>();
  let wi = 0, sisaMinggu = jpPerMinggu, lebih = 0, terpakai = 0;
  tp.forEach((t, i) => {
    if (t.semester !== semester) return;
    let need = t.jp;
    const row = new Map<string, number>();
    while (need > 0 && wi < ef.length) {
      const take = Math.min(need, sisaMinggu);
      const s = ef[wi]!.senin;
      row.set(s, (row.get(s) ?? 0) + take);
      need -= take; sisaMinggu -= take; terpakai += take;
      selesai.set(i, s);
      if (sisaMinggu === 0) { wi++; sisaMinggu = jpPerMinggu; }
    }
    lebih += need;
    grid.set(i, row);
  });
  const tersedia = ef.length * jpPerMinggu;
  return { grid, tersedia, terpakai, sisa: tersedia - terpakai, lebih, selesai };
}

export const PERENCANAAN_CONTOH = `{
  "rupa_perencanaan": 1,
  "tp": [
    {
      "kode": "10.1",
      "semester": 1,
      "elemen": ["Mengalami", "Menciptakan"],
      "tujuan": "Murid mampu ... (kompetensi + konten + variasi)",
      "materi": "Materi pokok singkat",
      "kegiatan": "Ringkas kegiatan pembelajaran utama (berpusat pada murid)",
      "asesmen": "Formatif: ...; Sumatif: ...",
      "karya": "Karya yang dihasilkan (bila ada)",
      "jp": 6,
      "sumber": "Buku Seni Rupa Kelas X (Kemendikbudristek), Bab 1, hlm. ..."
    }
  ]
}`;
