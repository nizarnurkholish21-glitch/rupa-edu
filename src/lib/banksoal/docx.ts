import 'server-only';
import { AlignmentType, ImageRun, PageBreak, Paragraph, Table, TableCell, TableRow, TextRun, WidthType, BorderStyle } from 'docx';
import { Resvg } from '@resvg/resvg-js';
import path from 'node:path';
import { grid, landscape, pack, para, portrait } from '../administrasi/docx';
import { BENTUK, KESUKARAN, KOMPETENSI, type BabSoal, type Butir } from './schema';

/** Identitas yang dicetak. Versi umum (template RUPA) boleh kosong dan diisi guru. */
export interface Identitas { sekolah: string; penyusun: string; nip: string; semester: string; tahun: string }
export const IDENTITAS_KOSONG: Identitas = { sekolah: '..............................', penyusun: '..............................', nip: '..............................', semester: '....', tahun: '..../....' };

const L = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const line = { style: BorderStyle.SINGLE, size: 4, color: '808080' };
const lk = (b: Butir) => `LK ${b.level} (${b.kognitif})`;

/** SVG → PNG (resvg, tanpa jaringan). */
export function svgPng(svg: string, lebarPx = 1400): { data: Uint8Array; w: number; h: number } {
  const dir = path.join(process.cwd(), 'src/lib/banksoal/font');
  const r = new Resvg(svg, { fitTo: { mode: 'width', value: lebarPx }, background: 'white', font: { loadSystemFonts: false, fontFiles: [path.join(dir, 'DejaVuSans.ttf'), path.join(dir, 'DejaVuSans-Bold.ttf')], defaultFontFamily: 'DejaVu Sans' } }).render();
  return { data: new Uint8Array(r.asPng()), w: r.width, h: r.height };
}

function gambarPara(g: { svg: string; keterangan: string; lebar_cm: number }, nomor: number) {
  const png = svgPng(g.svg);
  const wPx = Math.round((g.lebar_cm / 2.54) * 96), hPx = Math.round((wPx * png.h) / png.w);
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: 'png', data: png.data, transformation: { width: wPx, height: hPx } })], spacing: { after: 40 } }),
    ...para(`Gambar ${nomor}. ${g.keterangan}`, { italics: true, size: 18, align: AlignmentType.CENTER, after: 120 }),
  ];
}

const sel = (t: string, o: { bold?: boolean; w?: number } = {}) => new TableCell({
  children: para(t, { size: 20, bold: o.bold, after: 0 }), width: o.w ? { size: o.w, type: WidthType.PERCENTAGE } : undefined,
  borders: { top: line, bottom: line, left: line, right: line }, margins: { top: 40, bottom: 40, left: 80, right: 80 },
});

function header(d: BabSoal, id: Identitas, judulDok: string) {
  const per = Object.entries(d.soal.reduce<Record<string, number>>((a, b) => { a[b.bentuk] = (a[b.bentuk] ?? 0) + 1; return a; }, {}))
    .map(([k, v]) => `${BENTUK[k as keyof typeof BENTUK]}: ${v}`).join('; ');
  const rows: [string, string][] = [
    ['Nama Sekolah', id.sekolah], ['Mata Pelajaran', 'Seni Rupa'], ['Kurikulum', 'Kurikulum Merdeka (CP: Keputusan BSKAP 046/H/KR/2025)'],
    ['Fase / Kelas / Semester', `Fase ${d.fase} / ${d.kelas} / ${id.semester}`], ['Bab', `${d.bab.nomor} ${d.bab.judul}`],
    ['Sumber', `${d.buku.judul} (${d.buku.penerbit}, ${d.buku.tahun}), hlm. ${d.bab.halaman.join('–')}`],
    ['Alokasi Waktu', `${d.alokasi_menit} menit`], ['Jumlah Soal', `${per} (Total ${d.soal.length} soal)`], ['Penyusun', id.penyusun],
  ];
  return [
    ...para(judulDok, { bold: true, size: 26, align: AlignmentType.CENTER, after: 120 }),
    new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: { top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } },
      rows: rows.map(([k, v]) => new TableRow({ children: [new TableCell({ width: { size: 25, type: WidthType.PERCENTAGE }, children: para(k, { size: 21, after: 0 }) }), new TableCell({ children: para(`: ${v}`, { size: 21, after: 0 }) })] })) }),
    new Paragraph({ text: '', spacing: { after: 120 } }),
  ];
}

