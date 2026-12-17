// Main Bersama (ala Blooket/Kahoot): guru menayangkan, siswa menjawab dari HP lewat kanal Realtime.
// Tanpa tabel database: tidak ada data siswa yang disimpan; skor hanya hidup selama permainan.

export const BATAS_DETIK = 20;
export const MAKS_PEMAIN = 60;
export const kanal = (kode: string) => `rupa-main-${kode}`;
export const buatKode = (r = Math.random) => String(100000 + Math.floor(r() * 900000));
export const kodeValid = (k: string) => /^[1-9][0-9]{5}$/.test(k);

/** Nama panggilan: 2–16 huruf/angka/spasi, tanpa tautan. */
export function rapikanNama(n: string): string | null {
  const s = n.normalize('NFKC').replace(/\s+/g, ' ').trim().slice(0, 16);
  return /^[\p{L}\p{N} .'-]{2,16}$/u.test(s) && !/https?:|www\./i.test(s) ? s : null;
}

export interface SoalMain { q: string; opsi: string[]; jawab: number; bahas: string }
export type PesanHost =
  | { t: 'soal'; i: number; total: number; q: string; opsi: string[]; batas: number }
  | { t: 'hasil'; i: number; jawab: number; bahas: string; skor: Record<string, number> }
  | { t: 'selesai'; papan: { id: string; nama: string; skor: number }[] }
  | { t: 'keluar'; id: string };
export type PesanPemain = { t: 'jawab'; id: string; i: number; k: number; ms: number };

/** Poin satu jawaban: benar = 500 + hingga 500 untuk kecepatan + 100 per beruntun (maks. 300). Salah = 0. */
export function poin(benar: boolean, ms: number, batasDetik: number, beruntun: number): number {
  if (!benar) return 0;
  const sisa = Math.max(0, 1 - ms / (batasDetik * 1000));
  return 500 + Math.round(500 * sisa) + Math.min(300, Math.max(0, beruntun - 1) * 100);
}

export interface Pemain { id: string; nama: string; skor: number; beruntun: number }
/** Terapkan jawaban satu soal ke daftar pemain. Jawaban ganda per pemain diabaikan (yang pertama dipakai). */
export function nilaiSoal(pemain: Pemain[], jawaban: PesanPemain[], kunci: number, batasDetik: number): Pemain[] {
  const pertama = new Map<string, PesanPemain>();
  for (const j of jawaban) if (!pertama.has(j.id)) pertama.set(j.id, j);
  return pemain.map((p) => {
    const j = pertama.get(p.id);
    const benar = Boolean(j && j.k === kunci);
    const beruntun = benar ? p.beruntun + 1 : 0;
    return { ...p, beruntun, skor: p.skor + poin(benar, j?.ms ?? 0, batasDetik, beruntun) };
  });
}
export const papanSkor = (p: Pemain[]) => [...p].sort((a, b) => b.skor - a.skor || a.nama.localeCompare(b.nama));
