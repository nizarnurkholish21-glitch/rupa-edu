// Menyusun potongan teks pdf.js menjadi baris. Murni (tanpa pdf.js) agar bisa diuji dan dipakai sama persis
// di browser (unggah) maupun di skrip uji.

export interface PdfTextItem { str: string; transform: number[] }

/**
 * Potongan dengan posisi vertikal hampir sama (<3pt) dianggap satu baris, diurutkan kiri→kanan, baris atas→bawah.
 * Banyak buku memuat teks "berlapis" (bayangan/outline): potongan yang sama persis di posisi hampir sama
 * (selisih <4pt) dibuang agar tidak terbaca "Analisis Analisis".
 */
export function itemsToText(items: PdfTextItem[]): string {
  const lines: { y: number; parts: { x: number; y: number; s: string }[] }[] = [];
  for (const raw of items) {
    if (typeof raw.str !== 'string' || !raw.str.trim()) continue;
    const x = raw.transform[4] ?? 0, y = raw.transform[5] ?? 0;
    const s = raw.str;
    const line = lines.find((l) => Math.abs(l.y - y) < 3);
    if (line) {
      if (line.parts.some((p) => p.s.trim() === s.trim() && Math.abs(p.x - x) < 4 && Math.abs(p.y - y) < 4)) continue;
      line.parts.push({ x, y, s });
    } else lines.push({ y, parts: [{ x, y, s }] });
  }
  lines.sort((a, b) => b.y - a.y);
  return lines.map((l) => l.parts.sort((a, b) => a.x - b.x).map((p) => p.s).join(' ').replace(/\s+/g, ' ').trim()).join('\n');
}
