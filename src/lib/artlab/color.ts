import { type Level, type Rand, pick, shuffle } from './common';

/** Roda warna 12 bagian model RYB (merah-kuning-biru), dipakai di buku Seni Rupa sekolah. */
export const WHEEL = [
  { name: 'Kuning', hue: 54 }, { name: 'Kuning-jingga', hue: 42 }, { name: 'Jingga', hue: 30 },
  { name: 'Merah-jingga', hue: 14 }, { name: 'Merah', hue: 0 }, { name: 'Merah-ungu', hue: 325 },
  { name: 'Ungu', hue: 280 }, { name: 'Biru-ungu', hue: 250 }, { name: 'Biru', hue: 222 },
  { name: 'Biru-hijau', hue: 180 }, { name: 'Hijau', hue: 130 }, { name: 'Kuning-hijau', hue: 82 },
] as const;
export const N = WHEEL.length;
export const mod = (i: number) => ((i % N) + N) % N;
export type Kind = 'primer' | 'sekunder' | 'tersier';
export const nameOf = (i: number): string => WHEEL[mod(i)]!.name;
export const kindOf = (i: number): Kind => (mod(i) % 4 === 0 ? 'primer' : mod(i) % 2 === 0 ? 'sekunder' : 'tersier');

/** Warna tampilan (bukan nilai desain): hsl dari rona roda. tint/shade untuk monokromatik. */
export function swatch(i: number, light = 0): string {
  const base = mod(i) === 0 ? 52 : 48;
  return `hsl(${WHEEL[mod(i)]!.hue} 85% ${Math.max(12, Math.min(88, base + light))}%)`;
}

/** Warna hasil campuran komplementer (cokelat keabu-abuan). */
export const NEUTRAL = 'hsl(30 18% 38%)';

export type Harmony = 'komplementer' | 'analog' | 'triadik' | 'split';
export const HARMONY: Record<Harmony, { label: string; info: string }> = {
  komplementer: { label: 'Komplementer', info: 'Dua warna yang berseberangan di roda warna. Kontrasnya paling kuat.' },
  analog: { label: 'Analog', info: 'Warna yang bersebelahan di roda warna. Kesannya selaras dan tenang.' },
  triadik: { label: 'Triadik', info: 'Tiga warna dengan jarak sama di roda warna (membentuk segitiga sama sisi).' },
  split: { label: 'Split-komplementer', info: 'Satu warna ditambah dua tetangga dari warna komplementernya.' },
};
export function harmony(type: Harmony, base: number): number[] {
  const o = { komplementer: [6], analog: [-1, 1], triadik: [4, 8], split: [5, 7] }[type];
  return o.map((d) => mod(base + d)).sort((a, b) => a - b);
}
export const HARMONIES_FOR: Record<Level, Harmony[]> = {
  sd: ['komplementer', 'analog'],
  smp: ['komplementer', 'analog', 'triadik'],
  sma: ['komplementer', 'analog', 'triadik', 'split'],
};

/** Campuran dua warna primer/sekunder dengan takaran sama (perkiraan model RYB). */
export function mix(x: number, y: number): { index: number | null; name: string } {
  let a = mod(x), b = mod(y);
  if (a === b) return { index: a, name: nameOf(a) };
  let d = mod(b - a);
  if (d === 6) return { index: null, name: 'Netral (cokelat keabu-abuan)' };
  if (d > 6) { [a, b] = [b, a]; d = N - d; }
  if (d % 2) throw new Error('Pilih warna primer atau sekunder');
  const i = mod(a + d / 2);
  return { index: i, name: nameOf(i) };
}
export const MIXABLE = [0, 2, 4, 6, 8, 10];

export type ColorQ =
  | { kind: 'harmoni'; type: Harmony; base: number; answer: number[] }
  | { kind: 'campur'; a: number; b: number; options: string[]; answer: string }
  | { kind: 'jenis'; index: number; options: Kind[]; answer: Kind };

export function colorQuestion(r: Rand, level: Level): ColorQ {
  const kinds = level === 'sd' ? ['campur', 'harmoni', 'jenis'] : level === 'smp' ? ['campur', 'harmoni', 'harmoni'] : ['harmoni', 'harmoni', 'campur'];
  const k = pick(r, kinds);
  if (k === 'campur') {
    const primer = level === 'sd';
    const pool = primer ? [0, 4, 8] : MIXABLE;
    const a = pick(r, pool);
    let b = pick(r, pool);
    while (a === b || (!primer && mod(b - a) === 6 && level !== 'sma')) b = pick(r, pool);
    const answer = mix(a, b).name;
    const distract = shuffle(r, ['Jingga', 'Ungu', 'Hijau', 'Kuning-hijau', 'Biru-ungu', 'Merah-jingga', 'Netral (cokelat keabu-abuan)'].filter((x) => x !== answer)).slice(0, 3);
    return { kind: 'campur', a, b, options: shuffle(r, [answer, ...distract]), answer };
  }
  if (k === 'jenis') {
    const index = Math.floor(r() * N);
    return { kind: 'jenis', index, options: ['primer', 'sekunder', 'tersier'], answer: kindOf(index) };
  }
  const type = pick(r, HARMONIES_FOR[level]);
  const base = Math.floor(r() * N);
  return { kind: 'harmoni', type, base, answer: harmony(type, base) };
}

export function checkHarmony(q: { answer: number[] }, picked: number[]): boolean {
  const p = [...new Set(picked.map(mod))].sort((a, b) => a - b);
  return p.length === q.answer.length && p.every((x, i) => x === q.answer[i]);
}
