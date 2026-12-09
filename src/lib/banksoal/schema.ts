/**
 * RUPA-BANKSOAL: bank soal per buku & bab. Setiap butir menyebut halaman buku sumbernya, TP bab, level kognitif,
 * tingkat kesukaran, dan kompetensi (literasi/numerasi). Stimulus kontekstual: teks, tabel, dan/atau gambar (SVG).
 */
import { z } from 'zod';

const T = (max: number, min = 1) => z.string().trim().min(min).max(max);

export const BENTUK = { pg: 'Pilihan Ganda', pgk: 'PG Kompleks', jodoh: 'Menjodohkan', urut: 'Mengurutkan', uraian: 'Uraian' } as const;
export const LEVEL = { 1: 'Level 1 · Pengetahuan & Pemahaman', 2: 'Level 2 · Aplikasi', 3: 'Level 3 · Penalaran' } as const;
export const KESUKARAN = { mudah: 'Mudah', sedang: 'Sedang', sukar: 'Sukar' } as const;
export const KOMPETENSI = { literasi: 'Literasi', numerasi: 'Numerasi' } as const;

export const Gambar = z.object({
  svg: z.string().min(20).max(60_000).refine((s) => /^<svg[\s>]/.test(s.trim()) && !/<script|on\w+=|href\s*=\s*["']?(?:https?:|javascript:)/i.test(s), 'SVG tidak aman/tidak valid'),
  keterangan: T(200),
  lebar_cm: z.number().min(3).max(16).default(12),
});
export const Stimulus = z.object({
  teks: T(2500, 0).default(''),
  tabel: z.object({ judul: T(160, 0).default(''), kepala: z.array(T(80)).min(1).max(6), baris: z.array(z.array(T(300, 0)).min(1).max(6)).min(1).max(12) }).optional(),
  gambar: z.array(Gambar).max(4).default([]),
});

const Dasar = z.object({
  id: z.string().regex(/^[a-z0-9-]{3,40}$/),
  tp: z.number().int().min(1),             // nomor TP pada daftar tp bab
  materi: T(160),
  indikator: T(400),                        // "Disajikan …, peserta didik dapat …"
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  kognitif: z.enum(['C2', 'C3', 'C4', 'C5', 'C6']),
  kesukaran: z.enum(['mudah', 'sedang', 'sukar']),
  kompetensi: z.enum(['literasi', 'numerasi']),
  stimulus: Stimulus,
  pertanyaan: T(1200),
  pembahasan: T(2500),
  sumber_halaman: z.array(z.number().int().min(1)).min(1).max(10),
  skor: z.number().int().min(1).max(20).default(1),
});

export const Butir = z.discriminatedUnion('bentuk', [
  Dasar.extend({ bentuk: z.literal('pg'), opsi: z.array(T(400)).length(5, 'pilihan ganda wajib 5 opsi (A–E)'), kunci: z.number().int().min(0).max(4) }),
  Dasar.extend({ bentuk: z.literal('pgk'), opsi: z.array(T(400)).min(4).max(7), kunci: z.array(z.number().int().min(0)).min(2) }),
  Dasar.extend({ bentuk: z.literal('jodoh'), kiri: z.array(T(200)).min(3).max(6), kanan: z.array(T(200)).min(3).max(8), kunci: z.array(z.number().int().min(0)) }),
  Dasar.extend({ bentuk: z.literal('urut'), langkah: z.array(T(300)).min(3).max(7), kunci: z.array(z.number().int().min(0)) }),
  Dasar.extend({ bentuk: z.literal('uraian'), pedoman: z.array(z.object({ kriteria: T(300), skor: z.number().int().min(1).max(10) })).min(2).max(6) }),
]);
export type Butir = z.infer<typeof Butir>;

export const BabSoal = z.object({
  rupa_banksoal: z.literal(1),
  buku: z.object({ judul: T(200), slug: z.string().regex(/^[a-z0-9-]{2,120}$/), penerbit: T(160), tahun: z.number().int().min(2000).max(2100), isbn: T(40, 0).default('') }),
  jenjang: z.enum(['SD', 'SMP', 'SMA']),
  kelas: z.number().int().min(1).max(12),
  fase: z.enum(['A', 'B', 'C', 'D', 'E', 'F']),
  bab: z.object({ nomor: T(10), judul: T(200), halaman: z.tuple([z.number().int().min(1), z.number().int().min(1)]) }),
  cp: z.object({ sumber: T(200), elemen: z.array(z.object({ nama: T(80), teks: T(800) })).min(1).max(5) }),
  tp: z.array(z.object({ teks: T(400), elemen: T(80) })).min(1).max(12),
  alokasi_menit: z.number().int().min(10).max(240),
  catatan_penyesuaian: T(800, 0).default(''),
  soal: z.array(Butir).min(1).max(60),
});
export type BabSoal = z.infer<typeof BabSoal>;
