import type { Plan } from './types';

export interface BookPage { page_index: number; printed_label: string | null; content: string }
export interface BookTexts { bab: string; halamanBab: string; pertemuan: Record<number, { teks: string; halaman: string }> }

const SUB = /^([A-H])\.\s+([A-Z0-9][^.?!]{2,90})$/;
const SKIP = /^(Tujuan|Kata Kunci|Peta Konsep|Rangkuman|Refleksi|Asesmen|Latihan)/i;
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
const label = (p: BookPage) => p.printed_label ?? String(p.page_index + 1);

/** Letak halaman awal setiap subbab (A., B., C., …), dengan aturan yang sama seperti penyusun kerangka. */
export function subbabStarts(pages: BookPage[]): { title: string; page_index: number }[] {
  const out: { title: string; page_index: number }[] = []; let next = 0;
  for (const p of pages) for (const raw of p.content.split('\n')) {
    const m = raw.trim().match(SUB);
    if (!m || m[1]!.charCodeAt(0) - 65 !== next) continue;
    const title = m[2]!.replace(/\s+/g, ' ').trim();
    if (SKIP.test(title)) continue;
    out.push({ title, page_index: p.page_index }); next++;
  }
  return out;
}

function join(pages: BookPage[], cap: number): string {
  let s = '';
  for (const p of pages) {
    const chunk = `[hlm. ${label(p)}]\n${p.content.trim()}\n\n`;
    if (s.length + chunk.length > cap) { s += `[… teks dipotong; lanjutan di buku mulai hlm. ${label(p)}]`; break; }
    s += chunk;
  }
  return s.trim();
}
const span = (ps: BookPage[]) => (ps.length ? `${label(ps[0]!)}–${label(ps[ps.length - 1]!)}` : '');

/**
 * Teks bab untuk paket Claude: seluruh bab (dibatasi) dan potongan per pertemuan materi.
 * Pertemuan dipetakan ke subbab lewat judulnya (kerangka RUPA menulis nama subbab di judul pertemuan).
 */
export function bookTexts(pages: BookPage[], plan: Plan, capBab = 150_000, capPertemuan = 45_000): BookTexts {
  const sorted = [...pages].sort((a, b) => a.page_index - b.page_index);
  const starts = subbabStarts(sorted);
  const ranges = starts.map((s, i) => {
    const end = i + 1 < starts.length ? starts[i + 1]!.page_index : sorted[sorted.length - 1]?.page_index ?? s.page_index;
    return { title: norm(s.title), from: s.page_index, to: end };
  });
  const pertemuan: BookTexts['pertemuan'] = {};
  plan.pertemuan.forEach((m, i) => {
    const j = norm(m.judul);
    const hit = ranges.filter((r) => j.includes(r.title));
    if (!hit.length) return;
    const from = Math.min(...hit.map((r) => r.from)), to = Math.max(...hit.map((r) => r.to));
    const ps = sorted.filter((p) => p.page_index >= from && p.page_index <= to);
    pertemuan[i] = { teks: join(ps, capPertemuan), halaman: span(ps) };
  });
  return { bab: join(sorted, capBab), halamanBab: span(sorted), pertemuan };
}
