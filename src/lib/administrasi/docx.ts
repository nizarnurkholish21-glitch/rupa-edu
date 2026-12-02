import { AlignmentType, BorderStyle, Document, ImageRun, PageOrientation, Packer, Paragraph, Table, TableCell, TableRow, TextRun, VerticalAlign, WidthType, type ISectionOptions } from 'docx';
import JSZip from 'jszip';
import { mingguSemester, rekapBulan, tanggalID, type Kalender, type Minggu } from './kalender';
import { alokasi, type Perencanaan } from './perencanaan';
import type { CpRow, KelasRow } from './prompt';

/** Dokumen perencanaan Seni Rupa (Word). Kop & tanda tangan dari profil sekolah. Tanpa isi karangan: semua dari data. */
export interface Kop { nama: string; yayasan?: string | null; alamat?: string | null; kota?: string | null; kontak?: string | null; npsn?: string | null; kepala_nama?: string | null; kepala_nip?: string | null; logo?: { data: Uint8Array; type: 'png' | 'jpg' } | null }
export interface Bahan { kop: Kop; kelas: KelasRow & { guru_nama: string; guru_nip: string | null }; cp: CpRow | null; rencana: Perencanaan | null; kalender: Kalender | null; tanggal: string; rombel?: string }

const MAPEL = 'Seni Rupa';
const line = { style: BorderStyle.SINGLE, size: 4, color: '808080' };
const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const run = (text: string, o: { bold?: boolean; size?: number; italics?: boolean } = {}) => new TextRun({ text, bold: o.bold, size: o.size, italics: o.italics });
const para = (text: string, o: { bold?: boolean; size?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; after?: number; italics?: boolean } = {}) =>
  text.split('\n').map((t) => new Paragraph({ children: [run(t, o)], alignment: o.align, spacing: { after: o.after ?? 40 } }));
const cell = (text: string, o: { bold?: boolean; w?: number; shade?: boolean; center?: boolean; size?: number } = {}) => new TableCell({
  children: para(text, { bold: o.bold, size: o.size ?? 20, align: o.center ? AlignmentType.CENTER : undefined, after: 0 }),
  width: o.w ? { size: o.w, type: WidthType.PERCENTAGE } : undefined, verticalAlign: VerticalAlign.CENTER,
  shading: o.shade ? { fill: 'E7E6E6' } : undefined, borders: { top: line, bottom: line, left: line, right: line },
  margins: { top: 40, bottom: 40, left: 80, right: 80 },
});
function grid(head: string[], rows: string[][], widths?: number[], center: number[] = []) {
  return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [
    new TableRow({ tableHeader: true, children: head.map((h, i) => cell(h, { bold: true, shade: true, w: widths?.[i], center: true })) }),
    ...rows.map((r) => new TableRow({ children: r.map((c, i) => cell(c, { w: widths?.[i], center: center.includes(i) })) })),
  ] });
}

function kopBlock(k: Kop): (Paragraph | Table)[] {
  const text = [
    ...(k.yayasan ? para(k.yayasan.toUpperCase(), { bold: true, size: 22, align: AlignmentType.CENTER, after: 0 }) : []),
    ...para(k.nama.toUpperCase(), { bold: true, size: 30, align: AlignmentType.CENTER, after: 0 }),
    ...(k.npsn ? para(`NPSN ${k.npsn}`, { size: 18, align: AlignmentType.CENTER, after: 0 }) : []),
    ...(k.alamat ? para(k.alamat, { size: 18, align: AlignmentType.CENTER, after: 0 }) : []),
    ...(k.kontak ? para(k.kontak, { size: 18, align: AlignmentType.CENTER, after: 0 }) : []),
  ];
  const bottom = { style: BorderStyle.DOUBLE, size: 12, color: '000000' };
  const logo = k.logo ? new TableCell({ width: { size: 15, type: WidthType.PERCENTAGE }, verticalAlign: VerticalAlign.CENTER, borders: { top: none, left: none, right: none, bottom },
    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: k.logo.type, data: k.logo.data, transformation: { width: 72, height: 72 } })] })] }) : null;
  return [new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [new TableRow({ children: [
    ...(logo ? [logo] : []),
    new TableCell({ children: text, verticalAlign: VerticalAlign.CENTER, borders: { top: none, left: none, right: none, bottom } }),
    ...(logo ? [new TableCell({ width: { size: 15, type: WidthType.PERCENTAGE }, children: [new Paragraph('')], borders: { top: none, left: none, right: none, bottom } })] : []),
  ] })] }), new Paragraph({ text: '', spacing: { after: 120 } })];
}

