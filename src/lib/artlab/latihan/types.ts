import type { BankArena } from '@/components/artlab/Arena';
import type { Level } from '../common';

/**
 * Paket latihan Art Lab per jenjang. Satu paket = satu topik; isinya dipakai semua mode permainan
 * (kuis, benar/salah, memori, kelompokkan, urutkan, teka-teki silang, cari kata, tarik tambang).
 * Terpisah dari Bank Soal guru: jawaban ditampilkan saat bermain, jadi soal ulangan tidak boleh di sini.
 */
export type Jenjang = 'sd-a' | 'sd-b' | 'sd-c' | 'smp' | 'sma';

export const JENJANG: { id: Jenjang; label: string; kelas: string; fase: string }[] = [
  { id: 'sd-a', label: 'SD Kelas 1–2', kelas: 'Kelas 1–2', fase: 'Fase A' },
  { id: 'sd-b', label: 'SD Kelas 3–4', kelas: 'Kelas 3–4', fase: 'Fase B' },
  { id: 'sd-c', label: 'SD Kelas 5–6', kelas: 'Kelas 5–6', fase: 'Fase C' },
  { id: 'smp', label: 'SMP', kelas: 'Kelas 7–9', fase: 'Fase D' },
  { id: 'sma', label: 'SMA/SMK', kelas: 'Kelas 10–12', fase: 'Fase E–F' },
];

export interface Paket {
  slug: string;
  jenjang: Jenjang;
  judul: string;
  ringkas: string;
  /** [pertanyaan, opsi (opsi pertama = benar; diacak saat main), pembahasan] */
  soal: [string, string[], string][];
  /** [pernyataan, benar?, pembahasan] */
  bs: [string, boolean, string][];
  /** [istilah, arti] untuk kartu memori */
  pasangan: [string, string][];
  kelompok: { judul: string; kelompok: string[]; item: [string, number][] };
  urutan: { judul: string; langkah: string[]; bahas: string };
  /** [KATA tanpa spasi, petunjuk] untuk teka-teki silang & cari kata */
  kata: [string, string][];
}

const SEMUA: Level[] = ['sd', 'smp', 'sma'];

/** Ubah paket menjadi bank Arena (permainan yang sudah ada). */
export function keBankArena(p: Paket): BankArena {
  return {
    soal: p.soal.map(([q, opsi, bahas]) => ({ q, opsi, jawab: 0, bahas, level: SEMUA })),
    pasangan: p.pasangan.map(([a, b]) => ({ a, b, level: SEMUA })),
    kelompok: [{ judul: p.kelompok.judul, kelompok: p.kelompok.kelompok, item: p.kelompok.item.map(([t, k]) => ({ t, k })), level: SEMUA }],
    urut: [{ judul: p.urutan.judul, urutan: p.urutan.langkah, bahas: p.urutan.bahas, level: SEMUA }],
    kata: p.kata.map(([kata, petunjuk]) => ({ kata, petunjuk, level: SEMUA })),
  };
}

/** Soal campuran untuk Tarik Tambang & Benar/Salah: pilihan ganda dan benar/salah dari satu paket. */
export interface SoalCepat { q: string; opsi: string[]; jawab: number; bahas: string }
export function soalCepat(p: Paket, acak: <T>(xs: readonly T[]) => T[]): SoalCepat[] {
  const pg = p.soal.map(([q, opsi, bahas]) => {
    const u = acak(opsi.map((o, i) => ({ o, i })));
    return { q, opsi: u.map((x) => x.o), jawab: u.findIndex((x) => x.i === 0), bahas };
  });
  const bs = p.bs.map(([q, benar, bahas]) => ({ q, opsi: ['Benar', 'Salah'], jawab: benar ? 0 : 1, bahas }));
  return acak([...pg, ...bs]);
}

/* ---------- Tarik Tambang (dua tim, satu layar) ---------- */
export const TAMBANG_MENANG = 5;
export interface Tambang { posisi: number; terkunci: ('a' | 'b')[]; selesai: boolean; pemenang: 'a' | 'b' | null }
export const tambangAwal = (): Tambang => ({ posisi: 0, terkunci: [], selesai: false, pemenang: null });
/**
 * Satu jawaban dari satu tim. Benar: tali bergeser satu langkah ke tim itu (A = negatif, B = positif) dan soal selesai.
 * Salah: tim itu terkunci untuk soal ini; bila kedua tim terkunci, soal selesai tanpa pergeseran.
 * Mengembalikan keadaan baru dan apakah soal sudah selesai (lanjut ke soal berikutnya).
 */
export function jawabTambang(s: Tambang, tim: 'a' | 'b', benar: boolean): { s: Tambang; soalSelesai: boolean } {
  if (s.selesai || s.terkunci.includes(tim)) return { s, soalSelesai: false };
  if (benar) {
    const posisi = s.posisi + (tim === 'a' ? -1 : 1);
    const menang = Math.abs(posisi) >= TAMBANG_MENANG;
    return { s: { posisi, terkunci: [], selesai: menang, pemenang: menang ? tim : null }, soalSelesai: true };
  }
  const terkunci = [...s.terkunci, tim];
  return terkunci.length >= 2 ? { s: { ...s, terkunci: [] }, soalSelesai: true } : { s: { ...s, terkunci }, soalSelesai: false };
}