/** Kisi-kisi guru: lengkap dengan CP/TP, kesukaran, kompetensi, dan halaman sumber. */
export async function kisiGuruDoc(d: BabSoal, id = IDENTITAS_KOSONG) {
  const cpTeks = d.cp.elemen.map((e) => `${e.nama}: ${e.teks}`).join('\n');
  const rows = d.soal.map((b, i) => [String(i + 1), `TP ${b.tp}: ${d.tp[b.tp - 1]!.teks}`, b.materi, `${d.kelas} / ${id.semester}`, b.indikator, lk(b), BENTUK[b.bentuk], KESUKARAN[b.kesukaran], KOMPETENSI[b.kompetensi], `hlm. ${b.sumber_halaman.join(', ')}`, String(i + 1)]);
  return pack(`Kisi-kisi guru ${d.bab.judul}`, [landscape([
    ...header(d, id, 'KISI-KISI SOAL HOTS (GURU)'),
    ...para(`Capaian Pembelajaran (${d.cp.sumber}):`, { bold: true, size: 20, after: 20 }), ...para(cpTeks, { size: 20, after: 120 }),
    grid(['No', 'Tujuan Pembelajaran', 'Materi', 'Kelas/Smt', 'Indikator Soal', 'Level Kognitif', 'Bentuk', 'Kesukaran', 'Kompetensi', 'Sumber', 'No Soal'], rows, [4, 15, 10, 6, 22, 7, 8, 8, 9, 6, 5], [0, 3, 5, 6, 7, 8, 9, 10]),
    ...para(`\nKeterangan: LK 1 = Pengetahuan & Pemahaman (C2); LK 2 = Aplikasi (C3); LK 3 = Penalaran (C4–C6).${d.catatan_penyesuaian ? `\nPenyesuaian fase: ${d.catatan_penyesuaian}` : ''}`, { size: 18 }),
  ])]);
}

/** Kisi-kisi siswa (tanpa kunci, kesukaran, kompetensi). */
export async function kisiSiswaDoc(d: BabSoal, id = IDENTITAS_KOSONG) {
  const rows = d.soal.map((b, i) => [String(i + 1), `TP: ${d.tp[b.tp - 1]!.teks}`, b.materi, b.indikator, lk(b), BENTUK[b.bentuk], String(i + 1)]);
  return pack(`Kisi-kisi siswa ${d.bab.judul}`, [landscape([...header(d, id, 'KISI-KISI SOAL'), grid(['No', 'Tujuan Pembelajaran', 'Materi', 'Indikator Soal', 'Level Kognitif', 'Bentuk Soal', 'No Soal'], rows, [5, 25, 14, 33, 9, 9, 5], [0, 4, 5, 6])])]);
}

function stimulusBlok(b: Butir, nomorGambar: { n: number }) {
  const out: (Paragraph | Table)[] = [];
  if (b.stimulus.teks) out.push(...para(b.stimulus.teks, { size: 22, after: 80 }));
  for (const g of b.stimulus.gambar) out.push(...gambarPara(g, ++nomorGambar.n));
  if (b.stimulus.tabel) {
    const t = b.stimulus.tabel;
    if (t.judul) out.push(...para(t.judul, { italics: true, size: 20, align: AlignmentType.CENTER, after: 40 }));
    out.push(grid(t.kepala, t.baris), new Paragraph({ text: '', spacing: { after: 80 } }));
  }
  return out;
}

