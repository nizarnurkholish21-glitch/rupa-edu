import { type Rand, shuffle } from './common';
/** Unsur & prinsip seni rupa yang bisa dikenali dari komposisi yang dibangkitkan program (bukan karya orang lain). */
export const CONCEPTS = {
  irama: 'Irama (pengulangan teratur)', simetris: 'Keseimbangan simetris', asimetris: 'Keseimbangan asimetris', penekanan: 'Penekanan (satu pusat perhatian)',
  gradasi: 'Gradasi (perubahan bertahap)', kontras: 'Kontras warna', garis: 'Unsur garis', tekstur: 'Unsur tekstur (kesan permukaan)',
} as const;
export type Concept = keyof typeof CONCEPTS;
export function detectiveQuestion(r: Rand, level: 'sd' | 'smp' | 'sma') {
  const pool: Concept[] = level === 'sd' ? ['irama', 'simetris', 'garis', 'kontras'] : (Object.keys(CONCEPTS) as Concept[]);
  const answer = pool[Math.floor(r() * pool.length)]!;
  const others = shuffle(r, pool.filter((c) => c !== answer)).slice(0, 3);
  return { answer, options: shuffle(r, [answer, ...others]), seed: Math.floor(r() * 1e6) };
}
