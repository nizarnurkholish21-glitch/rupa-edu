/** Titik-titik cermin untuk menggambar simetris di bidang w×h dengan n sumbu (1 = tanpa cermin, 2 = kiri-kanan, 4, 8 = memancar). */
export function mirrored(x: number, y: number, w: number, h: number, n: 1 | 2 | 4 | 8): { x: number; y: number }[] {
  const cx = w / 2, cy = h / 2, dx = x - cx, dy = y - cy;
  if (n === 1) return [{ x, y }];
  if (n === 2) return [{ x, y }, { x: cx - dx, y }];
  const out: { x: number; y: number }[] = [];
  const k = n / 2;
  for (let i = 0; i < k; i++) {
    const a = (2 * Math.PI * i) / k, c = Math.cos(a), s = Math.sin(a);
    const rx = dx * c - dy * s, ry = dx * s + dy * c;
    out.push({ x: cx + rx, y: cy + ry }, { x: cx - rx, y: cy + ry });
  }
  return out;
}
