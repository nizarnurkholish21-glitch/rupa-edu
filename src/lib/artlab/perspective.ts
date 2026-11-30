import { type Level, type Rand, randInt } from './common';

export type Pt = { x: number; y: number };
export const W = 600, H = 400;
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Kotak dalam perspektif satu titik: sisi depan persegi panjang, sisi belakang menuju titik hilang. */
export function onePointBox(front: { x: number; y: number; w: number; h: number }, vp: Pt, depth: number) {
  const f = [
    { x: front.x, y: front.y }, { x: front.x + front.w, y: front.y },
    { x: front.x + front.w, y: front.y + front.h }, { x: front.x, y: front.y + front.h },
  ];
  const b = f.map((p) => lerp(p, vp, depth));
  return { front: f, back: b };
}

/** Kotak dalam perspektif dua titik dari satu rusuk tegak depan. */
export function twoPointBox(edgeTop: Pt, edgeBottom: Pt, vl: Pt, vr: Pt, dl: number, dr: number) {
  const lt = lerp(edgeTop, vl, dl), lb = lerp(edgeBottom, vl, dl);
  const rt = lerp(edgeTop, vr, dr), rb = lerp(edgeBottom, vr, dr);
  return { edgeTop, edgeBottom, lt, lb, rt, rb };
}

export const TOLERANCE: Record<Level, number> = { sd: 36, smp: 24, sma: 16 };

export type PerspQ =
  | { kind: 'satu'; front: { x: number; y: number; w: number; h: number }; vp: Pt; horizon: number }
  | { kind: 'dua'; top: Pt; bottom: Pt; vl: Pt; vr: Pt; horizon: number };

export function perspectiveQuestion(r: Rand, level: Level): PerspQ {
  const two = level === 'sd' ? false : level === 'smp' ? r() < 0.4 : r() < 0.6;
  const horizon = randInt(r, 90, 300);
  if (!two) {
    const vp = { x: randInt(r, 120, 480), y: horizon };
    const w = randInt(r, 90, 160), h = randInt(r, 70, 130);
    // sisi depan menjauh dari titik hilang agar garis cukup panjang
    const fx = vp.x > W / 2 ? randInt(r, 30, 120) : randInt(r, W - 120 - w, W - 30 - w);
    // sisi depan di bawah horizon (dilihat dari atas) atau di atasnya (dilihat dari bawah)
    const fy = horizon < 200 ? randInt(r, horizon + 40, H - 20 - h) : randInt(r, 20, horizon - 40 - h);
    return { kind: 'satu', front: { x: fx, y: fy, w, h }, vp, horizon };
  }
  const vl = { x: randInt(r, -40, 60), y: horizon }, vr = { x: randInt(r, 540, 640), y: horizon };
  const cx = randInt(r, 240, 360);
  const above = r() < 0.5 && horizon > 200;
  const top = { x: cx, y: above ? horizon - randInt(r, 140, 170) : horizon + randInt(r, 25, 45) };
  const bottom = { x: cx, y: top.y + randInt(r, 70, 100) };
  return { kind: 'dua', top, bottom, vl: { x: Math.max(vl.x, 10), y: horizon }, vr: { x: Math.min(vr.x, 590), y: horizon }, horizon };
}

/** Potongan garis yang terlihat siswa: dari sudut ke arah titik hilang sepanjang `t`. */
export function hintSegments(q: PerspQ, t = 0.35): [Pt, Pt][] {
  if (q.kind === 'satu') {
    const { front } = onePointBox(q.front, q.vp, 0);
    return front.map((p) => [p, lerp(p, q.vp, t)] as [Pt, Pt]);
  }
  return [q.top, q.bottom].flatMap((p) => [[p, lerp(p, q.vl, t)], [p, lerp(p, q.vr, t)]] as [Pt, Pt][]);
}

export function gradePerspective(q: PerspQ, level: Level, guess: Pt[]): { ok: boolean; errors: number[] } {
  const target = q.kind === 'satu' ? [q.vp] : [q.vl, q.vr];
  const g = q.kind === 'dua' && guess.length === 2 && guess[0]!.x > guess[1]!.x ? [guess[1]!, guess[0]!] : guess;
  const errors = target.map((p, i) => (g[i] ? Math.round(dist(p, g[i])) : Infinity));
  return { ok: errors.every((e) => e <= TOLERANCE[level]), errors };
}
