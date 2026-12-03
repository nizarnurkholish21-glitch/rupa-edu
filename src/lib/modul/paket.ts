import { z } from 'zod';
import { LABS } from '@/lib/artlab/labs';

/**
 * RUPA-PAKET: hasil penyempurnaan Claude yang ditempel kembali oleh guru.
 * RUPA tidak memanggil AI. Guru menyalin paket dari RUPA ke Claude, lalu menempel blok JSON jawaban Claude di sini.
 * Dari data ini RUPA membuat slide interaktif (khusus guru), kuis latihan di Kelas RUPA, dan berkas impor Canvas.
 */
// Teks keterangan: angka diterima sebagai teks (mis. tahun 1514) dan teks yang terlalu panjang dipotong dengan "…",
// bukan ditolak. Uji pemilik 1 Des 2026: tempelan gagal hanya karena "tahun" berisi keterangan panjang.
const T = (max: number, min = 0) => z.union([z.string(), z.number()]).transform((v) => String(v).trim())
  .pipe(z.string().min(min)).transform((v) => (v.length > max ? `${v.slice(0, max - 1)}…` : v));
// Daftar yang terlalu panjang dipotong ke batasnya (bukan ditolak).
const A = <S extends z.ZodTypeAny>(item: S, max: number) => z.array(item).transform((a) => a.slice(0, max));
const N = (max: number) => z.unknown().transform((v) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : 0; });
const Url = z.string().trim().max(600).refine((u) => /^https:\/\/[^\s"'<>]+$/.test(u), 'harus diawali https://');
const OptUrl = z.union([Url, z.literal('')]).optional().transform((v) => v || undefined);

const Doa = z.object({ judul: T(200).default(''), arab: T(3000).default(''), latin: T(3000).default(''), arti: T(3000).default(''), sumber: T(600).default('') });

const LETTERS = 'ABCDEF';
const Soal = z.object({
  jenis: z.enum(['pilihan_ganda', 'benar_salah', 'isian']),
  soal: T(2000, 2),
  pilihan: z.array(T(500, 1)).max(6).default([]), // tidak dipotong: memotong pilihan bisa membuang kunci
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
  ke: z.coerce.number().int().min(1).max(8),
  judul: T(160, 2),
  tujuan: A(T(600, 1), 8).default([]),
  doa_pembuka: Doa.default({ judul: '', arab: '', latin: '', arti: '', sumber: '' }),
  pretest: A(Soal, 10).default([]),
  aktivitas: z.object({ langkah: A(z.object({ nama: T(300, 1), menit: N(240).default(0) }), 15).default([]), alat: A(T(300, 1), 20).default([]) }).default({ langkah: [], alat: [] }),
  video: A(z.object({ judul: T(300, 1), kanal: T(200).default(''), durasi: T(60).default(''), url: OptUrl, kata_kunci: T(300).default('') }), 6).default([]),
  slide_materi: A(z.object({ judul: T(200, 1), poin: A(T(600, 1), 10).default([]), pertanyaan: T(600).default(''), catatan_guru: T(3000).default(''), saran_gambar: T(600).default('') }), 25).default([]),
  referensi_karya: A(z.object({ pembuat: T(300, 1), judul: T(300, 1), tahun: T(120).default(''), sumber: T(600, 1), url: OptUrl }), 10).default([]),
  permainan: z.object({ nama: T(200).default(''), cara: A(T(600, 1), 12).default([]), menit: N(90).default(0), art_lab: T(60).default('') }).default({ nama: '', cara: [], menit: 0, art_lab: '' }),
  instruksi: A(T(800, 1), 15).default([]),
  posttest: A(Soal, 10).default([]),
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

type J = Record<string, unknown>;
const isObj = (v: unknown): v is J => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const httpsOk = (u: unknown) => typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u.trim());
/** Buang null (Claude kadang menulis null untuk isian kosong). */
function dropNulls(v: unknown): unknown {
  if (Array.isArray(v)) return v.filter((x) => x !== null).map(dropNulls);
  if (isObj(v)) return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null).map(([k, x]) => [k, dropNulls(x)]));
  return v;
}
/**
 * Rapikan kekurangan kecil yang lazim dari Claude tanpa mengubah makna: butir kosong dibuang, video tanpa judul memakai
 * kata kuncinya, tautan bukan https dikosongkan, referensi tanpa pembuat/judul/sumber dilewati (tidak dikarang).
 * Soal dan kunci TIDAK dirapikan: kekeliruan di sana tetap ditolak agar kunci jawaban tidak salah.
 */
function tidy(root: unknown, notes: string[]): unknown {
  const r = dropNulls(root);
  if (!isObj(r) || !Array.isArray(r.pertemuan)) return r;
  r.pertemuan = r.pertemuan.map((p0, pi) => {
    if (!isObj(p0)) return p0;
    const p: J = { ...p0 };
    const at = `Pertemuan ${str(p.ke) || pi + 1}`;
    const strs = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : v);
    for (const k of ['tujuan', 'instruksi']) if (k in p) p[k] = strs(p[k]);
    if (isObj(p.aktivitas)) p.aktivitas = { ...p.aktivitas, alat: strs(p.aktivitas.alat ?? []), langkah: Array.isArray(p.aktivitas.langkah) ? p.aktivitas.langkah.filter((l) => isObj(l) && str(l.nama)) : p.aktivitas.langkah };
    if (isObj(p.permainan)) p.permainan = { ...p.permainan, cara: strs(p.permainan.cara ?? []) };
    if (Array.isArray(p.slide_materi)) p.slide_materi = p.slide_materi.filter((s) => isObj(s) && str(s.judul)).map((s) => ({ ...(s as J), poin: strs((s as J).poin ?? []) }));
    if (Array.isArray(p.video)) {
      p.video = p.video.filter(isObj).map((v, vi) => {
        const o: J = { ...v };
        if (o.url !== undefined && str(o.url) && !httpsOk(o.url)) { notes.push(`${at}: tautan video ${vi + 1} bukan https, dikosongkan`); o.url = ''; }
        if (!str(o.judul)) o.judul = str(o.kata_kunci) ? `Cari: ${str(o.kata_kunci)}` : str(o.url) ? 'Video pemantik' : '';
        return o;
      }).filter((v) => str(v.judul));
    }
    if (Array.isArray(p.referensi_karya)) {
      p.referensi_karya = p.referensi_karya.filter(isObj).filter((x, xi) => {
        const okRef = str(x.pembuat) && str(x.judul) && str(x.sumber);
        if (!okRef) notes.push(`${at}: referensi karya ${xi + 1} dilewati karena pembuat, judul, atau sumbernya kosong`);
        return okRef;
      }).map((x) => (x.url !== undefined && str(x.url) && !httpsOk(x.url) ? { ...x, url: '' } : x));
    }
    if (p.canva_url !== undefined && str(p.canva_url)) {
      const c = normalizeCanva(str(p.canva_url));
      if (c && 'url' in c) p.canva_url = c.url;
      else { notes.push(`${at}: tautan Canva tidak dipakai (${c && 'error' in c ? c.error.split('.')[0] : 'tidak valid'})`); p.canva_url = ''; }
    }
    return p;
  });
  return r;
}

