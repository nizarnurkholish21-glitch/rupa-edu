import { AlignmentType, PageBreak, Paragraph, TextRun } from 'docx';
import JSZip from 'jszip';
import { z } from 'zod';
import { extractJson, KUNCI_LABEL, LETTER, normalizeSoal, type SoalNorm } from '../modul/paket';
import { assessmentFromItems, essayItemXml, itemXml, qtiId, qtiManifest } from '../modul/canvas';
import { belum, grid, identitas, judul, kopBlock, pack, para, portrait, ttd, type Bahan } from './docx';
import type { KelasRow } from './prompt';
import type { Tp as TpIn } from './perencanaan';

/**
 * Bank soal Administrasi Guru: Soal Harian/Kuis, Asesmen Sumatif, STS, SAS.
 * Alurnya sama dengan paket modul: RUPA menyusun prompt (TP terpilih, jumlah butir), guru meminta Claude,
 * lalu menempel blok JSON "RUPA-SOAL". Kunci divalidasi ketat (pilihan ganda wajib huruf), lalu RUPA membuat
 * naskah soal (Word), kisi-kisi + kunci (Word), dan paket QTI untuk Canvas (New Quizzes).
 */
export const JENIS = { harian: 'Soal Harian / Kuis', sumatif: 'Asesmen Sumatif Lingkup Materi', sts: 'Sumatif Tengah Semester (STS)', sas: 'Sumatif Akhir Semester (SAS)' } as const;
export type Jenis = keyof typeof JENIS;
export const LEVEL = { L1: 'Pengetahuan & pemahaman', L2: 'Aplikasi', L3: 'Penalaran' } as const;

const S = (max: number, min = 0) => z.union([z.string(), z.number()]).transform((v) => String(v).trim()).pipe(z.string().min(min, min ? 'wajib diisi' : undefined).max(max, `maksimal ${max} karakter`));
const Butir = z.object({
  jenis: z.enum(['pilihan_ganda', 'benar_salah', 'isian', 'uraian']),
  soal: S(3000, 2),
  pilihan: z.array(S(600, 1)).max(6).default([]),
  kunci: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]).default(''),
  pembahasan: S(2000).default(''),
  pedoman: S(3000).default(''),
  tp: S(20).default(''),
  indikator: S(400).default(''),
  level: z.enum(['L1', 'L2', 'L3']).catch('L1'),
  skor: z.unknown().optional().transform((v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.min(100, Math.round(n)) : 0; }),
});
const SetIn = z.object({
  rupa_soal: z.literal(1),
  jenis: z.enum(['harian', 'sumatif', 'sts', 'sas']),
  judul: S(160, 3),
  semester: z.coerce.number().int().min(1).max(2),
  alokasi_menit: z.coerce.number().int().min(5).max(240).default(60),
  petunjuk: z.array(S(400, 1)).max(8).default([]),
  soal: z.array(Butir).min(1, 'minimal 1 soal').max(60, 'maksimal 60 soal'),
});

export type ButirNorm = (SoalNorm | { jenis: 'uraian'; soal: string; pilihan: []; kunci: ''; pembahasan: string; pedoman: string }) & { tp: string; indikator: string; level: 'L1' | 'L2' | 'L3'; skor: number };
export interface SoalSet { id: string; jenis: Jenis; judul: string; semester: 1 | 2; alokasi_menit: number; petunjuk: string[]; soal: ButirNorm[]; dibuat: string }

const SKOR_BAKU = { pilihan_ganda: 1, benar_salah: 1, isian: 2, uraian: 5 } as const;