function identitas(b: Bahan, extra: [string, string][] = []) {
  const k = b.kelas;
  const pairs: [string, string][] = [['Satuan pendidikan', b.kop.nama], ['Mata pelajaran', MAPEL], ['Fase / Kelas', `${k.fase} / ${b.rombel ?? `${k.tingkat} (${k.rombel.join(', ')})`}`], ['Tahun ajaran', k.tahun_ajaran],
    ['Alokasi waktu', `${k.jp_per_minggu} JP/minggu × ${k.menit_per_jp} menit`], ['Guru mata pelajaran', k.guru_nama], ...extra];
  return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: pairs.map(([a, v]) => new TableRow({ children: [
    new TableCell({ width: { size: 28, type: WidthType.PERCENTAGE }, children: para(a, { size: 20, after: 0 }), borders: { top: none, bottom: none, left: none, right: none } }),
    new TableCell({ children: para(`: ${v}`, { size: 20, after: 0 }), borders: { top: none, bottom: none, left: none, right: none } }),
  ] })) });
}

function ttd(b: Bahan) {
  const k = b.kop;
  const col = (rows: string[], bold: number) => new TableCell({ borders: { top: none, bottom: none, left: none, right: none }, children: rows.map((t, i) => new Paragraph({ alignment: AlignmentType.CENTER, children: [run(t, { bold: i === bold, size: 20 })], spacing: { after: 0 } })) });
  return [new Paragraph({ text: '', spacing: { after: 240 } }), new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [new TableRow({ children: [
    col(['Mengetahui,', 'Kepala Sekolah', '', '', '', k.kepala_nama || '..............................', k.kepala_nip ? `NIP/NIY ${k.kepala_nip}` : ''], 5),
    col([`${k.kota || '................'}, ${tanggalID(b.tanggal)}`, 'Guru Mata Pelajaran', '', '', '', b.kelas.guru_nama, b.kelas.guru_nip ? `NIP/NIY ${b.kelas.guru_nip}` : ''], 5),
  ] })] })];
}

const judul = (t: string, sub?: string) => [...para(t, { bold: true, size: 28, align: AlignmentType.CENTER, after: 0 }), ...(sub ? para(sub, { size: 22, align: AlignmentType.CENTER, after: 0 }) : []), new Paragraph({ text: '', spacing: { after: 160 } })];
const belum = (t: string) => para(`(${t})`, { italics: true, size: 20 });

async function pack(title: string, sections: ISectionOptions[]): Promise<Uint8Array> {
  const doc = new Document({ creator: 'RUPA EDU', title, styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } }, sections });
  return new Uint8Array(await Packer.toBuffer(doc));
}
const portrait = (children: ISectionOptions['children']): ISectionOptions => ({ properties: { page: { margin: { top: 1000, bottom: 1000, left: 1200, right: 1000 } } }, children });
const landscape = (children: ISectionOptions['children']): ISectionOptions => ({ properties: { page: { size: { orientation: PageOrientation.LANDSCAPE }, margin: { top: 900, bottom: 900, left: 900, right: 900 } } }, children });

const tpOf = (b: Bahan) => b.rencana?.tp ?? [];
const jpSem = (b: Bahan, s: number) => tpOf(b).filter((t) => t.semester === s).reduce((a, t) => a + t.jp, 0);
const weeks = (b: Bahan, s: number): Minggu[] => (b.kalender ? mingguSemester(b.kalender, s) : []);

