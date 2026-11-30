import { type Rand, shuffle } from './common';

/** Nilai terang 0–1 pada titik (x,y) bola satuan dengan cahaya dari sudut `deg` (0 = kanan, 90 = atas) dan ketinggian `elev`. */
export function sphereShade(x: number, y: number, deg: number, elev = 0.6): number | null {
  const r2 = x * x + y * y;
  if (r2 > 1) return null;
  const z = Math.sqrt(1 - r2);
  const a = (deg * Math.PI) / 180;
  const L = [Math.cos(a) * Math.cos(elev), Math.sin(a) * Math.cos(elev), Math.sin(elev)];
  const d = x * L[0]! + -y * L[1]! + z * L[2]!; // y layar ke bawah
  const reflected = d < 0 ? 0.12 * (1 - z) : 0; // pantulan cahaya di tepi gelap
  return Math.max(0.08, Math.min(1, 0.1 + 0.9 * Math.max(0, d))) + reflected;
}
/** Zona gelap-terang klasik untuk label. */
export function zone(v: number): 'cahaya' | 'terang' | 'bayangan' | 'pantulan' {
  if (v > 0.9) return 'cahaya';
  if (v > 0.35) return 'terang';
  if (v > 0.12) return 'bayangan';
  return 'pantulan';
}
/** Bayangan jatuh berada berlawanan arah dengan sumber cahaya. */
export const castOffset = (deg: number, len = 1) => ({ dx: -Math.cos((deg * Math.PI) / 180) * len, dy: Math.sin((deg * Math.PI) / 180) * len * 0.35 });

export const DIRS = [
  { deg: 135, label: 'Kiri atas' }, { deg: 45, label: 'Kanan atas' }, { deg: 180, label: 'Kiri' }, { deg: 0, label: 'Kanan' },
] as const;
export function lightQuestion(r: Rand) { const pick = DIRS[Math.floor(r() * DIRS.length)]!; return { answer: pick.deg as number, options: shuffle(r, DIRS.map((d) => d.deg as number)) }; }

/** Skala nada: n tingkat dari terang ke gelap (persen kecerahan). */
export const valueScale = (n: number) => Array.from({ length: n }, (_, i) => Math.round(95 - (i * 85) / (n - 1)));
export const isSorted = (xs: number[]) => xs.every((v, i) => i === 0 || xs[i - 1]! >= v);