/** Baca jawaban Claude. Galat apa pun pada kunci membuat seluruh set ditolak (lebih baik ditolak daripada kunci salah). */
export function parseSoalSet(text: string, tpKode: string[]): { ok: SoalSet; notes: string[] } | { error: string } {
  const raw = extractJson(text);
  if (!raw) return { error: 'Tidak ditemukan blok JSON. Salin seluruh jawaban Claude, termasuk bagian ```json … ```.' };
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return { error: 'JSON tidak valid. Minta Claude menulis ulang blok JSON-nya saja.' }; }
  const r = SetIn.safeParse(data);
  if (!r.success) { const i = r.error.issues[0]!; return { error: `Isi belum sesuai format di ${i.path.join(' › ') || 'akar'}: ${i.message}` }; }
  const notes: string[] = [];
  const out: ButirNorm[] = [];
  for (const [n, b] of r.data.soal.entries()) {
    const meta = { tp: b.tp, indikator: b.indikator, level: b.level, skor: b.skor || SKOR_BAKU[b.jenis] };
    if (b.tp && tpKode.length && !tpKode.includes(b.tp)) notes.push(`soal ${n + 1}: TP "${b.tp}" tidak ada di Data Kelas`);
    if (b.jenis === 'uraian') {
      if (!b.pedoman) return { error: `soal ${n + 1}: soal uraian wajib punya "pedoman" penskoran` };
      out.push({ jenis: 'uraian', soal: b.soal, pilihan: [], kunci: '', pembahasan: b.pembahasan, pedoman: b.pedoman, ...meta });
      continue;
    }
    const s = normalizeSoal({ jenis: b.jenis, soal: b.soal, pilihan: b.pilihan, kunci: b.kunci, pembahasan: b.pembahasan });
    if (typeof s === 'string') return { error: `soal ${n + 1}: ${s}` };
    out.push({ ...s, ...meta });
  }
  return { ok: { id: crypto.randomUUID(), jenis: r.data.jenis, judul: r.data.judul, semester: r.data.semester as 1 | 2, alokasi_menit: r.data.alokasi_menit, petunjuk: r.data.petunjuk, soal: out, dibuat: new Date().toISOString() }, notes };
}

export function readSoalSets(v: unknown): SoalSet[] {
  return Array.isArray(v) ? (v.filter((x) => x && typeof x === 'object' && Array.isArray((x as SoalSet).soal)) as SoalSet[]) : [];
}

export interface SoalPermintaan { jenis: Jenis; semester: 1 | 2; tp: TpIn[]; pg: number; bs: number; isian: number; uraian: number; menit: number }

const CONTOH = `{
  "rupa_soal": 1,
  "jenis": "harian",
  "judul": "Soal Harian: Unsur Seni Rupa",
  "semester": 1,
  "alokasi_menit": 40,
  "petunjuk": ["Berdoalah sebelum mengerjakan.", "Kerjakan soal yang mudah lebih dahulu."],
  "soal": [
    { "jenis": "pilihan_ganda", "tp": "10.1", "level": "L1", "indikator": "Menyebutkan unsur seni rupa", "soal": "…", "pilihan": ["…", "…", "…", "…"], "kunci": "B", "pembahasan": "…" },
    { "jenis": "benar_salah", "tp": "10.1", "level": "L2", "indikator": "…", "soal": "…", "kunci": "salah", "pembahasan": "…" },
    { "jenis": "isian", "tp": "10.2", "level": "L1", "indikator": "…", "soal": "…", "kunci": ["jawaban utama", "sinonim yang diterima"], "pembahasan": "…" },
    { "jenis": "uraian", "tp": "10.2", "level": "L3", "indikator": "…", "soal": "…", "skor": 10, "pedoman": "Skor 10: … ; skor 7: … ; skor 4: … ; skor 0: tidak menjawab." }
  ]
}`;

/** Prompt untuk Claude. Hanya TP yang dipilih; tidak ada teks buku di sini, jadi guru diminta melampirkan bab bila perlu. */
export function soalPrompt(o: { sekolah: string; kelas: KelasRow; r: SoalPermintaan }) {
  const { r, kelas } = o;
  const tp = r.tp.map((t) => `- ${t.kode}: ${t.tujuan} (materi: ${t.materi || '–'})`).join('\n');
  return `Assalamu'alaikum. Saya guru Seni Rupa di ${o.sekolah} (sekolah Islam, Kurikulum Merdeka), kelas ${kelas.tingkat} fase ${kelas.fase}, tahun ajaran ${kelas.tahun_ajaran}, semester ${r.semester}.
Tolong susun ${JENIS[r.jenis]} berdasarkan Tujuan Pembelajaran berikut:
${tp}

Jumlah butir: ${r.pg} pilihan ganda (4 pilihan, A–D), ${r.bs} benar/salah, ${r.isian} isian singkat, ${r.uraian} uraian. Alokasi waktu ${r.menit} menit.

ATURAN
1. Setiap soal menyebut "tp" (kode di atas), "indikator", dan "level": L1 pengetahuan & pemahaman, L2 aplikasi, L3 penalaran. Sebarkan level secara wajar (${r.jenis === 'harian' ? 'lebih banyak L1–L2' : 'ada L3 untuk setiap TP'}).
2. Kunci pilihan ganda WAJIB huruf ("A"–"D"), bukan angka. Benar/salah: "benar" atau "salah". Isian: daftar jawaban yang diterima.
3. Soal uraian WAJIB punya "skor" dan "pedoman" penskoran bertingkat.
4. Bahasa sesuai usia SMA, kalimat jelas, tidak menjebak, tidak bermuatan SARA, dan pantas untuk sekolah Islam.
5. Jangan mengarang fakta, nama seniman, tahun, atau judul karya. Bila tidak yakin, buat soal konsep atau penerapan. Bila saya melampirkan bab buku, ambil materi dari bab itu.
6. Periksa ulang setiap kunci sebelum menulis jawaban akhir.
7. Tulis SATU blok \`\`\`json persis dengan format ini:

\`\`\`json
${CONTOH}
\`\`\``;
}

