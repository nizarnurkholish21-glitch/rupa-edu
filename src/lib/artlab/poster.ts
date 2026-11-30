import type { RGB } from './paint';

const lum = (c: RGB) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
/** Rasio kontras WCAG (1–21). Teks biasa minimal 4,5; teks besar minimal 3. */
export function contrast(a: RGB, b: RGB): number { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); }

export const POSTER_COLORS: { name: string; c: RGB }[] = [
  { name: 'Putih gading', c: [248, 244, 234] }, { name: 'Hitam', c: [28, 28, 30] }, { name: 'Indigo', c: [32, 50, 110] },
  { name: 'Kunyit', c: [240, 180, 40] }, { name: 'Terakota', c: [190, 85, 55] }, { name: 'Hijau daun', c: [60, 120, 70] },
  { name: 'Merah muda', c: [240, 170, 180] }, { name: 'Abu muda', c: [200, 200, 200] },
];
export const FONTS = [
  { id: 'serif', name: 'Serif (berkait)', css: 'var(--font-display), Georgia, serif' },
  { id: 'sans', name: 'Sans-serif (tanpa kait)', css: 'var(--font-sans), Arial, sans-serif' },
  { id: 'mono', name: 'Monospace', css: 'ui-monospace, Menlo, monospace' },
  { id: 'dekor', name: 'Dekoratif (tebal miring)', css: 'Impact, "Arial Black", sans-serif' },
] as const;
export type FontId = (typeof FONTS)[number]['id'];

export interface Poster { title: string; sub: string; body: string; titleSize: number; subSize: number; bodySize: number; titleFont: FontId; bodyFont: FontId; bg: number; fg: number; accent: number; align: 'kiri' | 'tengah'; margin: number }

/** Periksa prinsip dasar tata letak poster. */
export function gradePoster(p: Poster): { ok: boolean; label: string; tip: string }[] {
  const bg = POSTER_COLORS[p.bg]!.c, fg = POSTER_COLORS[p.fg]!.c, ac = POSTER_COLORS[p.accent]!.c;
  const cBody = contrast(bg, fg), cTitle = contrast(bg, ac);
  const words = p.title.trim().split(/\s+/).filter(Boolean).length;
  return [
    { ok: p.titleSize >= p.bodySize * 2.5, label: 'Hierarki: judul jauh lebih besar dari isi', tip: `Judul ${p.titleSize} px dan isi ${p.bodySize} px. Buat judul minimal 2,5× ukuran isi agar mata langsung menangkapnya.` },
    { ok: p.subSize > p.bodySize && p.subSize < p.titleSize, label: 'Subjudul di antara judul dan isi', tip: 'Ukuran subjudul sebaiknya lebih kecil dari judul tetapi lebih besar dari isi (tiga tingkat yang jelas).' },
    { ok: cBody >= 4.5, label: `Kontras isi terbaca (${cBody.toFixed(1)} : 1)`, tip: 'Teks isi butuh kontras minimal 4,5 : 1 dengan latar. Ganti warna latar atau teks.' },
    { ok: cTitle >= 3, label: `Kontras judul (${cTitle.toFixed(1)} : 1)`, tip: 'Judul besar butuh kontras minimal 3 : 1.' },
    { ok: p.margin >= 24, label: 'Ruang tepi (margin) cukup', tip: 'Beri jarak tepi minimal 24 px agar poster tidak terasa sesak.' },
    { ok: words >= 1 && words <= 6, label: 'Judul singkat (1–6 kata)', tip: 'Poster dibaca sekilas. Persingkat judul, pindahkan keterangan ke isi.' },
  ];
}
