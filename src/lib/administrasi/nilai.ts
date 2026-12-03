import { AlignmentType, Paragraph, Table, TableCell, TableRow, TextRun, VerticalAlign, WidthType, BorderStyle } from 'docx';
import { ATT_SHORT, ATT_STATUS, recap, type AttRecord, type AttSession } from '../lms/attendance';
import { belum, identitas, judul, kopBlock, pack, para, ttd, type Bahan } from './docx';
import { PageOrientation, type ISectionOptions } from 'docx';
import { tanggalID } from './kalender';

/**
 * Daftar Nilai dan Daftar Hadir per rombel. Sumber nilai: tugas & kuis di kelas RUPA yang ditautkan ke rombel,
 * dan berkas CSV "Export Entire Gradebook" dari Canvas. Hanya nama dan angka yang disimpan dari CSV Canvas
 * (ID, SIS ID, login, dan email dibuang).
 */
export interface Kolom { judul: string; maks: number | null }
export interface NilaiSiswa { nama: string; nilai: (number | null)[] }
export interface ImporCanvas { id: string; rombel: string; nama_berkas: string; diunggah: string; kolom: Kolom[]; siswa: NilaiSiswa[] }
export interface Matriks { kolom: Kolom[]; siswa: NilaiSiswa[] }

/** Pisahkan CSV (koma atau titik koma), menghormati tanda kutip dan baris baru di dalam kutip. */
export function splitCsv(text: string): string[][] {
  const t = text.replace(/^﻿/, '');
  const first = t.split(/\r?\n/, 1)[0] ?? '';
  const sep = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = []; let row: string[] = []; let cur = ''; let q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!;
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; continue; }
    if (c === '"') q = true;
    else if (c === sep) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

const META = /^(student|siswa|id|sis user id|sis login id|integration id|section|root account|login id)$/i;
const RINGKAS = /(current|unposted|final|override) (score|grade|points)/i;
const angka = (v: string) => { const s = v.trim().replace(',', '.'); if (!s || /^(ex|-|n\/a)$/i.test(s)) return null; const n = Number(s); return Number.isFinite(n) ? n : null; };

/** Baca CSV gradebook Canvas. Kolom tugas dikenali dari akhiran "(angka)"; "Final Score" dipakai sebagai nilai akhir Canvas. */
export function parseCanvasCsv(text: string, rombel: string, namaBerkas: string): { ok: ImporCanvas } | { error: string } {
  const rows = splitCsv(text);
  if (rows.length < 2) return { error: 'Berkas CSV kosong.' };
  const head = rows[0]!.map((h) => h.trim());
  const iNama = head.findIndex((h) => /^(student|siswa|nama)$/i.test(h));
  if (iNama < 0) return { error: 'Kolom "Student" tidak ditemukan. Gunakan Canvas → Grades → Export → Export Entire Gradebook.' };
  const tugas = head.map((h, i) => ({ h, i })).filter(({ h, i }) => i !== iNama && !META.test(h) && (/\(\d+\)\s*$/.test(h) || /^final score$/i.test(h)) && !(RINGKAS.test(h) && !/^final score$/i.test(h)));
  if (!tugas.length) return { error: 'Tidak ada kolom tugas di CSV ini.' };
  if (tugas.length > 80) return { error: 'Terlalu banyak kolom (maks. 80). Ekspor per modul/kategori dari Canvas.' };
  const poin = rows.find((r) => /points possible/i.test(r[iNama] ?? '') || r.some((x) => /^\s*points possible\s*$/i.test(x)));
  const kolom = tugas.map(({ h, i }) => ({ judul: /^final score$/i.test(h) ? 'Nilai akhir Canvas (%)' : h.replace(/\s*\(\d+\)\s*$/, '').slice(0, 80), maks: /^final score$/i.test(h) ? 100 : poin ? angka(poin[i] ?? '') : null }));
  const siswa = rows.slice(1)
    .filter((r) => r !== poin && (r[iNama] ?? '').trim() && !/points possible|muted|test student|siswa uji/i.test(r[iNama] ?? '') && !/^student,\s*test$/i.test((r[iNama] ?? '').trim()))
    .map((r) => ({ nama: (r[iNama] ?? '').trim().slice(0, 120), nilai: tugas.map(({ i }) => angka(r[i] ?? '')) }));
  if (!siswa.length) return { error: 'Tidak ada baris siswa di CSV ini.' };
  if (siswa.length > 300) return { error: 'Terlalu banyak siswa (maks. 300) untuk satu rombel.' };
  return { ok: { id: crypto.randomUUID(), rombel, nama_berkas: namaBerkas.slice(0, 120), diunggah: new Date().toISOString(), kolom, siswa } };
}