// ---------------------------------------------------------------- Word
const BAGIAN: [ButirNorm['jenis'], string, string][] = [
  ['pilihan_ganda', 'Pilihan Ganda', 'Pilihlah satu jawaban yang paling tepat.'],
  ['benar_salah', 'Benar atau Salah', 'Tuliskan B bila pernyataan benar dan S bila salah.'],
  ['isian', 'Isian Singkat', 'Isilah titik-titik dengan jawaban yang tepat.'],
  ['uraian', 'Uraian', 'Jawablah dengan jelas dan lengkap.'],
];
const ROMAWI = ['I', 'II', 'III', 'IV'];
const nomor = (s: SoalSet) => { const m = new Map<ButirNorm, number>(); let n = 0; for (const [j] of BAGIAN) for (const b of s.soal) if (b.jenis === j) m.set(b, ++n); return m; };
export const totalSkor = (s: SoalSet) => s.soal.reduce((a, b) => a + b.skor, 0);

/** Naskah soal untuk murid: tanpa kunci. */
export function naskahDoc(b: Bahan, s: SoalSet) {
  const no = nomor(s);
  let bag = 0;
  const isi = BAGIAN.flatMap(([j, nama, ptj]) => {
    const xs = s.soal.filter((x) => x.jenis === j);
    if (!xs.length) return [];
    return [
      new Paragraph({ children: [new TextRun({ text: `${ROMAWI[bag++]}. ${nama}`, bold: true, size: 22 })], spacing: { before: 200, after: 40 } }),
      ...para(ptj, { italics: true, size: 20 }),
      ...xs.flatMap((x) => [
        new Paragraph({ children: [new TextRun({ text: `${no.get(x)}. ${x.soal}${x.jenis === 'isian' ? ' ……………………' : ''}`, size: 22 })], spacing: { before: 100, after: 20 } }),
        ...(x.jenis === 'pilihan_ganda' ? x.pilihan.map((p, i) => new Paragraph({ children: [new TextRun({ text: `${LETTER(i)}. ${p}`, size: 22 })], indent: { left: 480 }, spacing: { after: 0 } })) : []),
        ...(x.jenis === 'benar_salah' ? [new Paragraph({ children: [new TextRun({ text: 'B / S', size: 22 })], indent: { left: 480 } })] : []),
        ...(x.jenis === 'uraian' ? [new Paragraph({ children: [new TextRun({ text: `(skor ${x.skor})`, size: 18, italics: true })], indent: { left: 480 } }), ...Array.from({ length: 4 }, () => new Paragraph({ children: [new TextRun({ text: '……………………………………………………………………………………………', size: 22, color: '808080' })], indent: { left: 480 } }))] : []),
      ]),
    ];
  });
  return pack(JENIS[s.jenis], [portrait([
    ...kopBlock(b.kop), ...judul(JENIS[s.jenis].toUpperCase(), s.judul),
    identitas(b, [['Semester', String(s.semester)], ['Waktu', `${s.alokasi_menit} menit`], ['Nama / No. absen', '……………………………… / ……'], ['Kelas', '……………']]),
    new Paragraph(''),
    ...(s.petunjuk.length ? [new Paragraph({ children: [new TextRun({ text: 'Petunjuk umum', bold: true, size: 21 })] }), ...s.petunjuk.map((t, i) => new Paragraph({ children: [new TextRun({ text: `${i + 1}. ${t}`, size: 20 })], indent: { left: 360 }, spacing: { after: 0 } }))] : []),
    ...isi,
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 240 }, children: [new TextRun({ text: '— Selamat mengerjakan —', italics: true, size: 20 })] }),
  ])]);
}

