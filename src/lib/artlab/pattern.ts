import { type Level, type Rand, shuffle } from './common';

export const G = 5; // motif 5×5 sel
export type Motif = boolean[]; // panjang G*G
export type Arrangement = 'berulang' | 'selang' | 'cermin' | 'memancar' | 'setengah';
export const ARRANGEMENT: Record<Arrangement, { label: string; info: string }> = {
  berulang: { label: 'Berulang', info: 'Motif yang sama diulang dengan arah yang sama.' },
  selang: { label: 'Berselang-seling', info: 'Dua motif (di sini motif dan kebalikan warnanya) dipasang bergantian.' },
  cermin: { label: 'Simetris (cermin)', info: 'Motif dicerminkan sehingga kiri-kanan dan atas-bawah saling memantulkan.' },
  memancar: { label: 'Memancar', info: 'Motif diputar mengelilingi satu titik pusat.' },
  setengah: { label: 'Setengah turun', info: 'Seperti berulang, tetapi setiap kolom kedua digeser turun setengah motif.' },
};
export const ARR_FOR: Record<Level, Arrangement[]> = {
  sd: ['berulang', 'selang', 'cermin'],
  smp: ['berulang', 'selang', 'cermin', 'memancar'],
  sma: ['berulang', 'selang', 'cermin', 'memancar', 'setengah'],
};

export const at = (m: Motif, x: number, y: number): boolean => m[y * G + x] ?? false;
export const flipH = (m: Motif): Motif => m.map((_, i) => at(m, G - 1 - (i % G), Math.floor(i / G)));
export const flipV = (m: Motif): Motif => m.map((_, i) => at(m, i % G, G - 1 - Math.floor(i / G)));
export const invert = (m: Motif): Motif => m.map((v) => !v);
const same = (a: Motif, b: Motif) => a.every((v, i) => v === b[i]);

/** Motif acak yang tidak simetris, agar jenis susunan bisa dibedakan. */
export function randomMotif(r: Rand): Motif {
  for (;;) {
    const m = Array.from({ length: G * G }, () => r() < 0.45);
    const n = m.filter(Boolean).length;
    if (n < 7 || n > 17) continue;
    if (same(m, flipH(m)) || same(m, flipV(m))) continue;
    return m;
  }
}

export type Placed = { col: number; row: number; motif: Motif; dy: number };
/** Tata letak ubin untuk susunan selain memancar. */
export function tiles(m: Motif, arr: Exclude<Arrangement, 'memancar'>, cols = 4, rows = 3): Placed[] {
  const out: Placed[] = [];
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    let motif = m, dy = 0;
    if (arr === 'selang' && (row + col) % 2) motif = invert(m);
    if (arr === 'cermin') { if (col % 2) motif = flipH(motif); if (row % 2) motif = flipV(motif); }
    if (arr === 'setengah' && col % 2) dy = 0.5;
    out.push({ col, row, motif, dy });
  }
  return out;
}

export type PatternQ = { motif: Motif; answer: Arrangement; options: Arrangement[] };
export function patternQuestion(r: Rand, level: Level): PatternQ {
  const pool = ARR_FOR[level];
  const answer = pool[Math.floor(r() * pool.length)]!;
  return { motif: randomMotif(r), answer, options: shuffle(r, pool) };
}
