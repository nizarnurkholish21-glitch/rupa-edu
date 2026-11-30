/** Cetak tinggi (cukil): bagian yang DICUKIL tidak terkena tinta (putih); hasil cetak tercermin kiri-kanan. */
export type Grid = boolean[]; // panjang w*h, true = dicukil
export const mirrorH = (g: Grid, w: number): Grid => g.map((_, i) => g[Math.floor(i / w) * w + (w - 1 - (i % w))]!);
/** Hasil cetak: true = bertinta (hitam). */
export const printOf = (carved: Grid, w: number): Grid => mirrorH(carved, w).map((c) => !c);

/** Kemiripan (IoU) bagian putih hasil cetak dengan huruf target, toleran 1 sel. */
export function printScore(carved: Grid, target: Grid, w: number): number {
  const white = printOf(carved, w).map((ink) => !ink);
  const h = carved.length / w;
  const near = (g: Grid, i: number) => { const x = i % w, y = Math.floor(i / w);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && g[yy * w + xx]) return true; } return false; };
  let inter = 0, union = 0;
  for (let i = 0; i < white.length; i++) {
    const a = white[i]!, b = target[i]!;
    if (a || b) union++;
    if ((a && near(target, i)) || (b && a)) inter++;
  }
  return union ? inter / union : 0;
}
/** Huruf yang tidak simetris kiri-kanan, cocok untuk melatih pembalikan. */
export const PRINT_LETTERS = ['F', 'R', 'J', 'K', 'S', 'Z', 'N', 'G', 'L', 'P'];