/** Pesan pemeriksaan dalam bahasa Indonesia. */
function pesan(i: z.core.$ZodIssue): string {
  const x = i as unknown as { code: string; minimum?: number | bigint; maximum?: number | bigint; origin?: string; expected?: string; values?: unknown[]; message: string };
  const unit = x.origin === 'array' ? 'butir' : x.origin === 'string' ? 'karakter' : '';
  switch (x.code) {
    case 'too_small': return x.origin === 'string' && Number(x.minimum) === 1 ? 'tidak boleh kosong' : `minimal ${x.minimum}${unit ? ` ${unit}` : ''}`;
    case 'too_big': return `maksimal ${x.maximum}${unit ? ` ${unit}` : ''}`;
    case 'invalid_type': return `harus berupa ${({ string: 'teks', number: 'angka', array: 'daftar [ ]', object: 'objek { }', boolean: 'benar/salah' } as Record<string, string>)[x.expected ?? ''] ?? x.expected}`;
    case 'invalid_value': return `harus salah satu dari: ${(x.values ?? []).map((v) => JSON.stringify(v)).join(', ')}`;
    case 'invalid_union': return 'bentuknya tidak dikenali';
    default: return x.message;
  }
}

const pathLabel = (path: PropertyKey[]) => path.map((p) => (typeof p === 'number' ? `#${p + 1}` : String(p))).join(' › ');

