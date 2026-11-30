import { type Rand, randInt, shuffle } from './common';

export type RGB = [number, number, number];
export const rgb = (c: RGB) => `rgb(${c.map((v) => Math.round(v)).join(' ')})`;

/** Cat dasar (perkiraan warna pigmen umum; bukan nilai desain). */
export const PAINTS: { id: string; name: string; c: RGB }[] = [
  { id: 'merah', name: 'Merah', c: [210, 30, 40] },
  { id: 'kuning', name: 'Kuning', c: [250, 215, 40] },
  { id: 'biru', name: 'Biru', c: [30, 70, 170] },
  { id: 'putih', name: 'Putih', c: [250, 250, 248] },
  { id: 'hitam', name: 'Hitam', c: [30, 30, 32] },
];

/** Campuran cat (subtraktif, rata-rata geometris berbobot): kuning + biru → hijau, + putih → lebih muda. */
export function mixPaints(parts: number[]): RGB | null {
  const total = parts.reduce((a, b) => a + b, 0);
  if (total <= 0) return null;
  return [0, 1, 2].map((k) => {
    let a = 0;
    parts.forEach((p, i) => { if (p > 0) a += (p / total) * -Math.log(Math.max(PAINTS[i]!.c[k]!, 1) / 255); });
    return 255 * Math.exp(-a);
  }) as RGB;
}

function toLab([r, g, b]: RGB): RGB {
  const lin = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, y = R * 0.2126 + G * 0.7152 + B * 0.0722, z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
/** Selisih warna ΔE (CIE76). < 2 hampir tak terbedakan, < 10 mirip. */
export function deltaE(a: RGB, b: RGB): number {
  const p = toLab(a), q = toLab(b);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}
export const similarity = (d: number) => Math.max(0, Math.round(100 - d * 2));

/** Soal: warna target dari 2–3 cat dengan takaran bulat 1–4. */
export function paintTarget(r: Rand, level: 'sd' | 'smp' | 'sma'): { parts: number[]; color: RGB } {
  const n = level === 'sd' ? 2 : level === 'smp' ? randInt(r, 2, 3) : 3;
  const pool = level === 'sd' ? [0, 1, 2, 3] : [0, 1, 2, 3, 4];
  const pick = shuffle(r, pool).slice(0, n);
  const parts = PAINTS.map((_, i) => (pick.includes(i) ? randInt(r, 1, level === 'sd' ? 2 : 4) : 0));
  return { parts, color: mixPaints(parts)! };
}
