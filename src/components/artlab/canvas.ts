'use client';
/** Titik pointer → koordinat piksel kanvas (memperhitungkan skala CSS). */
export function canvasPoint(c: HTMLCanvasElement, e: { clientX: number; clientY: number }) {
  const r = c.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
}
/** Panggil `stamp` di sepanjang garis a→b dengan jarak langkah `step`. */
export function along(a: { x: number; y: number }, b: { x: number; y: number }, step: number, stamp: (x: number, y: number) => void) {
  const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(d / step));
  for (let i = 0; i <= n; i++) stamp(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n);
}
/** Lingkaran berisi pada masker biner w×h. */
export function disc(mask: Uint8Array, w: number, h: number, cx: number, cy: number, r: number, v = 1) {
  for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(h - 1, Math.ceil(cy + r)); y++)
    for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(w - 1, Math.ceil(cx + r)); x++)
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) mask[y * w + x] = v;
}
export function download(c: HTMLCanvasElement, name: string) {
  const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = name; a.click();
}
