/** Elips pada silinder: makin jauh dari garis mata (horizon), makin bulat; tepat di garis mata menjadi garis lurus. */
export function ellipseRatio(dy: number, dist = 320): number {
  return Math.min(1, Math.abs(dy) / Math.hypot(dy, dist));
}