/** Kisi-kisi, kunci, pembahasan, dan pedoman penskoran untuk guru. */
export function kisiDoc(b: Bahan, s: SoalSet, tp: TpIn[]) {
  const no = nomor(s);
  const ordered = [...s.soal].sort((a, c) => no.get(a)! - no.get(c)!);
  const label = { pilihan_ganda: 'PG', benar_salah: 'B/S', isian: 'Isian', uraian: 'Uraian' } as const;
  const tpText = (k: string) => tp.find((t) => t.kode === k)?.tujuan ?? '';
  const perTp = [...new Set(ordered.map((x) => x.tp || '–'))].map((k) => {
    const xs = ordered.filter((x) => (x.tp || '–') === k);
    return [k, tpText(k) || '–', ...(['L1', 'L2', 'L3'] as const).map((l) => String(xs.filter((x) => x.level === l).length)), xs.map((x) => no.get(x)).join(', '), String(xs.reduce((a, x) => a + x.skor, 0))];
  });
  return pack(`Kisi-kisi ${JENIS[s.jenis]}`, [portrait([
    ...kopBlock(b.kop), ...judul('KISI-KISI, KUNCI, DAN PEDOMAN PENSKORAN', `${JENIS[s.jenis]} · ${s.judul}`),
    identitas(b, [['Semester', String(s.semester)], ['Waktu', `${s.alokasi_menit} menit`], ['Jumlah soal', `${s.soal.length} butir · skor maksimal ${totalSkor(s)}`]]),
    new Paragraph(''),
    new Paragraph({ children: [new TextRun({ text: 'A. Sebaran soal per TP dan level', bold: true, size: 22 })], spacing: { after: 60 } }),
    grid(['TP', 'Tujuan pembelajaran', 'L1', 'L2', 'L3', 'Nomor soal', 'Skor'], perTp, [8, 44, 6, 6, 6, 18, 8], [0, 2, 3, 4, 6]),
    new Paragraph(''),
    new Paragraph({ children: [new TextRun({ text: 'B. Kisi-kisi dan kunci', bold: true, size: 22 })], spacing: { after: 60 } }),
    grid(['No', 'TP', 'Indikator', 'Level', 'Bentuk', 'Kunci', 'Skor'],
      ordered.map((x) => [String(no.get(x)), x.tp || '–', x.indikator || '–', x.level, label[x.jenis], x.jenis === 'uraian' ? 'lihat pedoman' : KUNCI_LABEL(x as SoalNorm), String(x.skor)]), [6, 8, 36, 7, 9, 26, 8], [0, 1, 3, 4, 6]),
    ...(ordered.some((x) => x.pembahasan || x.jenis === 'uraian') ? [new Paragraph({ children: [new PageBreak()] }), new Paragraph({ children: [new TextRun({ text: 'C. Pembahasan dan pedoman penskoran', bold: true, size: 22 })], spacing: { after: 60 } }),
      ...ordered.flatMap((x) => (x.pembahasan || x.jenis === 'uraian') ? [
        new Paragraph({ children: [new TextRun({ text: `Soal ${no.get(x)}. `, bold: true, size: 21 }), new TextRun({ text: x.soal, size: 21 })], spacing: { before: 100, after: 20 } }),
        ...(x.jenis === 'uraian' ? para(`Pedoman (skor maks. ${x.skor}): ${x.pedoman}`, { size: 20 }) : []),
        ...(x.pembahasan ? para(`Pembahasan: ${x.pembahasan}`, { size: 20, italics: true }) : []),
      ] : [])] : []),
    new Paragraph(''),
    ...para(`Nilai = (jumlah skor diperoleh ÷ ${totalSkor(s) || 1}) × 100`, { bold: true, size: 21 }),
    ...(ordered.length ? [] : belum('belum ada soal')),
    ...ttd(b),
  ])]);
}

/** Paket QTI (Canvas: Settings → Import Course Content → QTI .zip file, centang "as New Quizzes"). */
export async function soalQti(kelasId: string, s: SoalSet): Promise<Uint8Array> {
  const no = nomor(s);
  const ordered = [...s.soal].sort((a, c) => no.get(a)! - no.get(c)!);
  const ident = qtiId(kelasId, s.id);
  const items = ordered.map((x, i) => x.jenis === 'uraian'
    ? essayItemXml(x.soal, x.pedoman, qtiId(ident, 'q', i), i + 1, x.skor)
    : itemXml(x as SoalNorm, qtiId(ident, 'q', i), i + 1, x.skor));
  const zip = new JSZip();
  zip.file(`${ident}/${ident}.xml`, assessmentFromItems(ident, s.judul.slice(0, 120), items, s.jenis === 'harian' ? -1 : 1));
  zip.file('imsmanifest.xml', qtiManifest(qtiId(ident, 'm'), s.judul, [`<resource identifier="${ident}" type="imsqti_xmlv1p2"><file href="${ident}/${ident}.xml"/></resource>`]));
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