export function readImpor(v: unknown): ImporCanvas[] {
  return Array.isArray(v) ? (v.filter((x) => x && typeof x === 'object' && Array.isArray((x as ImporCanvas).siswa)) as ImporCanvas[]) : [];
}

/** Nama dibandingkan tanpa huruf besar, tanda baca, dan urutan "Belakang, Depan" khas Canvas. */
export const kunciNama = (n: string) => {
  const t = n.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
  const parts = t.includes(',') ? t.split(',').reverse().join(' ') : t;
  return parts.replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean).sort().join(' ');
};

/** Gabungkan beberapa matriks berdasarkan nama siswa. Siswa yang hanya ada di satu sumber tetap dicantumkan. */
export function gabung(...ms: Matriks[]): Matriks & { hanyaSebagian: string[] } {
  const kolom = ms.flatMap((m) => m.kolom);
  const map = new Map<string, NilaiSiswa>();
  let off = 0;
  for (const m of ms) {
    for (const s of m.siswa) {
      const k = kunciNama(s.nama);
      const cur = map.get(k) ?? { nama: s.nama, nilai: Array(kolom.length).fill(null) };
      s.nilai.forEach((v, i) => { cur.nilai[off + i] = v; });
      map.set(k, cur);
    }
    off += m.kolom.length;
  }
  const siswa = [...map.values()].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  const hanyaSebagian = ms.length > 1 ? siswa.filter((s) => { let o = 0; return ms.some((m) => { const ada = s.nilai.slice(o, o + m.kolom.length).some((v) => v !== null); o += m.kolom.length; return !ada && m.siswa.length > 0; }); }).map((s) => s.nama) : [];
  return { kolom, siswa, hanyaSebagian };
}

/** Rata-rata persen dari kolom yang punya nilai dan skor maksimal. */
export function rataPersen(kolom: Kolom[], nilai: (number | null)[]): number | null {
  const xs = nilai.map((v, i) => (v !== null && kolom[i]?.maks ? (v / kolom[i]!.maks!) * 100 : null)).filter((v): v is number => v !== null);
  return xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null;
}

// ---------------------------------------------------------------- Word
const line = { style: BorderStyle.SINGLE, size: 4, color: '808080' };
const c = (t: string, o: { bold?: boolean; shade?: boolean; center?: boolean; size?: number; w?: number } = {}) => new TableCell({
  children: [new Paragraph({ alignment: o.center ? AlignmentType.CENTER : undefined, spacing: { after: 0 }, children: [new TextRun({ text: t, bold: o.bold, size: o.size ?? 16 })] })],
  shading: o.shade ? { fill: 'E7E6E6' } : undefined, verticalAlign: VerticalAlign.CENTER, borders: { top: line, bottom: line, left: line, right: line },
  margins: { top: 20, bottom: 20, left: 40, right: 40 }, width: o.w ? { size: o.w, type: WidthType.PERCENTAGE } : undefined,
});
const lebar = (children: ISectionOptions['children']): ISectionOptions => ({ properties: { page: { size: { orientation: PageOrientation.LANDSCAPE }, margin: { top: 800, bottom: 800, left: 700, right: 700 } } }, children });
const fmt = (v: number | null) => (v === null ? '' : Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ','));
const potong = <T,>(xs: T[], n: number) => Array.from({ length: Math.max(1, Math.ceil(xs.length / n)) }, (_, i) => xs.slice(i * n, i * n + n));

