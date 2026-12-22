// Logika game khusus seni rupa (A3): Timbang Komposisi, Puzzle Ornamen, Label Gambar.
import type { Rand } from './common';

/* ---------- Timbang Komposisi: keseimbangan visual ---------- */
export interface Benda { id: string; ukuran: 1 | 2 | 3; gelap: boolean }
/** Bobot visual: makin besar dan makin gelap, makin berat. */
export const bobot = (b: Benda) => b.ukuran * b.ukuran * (b.gelap ? 1.5 : 1);
export interface Taruh { benda: Benda; x: number } // x: -4..4 (negatif = kiri)
export const torsi = (t: Taruh[]) => t.reduce((s, p) => s + bobot(p.benda) * p.x, 0);
/** Kemiringan papan dalam derajat, dibatasi ±18°. */
export const miring = (t: Taruh[]) => Math.max(-18, Math.min(18, torsi(t) * 1.2));
export const seimbang = (t: Taruh[]) => Math.abs(torsi(t)) <= 1;

export const SOAL_TIMBANG: { kiri: Taruh[]; tersedia: Benda[]; petunjuk: string }[] = [
  { kiri: [{ benda: { id: 'k1', ukuran: 2, gelap: false }, x: -2 }], tersedia: [{ id: 'a', ukuran: 1, gelap: false }, { id: 'b', ukuran: 2, gelap: false }], petunjuk: 'Bentuk yang sama besar menyeimbangkan bila jaraknya sama dari tengah.' },
  { kiri: [{ benda: { id: 'k1', ukuran: 3, gelap: false }, x: -2 }], tersedia: [{ id: 'a', ukuran: 1, gelap: false }, { id: 'b', ukuran: 2, gelap: true }], petunjuk: 'Benda kecil yang jauh dari tengah bisa mengimbangi benda besar yang dekat.' },
  { kiri: [{ benda: { id: 'k1', ukuran: 2, gelap: true }, x: -2 }], tersedia: [{ id: 'a', ukuran: 2, gelap: false }, { id: 'b', ukuran: 1, gelap: true }, { id: 'c', ukuran: 1, gelap: false }], petunjuk: 'Warna gelap terasa lebih berat daripada warna terang.' },
];

/* ---------- Puzzle Ornamen: geser 3×3 ---------- */
export const SELESAI = [0, 1, 2, 3, 4, 5, 6, 7, 8]; // 8 = kosong
const tetangga = (i: number) => [i - 3, i + 3, i % 3 ? i - 1 : -1, i % 3 < 2 ? i + 1 : -1].filter((j) => j >= 0 && j < 9);
export function geser(p: number[], i: number): number[] {
  const k = p.indexOf(8);
  if (!tetangga(k).includes(i)) return p;
  const q = [...p]; [q[k], q[i]] = [q[i]!, q[k]!]; return q;
}
/** Acak dengan langkah sah dari keadaan selesai, jadi selalu bisa diselesaikan. */
export function acakPuzzle(r: Rand, langkah = 60): number[] {
  let p = [...SELESAI], lalu = -1;
  for (let n = 0; n < langkah; n++) {
    const k = p.indexOf(8);
    const opsi = tetangga(k).filter((j) => j !== lalu);
    const j = opsi[Math.floor(r() * opsi.length)]!;
    lalu = k; p = geser(p, j);
  }
  return p.join() === SELESAI.join() ? geser(p, p.indexOf(8) === 8 ? 7 : 8) : p;
}
export const puzzleSelesai = (p: number[]) => p.every((v, i) => v === i);

/* ---------- Label Gambar ---------- */
export interface Titik { id: string; x: number; y: number; label: string }
export const cekLabel = (titik: Titik[], isi: Record<string, string>) => titik.map((t) => isi[t.id] === t.label);

/* ---------- Daftar game seni rupa (untuk katalog) ---------- */
export const GAME_SENI = [
  { slug: 'timbang-komposisi', judul: 'Timbang Komposisi', desc: 'Seimbangkan bentuk di papan jungkat-jungkit.', art: 'smp' },
  { slug: 'tebak-gaya', judul: 'Tebak Gaya Lukisan', desc: 'Kenali pointilisme, kubisme, dan lainnya.', art: 'sma' },
  { slug: 'puzzle-ornamen', judul: 'Puzzle Ornamen', desc: 'Susun kembali kawung, parang, dan tumpal.', art: 'nusantara' },
  { slug: 'label-gambar', judul: 'Label Gambar', desc: 'Pasang label pada lingkaran warna dan perspektif.', art: 'sd-b' },
] as const;