/** Naskah soal untuk peserta didik. */
export async function naskahDoc(d: BabSoal, id = IDENTITAS_KOSONG) {
  const ch: (Paragraph | Table)[] = [...header(d, id, `SOAL SENI RUPA · BAB ${d.bab.nomor} ${d.bab.judul.toUpperCase()}`),
    ...para('Nama: ..............................   Kelas: ..........   Nomor absen: ......', { size: 22, after: 120 }),
    ...para('Petunjuk: Bacalah setiap stimulus dengan cermat sebelum menjawab. Ikuti perintah pada setiap soal.', { italics: true, size: 21, after: 160 })];
  const g = { n: 0 };
  for (const [i, b] of d.soal.entries()) {
    ch.push(new Paragraph({ keepNext: true, children: [new TextRun({ text: `${i + 1}. `, bold: true }), new TextRun({ text: `(${BENTUK[b.bentuk]})`, italics: true, size: 18 })], spacing: { before: 160, after: 40 } }));
    ch.push(...stimulusBlok(b, g), ...para(b.pertanyaan, { size: 22, after: 60 }));
    if (b.bentuk === 'pg' || b.bentuk === 'pgk') b.opsi.forEach((o, j) => ch.push(...para(`${b.bentuk === 'pgk' ? '☐' : `${L[j]}.`} ${o}`, { size: 22, after: 20 })));
    if (b.bentuk === 'jodoh') ch.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: Array.from({ length: Math.max(b.kiri.length, b.kanan.length) }, (_, j) => new TableRow({ children: [sel(b.kiri[j] ? `${j + 1}. ${b.kiri[j]}` : '', { w: 45 }), sel(b.kiri[j] ? '….' : '', { w: 10 }), sel(b.kanan[j] ? `${L[j]}. ${b.kanan[j]}` : '', { w: 45 })] })) }));
    if (b.bentuk === 'urut') { b.langkah.forEach((s, j) => ch.push(...para(`(${L[j]}) ${s}`, { size: 22, after: 20 }))); ch.push(...para(`Urutan yang benar: ${b.langkah.map(() => '……').join('  →  ')}`, { size: 22, after: 40 })); }
    if (b.bentuk === 'uraian') ch.push(...para('..................................................................................................................................\n..................................................................................................................................\n..................................................................................................................................', { size: 22 }));
  }
  return pack(`Soal ${d.bab.judul}`, [portrait(ch)]);
}

export function kunciTeks(b: Butir): string {
  switch (b.bentuk) {
    case 'pg': return `${L[b.kunci]}. ${b.opsi[b.kunci]}`;
    case 'pgk': return b.kunci.map((k) => `${L[k]}. ${b.opsi[k]}`).join('; ');
    case 'jodoh': return b.kunci.map((k, j) => `${j + 1} – ${L[k]} (${b.kiri[j]} → ${b.kanan[k]})`).join('; ');
    case 'urut': return b.kunci.map((k) => `(${L[k]})`).join(' → ');
    case 'uraian': return 'Lihat pedoman penskoran.';
  }
}

/** Kunci jawaban & pembahasan untuk guru. */
export async function kunciDoc(d: BabSoal, id = IDENTITAS_KOSONG) {
  const ch: (Paragraph | Table)[] = [...header(d, id, 'KUNCI JAWABAN DAN PEMBAHASAN'),
    ...para('Khusus guru. Setiap butir menyebut halaman buku sumber agar dapat diperiksa.', { italics: true, size: 20, after: 160 })];
  for (const [i, b] of d.soal.entries()) {
    ch.push(...para(`No. ${i + 1} — ${BENTUK[b.bentuk]} — ${lk(b)} — ${KESUKARAN[b.kesukaran]} — ${KOMPETENSI[b.kompetensi]} — skor ${b.skor} — sumber hlm. ${b.sumber_halaman.join(', ')}`, { bold: true, size: 21, after: 20 }));
    ch.push(...para(`Kunci: ${kunciTeks(b)}`, { size: 21, after: 20 }), ...para(`Pembahasan: ${b.pembahasan}`, { size: 21, after: 40 }));
    if (b.bentuk === 'uraian') ch.push(grid(['Kriteria', 'Skor'], b.pedoman.map((p) => [p.kriteria, String(p.skor)]), [85, 15], [1]));
    ch.push(new Paragraph({ text: '', spacing: { after: 100 } }));
  }
  return pack(`Kunci ${d.bab.judul}`, [portrait(ch)]);
}

export { PageBreak };