/** Baca dan periksa tempelan guru. Pesan galat dalam bahasa Indonesia dan menunjuk letaknya. */
export function parsePaket(text: string): { ok: Paket; notes: string[] } | { error: string } {
  if (text.length > 600_000) return { error: 'Tempelan terlalu panjang (maks. ±600 ribu karakter). Tempel per pertemuan.' };
  const raw = extractJson(text);
  if (!raw) return { error: 'Tidak menemukan blok JSON RUPA-PAKET. Salin blok yang diawali {"rupa_paket": 1, ...} dari jawaban Claude.' };
  let json: unknown;
  try { json = JSON.parse(raw); } catch (e) { return { error: `JSON tidak terbaca (${(e as Error).message}). Minta Claude: "Tulis ulang blok RUPA-PAKET sebagai JSON yang valid."` }; }
  const notes: string[] = [];
  const r = PaketIn.safeParse(tidy(json, notes));
  if (!r.success) {
    const i = r.error.issues[0]!;
    return { error: `Isi belum sesuai format di ${pathLabel(i.path) || 'akar'}: ${pesan(i)}.` };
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
  return { ok: { rupa_paket: 1, pertemuan: out.sort((a, b) => a.ke - b.ke) }, notes };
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

/**
 * Rapikan tautan Canva dari guru/Claude. Menerima: tautan lihat (…/design/ID/TOKEN/view), tautan tonton (…/watch),
 * tautan dari menu Sematkan (…/design/ID/view?embed) atau seluruh kode <iframe> dari Canva.
 * Tautan EDIT ditolak: siapa pun yang memegangnya bisa mengubah desain.
 * Tautan pendek canva.link dan canva.com/d/… dikembalikan apa adanya (diurai di server oleh setCanva).
 */
export function normalizeCanva(input: string): { url: string } | { error: string } | null {
  let t = input.trim();
  if (!t) return null;
  const src = t.match(/<iframe[^>]*\ssrc=["']([^"']+)["']/i);
  if (src) t = src[1]!.replace(/&amp;/g, '&');
  if (/^https:\/\/(?:www\.)?canva\.link\/[A-Za-z0-9_-]+\/?$/.test(t)) return { url: t };
  const d = t.match(/^https:\/\/(?:www\.)?canva\.com\/d\/([A-Za-z0-9_-]+)\/?(?:[?#].*)?$/);
  if (d) return { url: `https://www.canva.com/d/${d[1]}` };
  const m = t.match(/^https:\/\/(?:www\.)?canva\.com\/design\/([A-Za-z0-9_-]+)(?:\/([A-Za-z0-9_-]+))?\/(view|watch|edit)\b/);
  if (!m) return { error: 'Bukan tautan desain Canva. Di Canva: Bagikan → Tautan lihat publik (atau Sematkan) → Salin.' };
  if (m[3] === 'edit') return { error: 'Ini tautan EDIT (siapa pun yang memegangnya bisa mengubah desain). Di Canva pilih Bagikan → Tautan lihat publik, atau Bagikan → Sematkan.' };
  return { url: `https://www.canva.com/design/${m[1]}${m[2] ? `/${m[2]}` : ''}/view` };
}

/** Tautan pendek Canva yang harus diurai dulu sebelum bisa disematkan. */
export const isCanvaShort = (url: string) => /^https:\/\/(?:www\.)?canva\.(?:link\/|com\/d\/)/.test(url);

/** Alamat sematan Canva (…/view?embed) bila tautannya bisa disematkan; null untuk tautan pendek/lain. */
export function canvaEmbed(url: string | undefined): string | null {
  if (!url) return null;
  const n = normalizeCanva(url);
  if (!n || 'error' in n || !n.url.includes('canva.com/design/')) return null;
  return `${n.url}?embed`;
}

export const KUNCI_LABEL = (s: SoalNorm) => (s.jenis === 'pilihan_ganda' ? `${LETTERS[s.kunci as number]}. ${s.pilihan[s.kunci as number]}` : s.jenis === 'benar_salah' ? (s.kunci === 'benar' ? 'Benar' : 'Salah') : (s.kunci as string[]).join(' / '));
export const LETTER = (i: number) => LETTERS[i] ?? '?';
