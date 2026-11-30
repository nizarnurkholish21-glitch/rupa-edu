import type { RGB } from './paint';
/** 9 area panggung dilihat dari PENONTON. "Kanan panggung" = kanan aktor saat menghadap penonton = kiri penonton. */
export const AREAS = [
  ['Kanan belakang', 'Tengah belakang', 'Kiri belakang'],
  ['Kanan tengah', 'Tengah', 'Kiri tengah'],
  ['Kanan depan', 'Tengah depan', 'Kiri depan'],
] as const; // baris 0 = jauh dari penonton; kolom 0 = kiri layar (kanan aktor)
export function areaAt(col: number, row: number): string { return AREAS[row]![col]!; }

/** Cahaya bersifat aditif: merah + hijau = kuning, merah + hijau + biru = putih (berbeda dengan cat). */
export function addLights(lights: { c: RGB; on: number }[]): RGB {
  return [0, 1, 2].map((k) => Math.min(255, lights.reduce((a, l) => a + l.c[k]! * l.on, 0))) as RGB;
}
export const MOODS = [
  { id: 'gembira', label: 'Gembira, pagi cerah', hint: 'Terang, hangat (kuning/jingga), dari depan.' },
  { id: 'tegang', label: 'Tegang, misterius', hint: 'Gelap, dingin (biru), cahaya dari samping sehingga bayangan tajam.' },
  { id: 'sedih', label: 'Sedih, malam sunyi', hint: 'Redup, kebiruan, satu sumber cahaya.' },
  { id: 'marah', label: 'Marah, konflik memuncak', hint: 'Merah kuat, kontras tinggi.' },
] as const;
export type MoodId = (typeof MOODS)[number]['id'];
/** Penilaian suasana dari warna akhir dan arah dominan. */
export function moodOf(c: RGB, side: boolean): MoodId | null {
  const [r, g, b] = c, bright = (r + g + b) / 3;
  if (r > 150 && r > g * 1.6 && r > b * 1.6) return 'marah';
  if (bright > 150 && r >= b && g >= b) return 'gembira';
  if (b > r && b > g * 0.9 && side && bright < 140) return 'tegang';
  if (b >= r && bright < 120 && !side) return 'sedih';
  return null;
}
