import { type Rand, shuffle } from './common';

/** true = lungsin (benang tegak) di atas; false = pakan (benang mendatar) di atas. */
export type Weave = boolean[][];
export type WeaveKind = 'tunggal' | 'kepang2' | 'kepang3' | 'silang';
export const WEAVE: Record<WeaveKind, { label: string; info: string }> = {
  tunggal: { label: 'Anyaman tunggal', info: 'Satu di atas, satu di bawah, bergantian. Paling rapat dan kuat.' },
  kepang2: { label: 'Anyaman kepang (dua-dua)', info: 'Dua di atas, dua di bawah, bergeser satu tiap baris sehingga membentuk garis miring.' },
  kepang3: { label: 'Anyaman kepang (tiga-tiga)', info: 'Tiga di atas, tiga di bawah, bergeser satu tiap baris. Garis miringnya lebih tegas.' },
  silang: { label: 'Anyaman silang (berbalik arah)', info: 'Pola kepang yang arah miringnya berbalik di tengah sehingga membentuk sudut seperti huruf V.' },
};
export function weave(kind: WeaveKind, cols = 16, rows = 16): Weave {
  return Array.from({ length: rows }, (_, y) => Array.from({ length: cols }, (_, x) => {
    if (kind === 'tunggal') return (x + y) % 2 === 0;
    if (kind === 'kepang2') return (x + y) % 4 < 2;
    if (kind === 'kepang3') return (x + y) % 6 < 3;
    const xx = x < cols / 2 ? x : cols - 1 - x; // cermin di tengah
    return (xx + y) % 4 < 2;
  }));
}
/** Benang lepas (melompati banyak benang) membuat anyaman longgar dan mudah tersangkut. */
export function longestFloat(w: Weave): number {
  let best = 0;
  for (const row of w) for (const v of [true, false]) { let run = 0; for (const c of row) { run = c === v ? run + 1 : 0; best = Math.max(best, run); } }
  const cols = w[0]?.length ?? 0;
  for (let x = 0; x < cols; x++) for (const v of [true, false]) { let run = 0; for (const row of w) { run = row[x] === v ? run + 1 : 0; best = Math.max(best, run); } }
  return best;
}
/** Anyaman bisa berdiri bila setiap baris dan kolom punya titik silang (tidak lepas seluruhnya). */
export function holdsTogether(w: Weave): boolean {
  const rowsOk = w.every((row) => row.some(Boolean) && row.some((c) => !c));
  const cols = w[0]?.length ?? 0;
  const colsOk = Array.from({ length: cols }, (_, x) => w.some((r) => r[x]) && w.some((r) => !r[x])).every(Boolean);
  return rowsOk && colsOk;
}
export function weaveQuestion(r: Rand, level: 'sd' | 'smp' | 'sma') {
  const pool: WeaveKind[] = level === 'sd' ? ['tunggal', 'kepang2'] : level === 'smp' ? ['tunggal', 'kepang2', 'kepang3'] : ['tunggal', 'kepang2', 'kepang3', 'silang'];
  const answer = pool[Math.floor(r() * pool.length)]!;
  return { answer, options: shuffle(r, pool) };
}
