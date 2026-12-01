import { z } from 'zod';
import { LABS } from '@/lib/artlab/labs';

/**
 * RUPA-PAKET: hasil penyempurnaan Claude yang ditempel kembali oleh guru.
 * RUPA tidak memanggil AI. Guru menyalin paket dari RUPA ke Claude, lalu menempel blok JSON jawaban Claude di sini.
 * Dari data ini RUPA membuat slide interaktif (khusus guru), kuis latihan di Kelas RUPA, dan berkas impor Canvas.
 */
const T = (max: number, min = 0) => z.string().trim().min(min).max(max);
const Url = z.string().trim().max(600).refine((u) => /^https:\/\/[^\s"'<>]+$/.test(u), 'harus diawali https://');
const OptUrl = z.union([Url, z.literal('')]).optional().transform((v) => v || undefined);

const Doa = z.object({ judul: T(120).default(''), arab: T(1500).default(''), latin: T(1500).default(''), arti: T(1500).default(''), sumber: T(300).default('') });

const LETTERS = 'ABCDEF';
const Soal = z.object({
  jenis: z.enum(['pilihan_ganda', 'benar_salah', 'isian']),
  soal: T(2000, 2),
  pilihan: z.array(T(500, 1)).max(6).default([]),
  // pilihan_ganda: huruf A–F (atau teks pilihan yang persis sama); benar_salah: "benar"/"salah"; isian: daftar jawaban diterima.
  kunci: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]),
  pembahasan: T(2000).default(''),
});
export type SoalIn = z.infer<typeof Soal>;
export interface SoalNorm { jenis: 'pilihan_ganda' | 'benar_salah' | 'isian'; soal: string; pilihan: string[]; kunci: number | 'benar' | 'salah' | string[]; pembahasan: string }

/** Ubah kunci ke bentuk baku. Mengembalikan pesan galat bila tidak bisa dipastikan (lebih baik ditolak daripada salah kunci). */
export function normalizeSoal(s: SoalIn): SoalNorm | string {
  if (s.jenis === 'pilihan_ganda') {
    if (s.pilihan.length < 2) return 'pilihan ganda butuh 2–6 pilihan';
    let idx = -1;
    if (typeof s.kunci === 'string') {
      const k = s.kunci.trim().toUpperCase().replace(/[.)]$/, '');
      if (k.length === 1 && LETTERS.includes(k)) idx = LETTERS.indexOf(k);
      else { const j = s.pilihan.findIndex((p) => p.trim().toLowerCase() === s.kunci.toString().trim().toLowerCase()); idx = j; }
    } // angka ditolak: 0 atau 1 sebagai pilihan pertama sama-sama lazim, jadi kuncinya bisa bergeser diam-diam.
    if (idx < 0 || idx >= s.pilihan.length) return 'kunci pilihan ganda harus huruf A–F yang ada di pilihan';
    return { jenis: s.jenis, soal: s.soal, pilihan: s.pilihan, kunci: idx, pembahasan: s.pembahasan };
  }
  if (s.jenis === 'benar_salah') {
    const v = typeof s.kunci === 'boolean' ? (s.kunci ? 'benar' : 'salah') : String(s.kunci).trim().toLowerCase();
    if (v !== 'benar' && v !== 'salah') return 'kunci benar/salah harus "benar" atau "salah"';
    return { jenis: s.jenis, soal: s.soal, pilihan: [], kunci: v, pembahasan: s.pembahasan };
  }
  const arr = (Array.isArray(s.kunci) ? s.kunci : String(s.kunci).split('|')).map((x) => String(x).trim()).filter(Boolean).slice(0, 10);
  if (!arr.length || arr.join('|').length > 500) return 'kunci isian harus berisi 1–10 jawaban yang diterima';
  return { jenis: s.jenis, soal: s.soal, pilihan: [], kunci: arr, pembahasan: s.pembahasan };
}