export function daftarNilaiDoc(b: Bahan, rombel: string, m: Matriks & { hanyaSebagian?: string[] }, sumber: string[]) {
  const bb = { ...b, rombel };
  const parts = potong(m.kolom.map((k, i) => ({ k, i })), 14);
  const tabel = parts.flatMap((part, pi) => [
    ...(parts.length > 1 ? para(`Bagian ${pi + 1} dari ${parts.length}`, { bold: true, size: 18 }) : []),
    new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [
      new TableRow({ tableHeader: true, children: [c('No', { bold: true, shade: true, center: true, w: 4 }), c('Nama', { bold: true, shade: true, w: 22 }), ...part.map(({ k }) => c(`${k.judul}${k.maks ? ` (${k.maks})` : ''}`, { bold: true, shade: true, center: true, size: 14 })), ...(pi === parts.length - 1 ? [c('Rata-rata (%)', { bold: true, shade: true, center: true })] : [])] }),
      ...m.siswa.map((s, n) => new TableRow({ children: [c(String(n + 1), { center: true }), c(s.nama), ...part.map(({ i }) => c(fmt(s.nilai[i] ?? null), { center: true })), ...(pi === parts.length - 1 ? [c(fmt(rataPersen(m.kolom, s.nilai)), { center: true, bold: true })] : [])] })),
    ] }),
    new Paragraph({ text: '', spacing: { after: 120 } }),
  ]);
  return pack('Daftar Nilai', [lebar([
    ...kopBlock(b.kop), ...judul('DAFTAR NILAI', `Seni Rupa · ${rombel} · ${b.kelas.tahun_ajaran}`),
    identitas(bb, [['Sumber nilai', sumber.join('; ') || '–']]), new Paragraph(''),
    ...(m.siswa.length && m.kolom.length ? tabel : belum('belum ada nilai: tautkan kelas RUPA atau unggah CSV Canvas untuk rombel ini')),
    ...para('Angka di kolom adalah skor mentah; angka dalam kurung di judul kolom adalah skor maksimal. Rata-rata dihitung dari persentase kolom yang sudah bernilai.', { size: 16, italics: true }),
    ...(m.hanyaSebagian?.length ? para(`Periksa: nama berikut hanya ditemukan di sebagian sumber (mungkin ejaan berbeda): ${m.hanyaSebagian.join(', ')}.`, { size: 16, italics: true }) : []),
    ...ttd(bb),
  ])]);
}

export function daftarHadirDoc(b: Bahan, rombel: string, sessions: AttSession[], records: AttRecord[], students: { student_id: string; display_name: string }[]) {
  const bb = { ...b, rombel };
  const parts = potong(sessions, 18);
  const tabel = parts.flatMap((part, pi) => [
    ...(parts.length > 1 ? para(`Bagian ${pi + 1} dari ${parts.length}`, { bold: true, size: 18 }) : []),
    new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [
      new TableRow({ tableHeader: true, children: [c('No', { bold: true, shade: true, center: true, w: 4 }), c('Nama', { bold: true, shade: true, w: 22 }),
        ...part.map((s) => c(tanggalID(s.starts_at.slice(0, 10)).replace(/ (\d{4})$/, ''), { bold: true, shade: true, center: true, size: 13 })),
        ...(pi === parts.length - 1 ? ATT_STATUS.map((k) => c(ATT_SHORT[k], { bold: true, shade: true, center: true })).concat(c('%', { bold: true, shade: true, center: true })) : [])] }),
      ...students.map((p, n) => {
        const r = recap(sessions, records, p.student_id);
        return new TableRow({ children: [c(String(n + 1), { center: true }), c(p.display_name),
          ...part.map((s) => { const x = records.find((y) => y.session_id === s.id && y.student_id === p.student_id); return c(x ? ATT_SHORT[x.status] : '', { center: true }); }),
          ...(pi === parts.length - 1 ? ATT_STATUS.map((k) => c(String(r.counts[k]), { center: true })).concat(c(r.percent === null ? '' : String(r.percent), { center: true, bold: true })) : [])] });
      }),
    ] }),
    new Paragraph({ text: '', spacing: { after: 120 } }),
  ]);
  return pack('Daftar Hadir', [lebar([
    ...kopBlock(b.kop), ...judul('DAFTAR HADIR PESERTA DIDIK', `Seni Rupa · ${rombel} · ${b.kelas.tahun_ajaran}`),
    identitas(bb, [['Jumlah pertemuan tercatat', String(sessions.length)]]), new Paragraph(''),
    ...(students.length && sessions.length ? tabel : belum('belum ada absensi: tautkan kelas RUPA yang dipakai untuk absensi rombel ini')),
    ...para('Keterangan: H hadir, T terlambat, I izin, S sakit, A tidak hadir. Persentase kehadiran = (H + T) ÷ pertemuan yang tercatat.', { size: 16, italics: true }),
    ...ttd(bb),
  ])]);
}