export function cpTpDoc(b: Bahan) {
  const cp = b.cp;
  return pack('CP dan TP', [portrait([...kopBlock(b.kop), ...judul('CAPAIAN PEMBELAJARAN DAN TUJUAN PEMBELAJARAN'), identitas(b), new Paragraph(''),
    ...para('A. Capaian Pembelajaran', { bold: true }),
    ...(cp ? [...para(cp.capaian_umum, { size: 20 }), grid(['Elemen', 'Capaian Pembelajaran'], cp.elemen.map((e) => [e.nama, e.deskripsi]), [25, 75]), ...para(`Sumber: ${cp.sumber}${cp.halaman ? `, hlm. ${cp.halaman}` : ''}`, { italics: true, size: 18 })] : belum('CP resmi belum dimuat di RUPA EDU')),
    new Paragraph(''), ...para('B. Tujuan Pembelajaran', { bold: true }),
    ...(tpOf(b).length ? [grid(['Kode', 'Elemen', 'Tujuan Pembelajaran', 'Smt'], tpOf(b).map((t) => [t.kode, t.elemen.join(', '), t.tujuan, String(t.semester)]), [10, 22, 60, 8], [0, 3])] : belum('TP belum disusun')),
    ...ttd(b)])]);
}

export function atpDoc(b: Bahan) {
  return pack('ATP', [landscape([...kopBlock(b.kop), ...judul('ALUR TUJUAN PEMBELAJARAN (ATP)'), identitas(b), new Paragraph(''),
    ...(tpOf(b).length ? [grid(['No', 'Kode', 'Elemen', 'Tujuan Pembelajaran', 'Materi Pokok', 'Karya', 'JP', 'Smt'],
      tpOf(b).map((t, i) => [String(i + 1), t.kode, t.elemen.join(', '), t.tujuan, t.materi, t.karya || '–', String(t.jp), String(t.semester)]), [4, 7, 14, 33, 18, 14, 5, 5], [0, 1, 6, 7]),
      ...para(`Jumlah: semester 1 = ${jpSem(b, 1)} JP; semester 2 = ${jpSem(b, 2)} JP.`, { size: 20 })] : belum('TP belum disusun')),
    ...ttd(b)])]);
}

export function mingguEfektifDoc(b: Bahan) {
  const sec = [1, 2].flatMap((s) => {
    const r = rekapBulan(weeks(b, s));
    if (!r.length) return [];
    const ef = r.reduce((a, x) => a + x.efektif, 0);
    return [...para(`Semester ${s}`, { bold: true }), grid(['Bulan', 'Jumlah minggu', 'Minggu tidak efektif', 'Minggu efektif', 'Keterangan'],
      [...r.map((x) => [x.label, String(x.jumlah), String(x.tidakEfektif), String(x.efektif), x.keterangan.join('; ') || '–']), ['Jumlah', String(r.reduce((a, x) => a + x.jumlah, 0)), String(r.reduce((a, x) => a + x.tidakEfektif, 0)), String(ef), '']],
      [22, 13, 15, 13, 37], [1, 2, 3]), ...para(`Jam pelajaran efektif: ${ef} minggu × ${b.kelas.jp_per_minggu} JP = ${ef * b.kelas.jp_per_minggu} JP`, { size: 20 }), new Paragraph('')];
  });
  return pack('Rincian Minggu Efektif', [portrait([...kopBlock(b.kop), ...judul('RINCIAN MINGGU EFEKTIF'), identitas(b), new Paragraph(''), ...(sec.length ? sec : belum('kalender akademik belum dikonfirmasi')), ...ttd(b)])]);
}