const PertemuanIn = z.object({
  ke: z.number().int().min(1).max(8),
  judul: T(160, 2),
  tujuan: z.array(T(400, 1)).max(6).default([]),
  doa_pembuka: Doa.default({ judul: '', arab: '', latin: '', arti: '', sumber: '' }),
  pretest: z.array(Soal).max(10).default([]),
  aktivitas: z.object({ langkah: z.array(z.object({ nama: T(200, 1), menit: z.number().int().min(0).max(120).default(0) })).max(12).default([]), alat: z.array(T(200, 1)).max(15).default([]) }).default({ langkah: [], alat: [] }),
  video: z.array(z.object({ judul: T(200, 1), kanal: T(120).default(''), durasi: T(20).default(''), url: OptUrl, kata_kunci: T(200).default('') })).max(4).default([]),
  slide_materi: z.array(z.object({ judul: T(160, 1), poin: z.array(T(400, 1)).max(8).default([]), pertanyaan: T(400).default(''), catatan_guru: T(1500).default(''), saran_gambar: T(300).default('') })).max(20).default([]),
  referensi_karya: z.array(z.object({ pembuat: T(160, 1), judul: T(200, 1), tahun: T(20).default(''), sumber: T(300, 1), url: OptUrl })).max(8).default([]),
  permainan: z.object({ nama: T(160).default(''), cara: z.array(T(400, 1)).max(10).default([]), menit: z.number().int().min(0).max(60).default(0), art_lab: T(60).default('') }).default({ nama: '', cara: [], menit: 0, art_lab: '' }),
  instruksi: z.array(T(500, 1)).max(12).default([]),
  posttest: z.array(Soal).max(10).default([]),
  doa_penutup: Doa.default({ judul: '', arab: '', latin: '', arti: '', sumber: '' }),
  canva_url: OptUrl,
});
const PaketIn = z.object({ rupa_paket: z.literal(1), pertemuan: z.array(PertemuanIn).min(1).max(8) });

export type Doa = z.infer<typeof Doa>;
export type PertemuanPaket = Omit<z.infer<typeof PertemuanIn>, 'pretest' | 'posttest'> & { pretest: SoalNorm[]; posttest: SoalNorm[] };
export interface Paket { rupa_paket: 1; pertemuan: PertemuanPaket[]; diperbarui?: string }

/** Ambil objek JSON RUPA-PAKET dari teks tempelan (boleh berisi penjelasan Claude dan pagar ```json). */
export function extractJson(text: string): string | null {
  const fences = [...text.matchAll(/```(?:json)?\s*\n([\s\S]*?)```/g)].map((m) => m[1]!).filter((b) => b.includes('rupa_paket'));
  if (fences.length) return fences[fences.length - 1]!.trim();
  const start = text.indexOf('{'), end = text.lastIndexOf('}');
  return start >= 0 && end > start ? text.slice(start, end + 1) : null;
}

const pathLabel = (path: PropertyKey[]) => path.map((p) => (typeof p === 'number' ? `#${p + 1}` : String(p))).join(' › ');

/** Baca dan periksa tempelan guru. Pesan galat dalam bahasa Indonesia dan menunjuk letaknya. */
export function parsePaket(text: string): { ok: Paket } | { error: string } {
  if (text.length > 600_000) return { error: 'Tempelan terlalu panjang (maks. ±600 ribu karakter). Tempel per pertemuan.' };
  const raw = extractJson(text);
  if (!raw) return { error: 'Tidak menemukan blok JSON RUPA-PAKET. Salin blok yang diawali {"rupa_paket": 1, ...} dari jawaban Claude.' };
  let json: unknown;
  try { json = JSON.parse(raw); } catch (e) { return { error: `JSON tidak terbaca (${(e as Error).message}). Minta Claude: "Tulis ulang blok RUPA-PAKET sebagai JSON yang valid."` }; }
  const r = PaketIn.safeParse(json);
  if (!r.success) {
    const i = r.error.issues[0]!;
    return { error: `Isi belum sesuai format di ${pathLabel(i.path) || 'akar'}: ${i.message}.` };
  }
  const out: PertemuanPaket[] = [];
  for (const [pi, p] of r.data.pertemuan.entries()) {
    const norm = (xs: SoalIn[], name: string) => xs.map((s, si) => {
      const n = normalizeSoal(s);
      if (typeof n === 'string') throw new Error(`pertemuan #${pi + 1} › ${name} › soal ${si + 1}: ${n}`);
      return n;
    });
    // Nama Art Lab yang tidak dikenal dikosongkan agar tidak ada tautan rusak.
    const lab = LABS.some((l) => l.slug === p.permainan.art_lab) ? p.permainan.art_lab : '';
    try { out.push({ ...p, permainan: { ...p.permainan, art_lab: lab }, pretest: norm(p.pretest, 'pretest'), posttest: norm(p.posttest, 'posttest') }); } catch (e) { return { error: `Isi belum sesuai format di ${(e as Error).message}.` }; }
  }
  const kes = out.map((p) => p.ke);
  if (new Set(kes).size !== kes.length) return { error: 'Nomor pertemuan ("ke") ganda dalam satu tempelan.' };
  return { ok: { rupa_paket: 1, pertemuan: out.sort((a, b) => a.ke - b.ke) } };
}