export function protaDoc(b: Bahan) {
  const rows = [1, 2].flatMap((s) => {
    const ts = tpOf(b).filter((t) => t.semester === s);
    return ts.length ? [...ts.map((t) => [String(s), t.kode, t.tujuan, t.materi, String(t.jp)]), ['', '', `Jumlah semester ${s}`, '', String(jpSem(b, s))]] : [];
  });
  const cap = [1, 2].map((s) => { const n = weeks(b, s).filter((w) => w.efektif).length; return n ? `semester ${s}: ${n} minggu efektif = ${n * b.kelas.jp_per_minggu} JP tersedia, terpakai ${jpSem(b, s)} JP` : ''; }).filter(Boolean);
  return pack('Program Tahunan', [portrait([...kopBlock(b.kop), ...judul('PROGRAM TAHUNAN (PROTA)'), identitas(b), new Paragraph(''),
    ...(rows.length ? [grid(['Smt', 'Kode', 'Tujuan Pembelajaran', 'Materi Pokok', 'JP'], rows, [7, 9, 50, 26, 8], [0, 1, 4])] : belum('TP belum disusun')),
    ...(cap.length ? para(`Ketersediaan waktu: ${cap.join('; ')}.`, { size: 20 }) : []), ...ttd(b)])]);
}

export function promesDoc(b: Bahan, semester: number) {
  const ws = weeks(b, semester);
  const ts = tpOf(b).map((t, i) => ({ t, i })).filter((x) => x.t.semester === semester);
  if (!ws.length || !ts.length) return pack(`Promes Semester ${semester}`, [landscape([...kopBlock(b.kop), ...judul(`PROGRAM SEMESTER (PROMES) — SEMESTER ${semester}`), identitas(b), new Paragraph(''), ...belum(!ws.length ? 'kalender akademik belum dikonfirmasi' : 'TP semester ini belum disusun'), ...ttd(b)])]);
  const a = alokasi(tpOf(b), ws, b.kelas.jp_per_minggu, semester);
  const months = rekapBulan(ws);
  const small = (t: string, o: { bold?: boolean; shade?: boolean; fill?: string } = {}) => new TableCell({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run(t, { bold: o.bold, size: 16 })] })],
    shading: o.fill ? { fill: o.fill } : o.shade ? { fill: 'E7E6E6' } : undefined, borders: { top: line, bottom: line, left: line, right: line }, verticalAlign: VerticalAlign.CENTER, margins: { left: 20, right: 20 } });
  const head1 = new TableRow({ tableHeader: true, children: [
    new TableCell({ rowSpan: 2, width: { size: 6, type: WidthType.PERCENTAGE }, children: para('Kode', { bold: true, size: 18, align: AlignmentType.CENTER }), shading: { fill: 'E7E6E6' }, borders: { top: line, bottom: line, left: line, right: line }, verticalAlign: VerticalAlign.CENTER }),
    new TableCell({ rowSpan: 2, width: { size: 30, type: WidthType.PERCENTAGE }, children: para('Tujuan Pembelajaran', { bold: true, size: 18, align: AlignmentType.CENTER }), shading: { fill: 'E7E6E6' }, borders: { top: line, bottom: line, left: line, right: line }, verticalAlign: VerticalAlign.CENTER }),
    new TableCell({ rowSpan: 2, children: para('JP', { bold: true, size: 18, align: AlignmentType.CENTER }), shading: { fill: 'E7E6E6' }, borders: { top: line, bottom: line, left: line, right: line }, verticalAlign: VerticalAlign.CENTER }),
    ...months.map((m) => new TableCell({ columnSpan: m.jumlah, children: para(m.label.split(' ')[0]!, { bold: true, size: 16, align: AlignmentType.CENTER, after: 0 }), shading: { fill: 'E7E6E6' }, borders: { top: line, bottom: line, left: line, right: line } })),
  ] });
  const head2 = new TableRow({ tableHeader: true, children: ws.map((w) => small(String(w.ke), { bold: true, shade: true })) });
  const body = ts.map(({ t, i }) => new TableRow({ children: [cell(t.kode, { size: 16, center: true, w: 6 }), cell(t.tujuan, { size: 16 }), cell(String(t.jp), { size: 16, center: true }),
    ...ws.map((w) => { const v = a.grid.get(i)?.get(w.senin); return w.efektif ? small(v ? String(v) : '') : small('', { fill: 'BFBFBF' }); })] }));
  const ket = new TableRow({ children: [new TableCell({ columnSpan: 3, children: para('Keterangan minggu tidak efektif', { size: 16, italics: true }), borders: { top: line, bottom: line, left: line, right: line } }),
    ...ws.map((w) => small(w.efektif ? '' : '×', { fill: w.efektif ? undefined : 'BFBFBF' }))] });
  const nonEf = ws.filter((w) => !w.efektif);
  return pack(`Promes Semester ${semester}`, [landscape([...kopBlock(b.kop), ...judul(`PROGRAM SEMESTER (PROMES) — SEMESTER ${semester}`), identitas(b, [['Semester', String(semester)]]), new Paragraph(''),
    new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [head1, head2, ...body, ket] }),
    ...para(`Minggu efektif: ${ws.filter((w) => w.efektif).length} (${a.tersedia} JP). Terpakai ${a.terpakai} JP; cadangan ${Math.max(0, a.sisa)} JP untuk asesmen sumatif, remedial, dan pengayaan.${a.lebih ? ` PERHATIAN: ${a.lebih} JP tidak muat di minggu efektif — kurangi JP TP atau periksa kalender.` : ''}`, { size: 18 }),
    ...(nonEf.length ? para(`Minggu tidak efektif: ${nonEf.map((w) => `${tanggalID(w.senin)} (${w.keterangan.join(', ') || 'dikoreksi'})`).join('; ')}.`, { size: 16 }) : []),
    ...ttd(b)])]);
}

export function silabusDoc(b: Bahan) {
  return pack('Silabus', [landscape([...kopBlock(b.kop), ...judul('SILABUS'), identitas(b), new Paragraph(''),
    ...(b.cp ? para(`Capaian Pembelajaran Fase ${b.cp.fase}: ${b.cp.capaian_umum}`, { size: 18 }) : belum('CP resmi belum dimuat')),
    new Paragraph(''),
    ...(tpOf(b).length ? [grid(['Kode', 'Tujuan Pembelajaran', 'Materi Pokok', 'Kegiatan Pembelajaran', 'Asesmen', 'JP', 'Sumber Belajar'],
      tpOf(b).map((t) => [t.kode, t.tujuan, t.materi, t.kegiatan || '–', t.asesmen || '–', String(t.jp), t.sumber || '–']), [6, 22, 14, 26, 14, 4, 14], [0, 5])] : belum('TP belum disusun')),
    ...ttd(b)])]);
}

export const DOKUMEN = [
  { kode: 'cp-tp', nama: 'CP dan TP', buat: cpTpDoc },
  { kode: 'atp', nama: 'Alur Tujuan Pembelajaran (ATP)', buat: atpDoc },
  { kode: 'minggu-efektif', nama: 'Rincian Minggu Efektif', buat: mingguEfektifDoc },
  { kode: 'prota', nama: 'Program Tahunan (Prota)', buat: protaDoc },
  { kode: 'promes-1', nama: 'Program Semester 1 (Promes)', buat: (b: Bahan) => promesDoc(b, 1) },
  { kode: 'promes-2', nama: 'Program Semester 2 (Promes)', buat: (b: Bahan) => promesDoc(b, 2) },
  { kode: 'silabus', nama: 'Silabus', buat: silabusDoc },
] as const;

export const namaBerkas = (nama: string, b: Bahan) => `${nama} Seni Rupa ${b.rombel ?? b.kelas.tingkat} ${b.kelas.tahun_ajaran.replace('/', '-')}.docx`.replace(/[\\/:*?"<>|()]/g, '').replace(/\s+/g, ' ');

/** Semua dokumen dalam satu .zip; perRombel = satu set untuk setiap rombel (nama kelas di identitas). */
export async function semuaZip(b: Bahan, perRombel: boolean): Promise<Uint8Array> {
  const zip = new JSZip();
  const sets = perRombel ? b.kelas.rombel.map((r) => ({ ...b, rombel: r })) : [b];
  for (const s of sets) {
    const dir = perRombel ? zip.folder(s.rombel!)! : zip;
    for (const d of DOKUMEN) dir.file(namaBerkas(d.nama, s), await d.buat(s));
  }
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