/** Gabungkan tempelan baru ke paket lama per nomor pertemuan (yang baru menggantikan). */
export function mergePaket(old: Paket | null, add: Paket, maxKe: number): { paket: Paket; replaced: number[]; added: number[] } | { error: string } {
  const bad = add.pertemuan.find((p) => p.ke > maxKe);
  if (bad) return { error: `Modul ini hanya punya ${maxKe} pertemuan, tetapi tempelan berisi pertemuan ke-${bad.ke}.` };
  const map = new Map((old?.pertemuan ?? []).map((p) => [p.ke, p]));
  const replaced: number[] = [], added: number[] = [];
  for (const p of add.pertemuan) { (map.has(p.ke) ? replaced : added).push(p.ke); map.set(p.ke, p); }
  return { paket: { rupa_paket: 1, pertemuan: [...map.values()].sort((a, b) => a.ke - b.ke), diperbarui: new Date().toISOString() }, replaced, added };
}

/** Baca paket yang sudah tersimpan (tanpa normalisasi ulang). */
export function readPaket(v: unknown): Paket | null {
  if (!v || typeof v !== 'object' || (v as { rupa_paket?: unknown }).rupa_paket !== 1) return null;
  const p = v as Paket;
  return Array.isArray(p.pertemuan) ? p : null;
}

/** Kelengkapan satu pertemuan untuk ditampilkan ke guru. */
export function completeness(p: PertemuanPaket) {
  const missing: string[] = [];
  if (!p.doa_pembuka.latin && !p.doa_pembuka.arab) missing.push('doa pembuka');
  if (p.pretest.length < 3) missing.push('pretest (min. 3 soal)');
  if (!p.aktivitas.langkah.length) missing.push('aktivitas hari ini');
  if (!p.video.length) missing.push('video pemantik');
  if (!p.slide_materi.length) missing.push('slide materi');
  if (!p.referensi_karya.length) missing.push('referensi karya');
  if (!p.permainan.nama) missing.push('permainan');
  if (!p.instruksi.length) missing.push('instruksi');
  if (p.posttest.length < 5) missing.push('posttest (5–10 soal)');
  if (!p.doa_penutup.latin && !p.doa_penutup.arab) missing.push('doa penutup');
  if (!p.canva_url) missing.push('tautan slide Canva');
  return missing;
}

/** Tautan Canva yang bisa disematkan: hanya tautan "lihat" (view) desain canva.com. */
export function canvaEmbed(url: string | undefined): string | null {
  if (!url) return null;
  const m = url.match(/^https:\/\/(?:www\.)?canva\.com\/design\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)\/view/);
  return m ? `https://www.canva.com/design/${m[1]}/${m[2]}/view?embed` : null;
}

export const KUNCI_LABEL = (s: SoalNorm) => (s.jenis === 'pilihan_ganda' ? `${LETTERS[s.kunci as number]}. ${s.pilihan[s.kunci as number]}` : s.jenis === 'benar_salah' ? (s.kunci === 'benar' ? 'Benar' : 'Salah') : (s.kunci as string[]).join(' / '));
export const LETTER = (i: number) => LETTERS[i] ?? '?';
