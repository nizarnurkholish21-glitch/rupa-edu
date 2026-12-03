import { AlignmentType, BorderStyle, HeightRule, PageBreak, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx';
import type { Plan, Meeting } from '../modul/types';
import { KUNCI_LABEL, LETTER, type Doa, type Paket, type PertemuanPaket, type SoalNorm } from '../modul/paket';
import { belum, grid, identitas, judul, kopBlock, pack, para, portrait, ttd, type Bahan } from './docx';

/**
 * Modul Ajar (format Perencanaan Pembelajaran Mendalam: Identifikasi, Desain Pembelajaran, Pengalaman Belajar, Asesmen)
 * dan LKPD, keduanya dari modul ajar per bab (rancangan guru) + paket Claude bila sudah ditempel.
 * Tidak ada teks karangan: bagian yang kosong ditulis "(belum diisi)" agar guru tahu harus melengkapi.
 */
export interface ModulSumber { title: string; plan: Plan; paket: Paket | null }

const line = { style: BorderStyle.SINGLE, size: 4, color: '808080' };
const bab = (t: string) => new Paragraph({ children: [new TextRun({ text: t, bold: true, size: 24 })], spacing: { before: 240, after: 100 } });
const sub = (t: string) => new Paragraph({ children: [new TextRun({ text: t, bold: true, size: 22 })], spacing: { before: 160, after: 60 } });
const isi = (t: string | undefined | null, kosong = 'belum diisi') => (t && t.trim() ? para(t.trim(), { size: 21 }) : belum(kosong));
const daftar = (xs: string[], num = false) => xs.filter((x) => x.trim()).map((x, i) => new Paragraph({ children: [new TextRun({ text: `${num ? `${i + 1}.` : '•'} ${x.trim()}`, size: 21 })], indent: { left: 360, hanging: 280 }, spacing: { after: 30 } }));

/** Tabel dua kolom berbingkai: label | isi. */
function kv(rows: [string, (Paragraph | Table)[]][]) {
  const c = (children: (Paragraph | Table)[], w: number, shade = false) => new TableCell({ children: children.length ? children : [new Paragraph('')], width: { size: w, type: WidthType.PERCENTAGE }, shading: shade ? { fill: 'E7E6E6' } : undefined, borders: { top: line, bottom: line, left: line, right: line }, margins: { top: 60, bottom: 60, left: 100, right: 100 } });
  return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: rows.map(([k, v]) => new TableRow({ children: [c(para(k, { bold: true, size: 20, after: 0 }), 28, true), c(v, 72)] })) });
}

function doaBlock(d: Doa | undefined, label: string): Paragraph[] {
  if (!d || !(d.latin || d.arab || d.arti)) return [];
  return [
    sub(d.judul ? `${label}: ${d.judul}` : label),
    ...(d.arab ? [new Paragraph({ bidirectional: true, alignment: AlignmentType.RIGHT, spacing: { after: 60 }, children: [new TextRun({ text: d.arab, rightToLeft: true, font: 'Traditional Arabic', size: 32 })] })] : []),
    ...(d.latin ? para(d.latin, { italics: true, size: 21 }) : []),
    ...(d.arti ? para(`Artinya: ${d.arti}`, { size: 21 }) : []),
    ...(d.sumber ? para(`Sumber: ${d.sumber}`, { size: 18, italics: true }) : []),
  ];
}

function soalBlock(title: string, xs: SoalNorm[], kunci: boolean): Paragraph[] {
  if (!xs.length) return [];
  return [sub(title), ...xs.flatMap((s, i) => [
    new Paragraph({ children: [new TextRun({ text: `${i + 1}. ${s.soal}`, size: 21 })], spacing: { before: 60, after: 20 } }),
    ...(s.jenis === 'pilihan_ganda' ? s.pilihan.map((p, j) => new Paragraph({ children: [new TextRun({ text: `${LETTER(j)}. ${p}`, size: 21 })], indent: { left: 480 }, spacing: { after: 0 } })) : []),
    ...(s.jenis === 'benar_salah' ? [new Paragraph({ children: [new TextRun({ text: 'Benar / Salah', size: 21 })], indent: { left: 480 } })] : []),
    ...(kunci ? [new Paragraph({ children: [new TextRun({ text: `Kunci: ${KUNCI_LABEL(s)}${s.pembahasan ? ` — ${s.pembahasan}` : ''}`, size: 19, italics: true })], indent: { left: 480 }, spacing: { after: 40 } })] : []),
  ])];
}

const menitPertemuan = (m: Meeting) => m.pembukaan.menit + m.inti.menit + m.penutup.menit;
const pk = (s: ModulSumber, ke: number): PertemuanPaket | undefined => s.paket?.pertemuan.find((x) => x.ke === ke);
/** Judul pertemuan tanpa awalan "Pertemuan n:" (rancangan otomatis menyertakannya); judul paket didahulukan. */
const namaPertemuan = (m: Meeting, x?: PertemuanPaket) => (x?.judul || m.judul).replace(/^\s*pertemuan\s*\d+\s*[:.\-–]\s*/i, '');

export function modulAjarDoc(b: Bahan, s: ModulSumber) {
  const p = s.plan;
  const jumlahJp = p.pertemuan.length * p.identitas.jp_per_pertemuan;
  const extra: [string, string][] = [
    ['Bab / topik', s.title],
    ['Jumlah pertemuan', `${p.pertemuan.length} pertemuan (${jumlahJp} JP × ${p.identitas.menit_per_jp} menit)`],
    ...(p.sumber.buku ? [['Sumber utama', [p.sumber.buku, p.sumber.bab, p.sumber.halaman ? `hlm. ${p.sumber.halaman}` : '', p.sumber.penerbit, p.sumber.tahun].filter(Boolean).join(', ')] as [string, string]] : []),
  ];
  const pertemuan = p.pertemuan.flatMap((m, i) => {
    const x = pk(s, i + 1);
    const tujuan = x?.tujuan.length ? daftar(x.tujuan, true) : isi(m.tujuan);
    return [
      sub(`Pertemuan ${i + 1}: ${namaPertemuan(m, x)} (${p.identitas.jp_per_pertemuan} JP, ${menitPertemuan(m) || p.identitas.jp_per_pertemuan * p.identitas.menit_per_jp} menit)`),
      ...para('Tujuan pertemuan:', { bold: true, size: 21 }), ...tujuan,
      ...(m.pengalaman.length ? para(`Pengalaman belajar: ${m.pengalaman.map((e) => e[0]!.toUpperCase() + e.slice(1)).join(', ')}`, { size: 21 }) : []),
      ...doaBlock(x?.doa_pembuka, 'Doa pembuka'),
      new Paragraph({ text: '', spacing: { after: 60 } }),
      grid(['Tahap', 'Kegiatan', 'Waktu'], [
        ['Kegiatan awal', m.pembukaan.isi || '(belum diisi)', `${m.pembukaan.menit} menit`],
        ['Kegiatan inti', m.inti.isi || '(belum diisi)', `${m.inti.menit} menit`],
        ['Kegiatan penutup', m.penutup.isi || '(belum diisi)', `${m.penutup.menit} menit`],
      ], [18, 66, 16], [2]),
      ...(x?.aktivitas.langkah.length ? [new Paragraph({ text: '', spacing: { after: 60 } }), ...para('Rincian langkah:', { bold: true, size: 21 }),
        grid(['No', 'Langkah', 'Menit'], x.aktivitas.langkah.map((l, j) => [String(j + 1), l.nama, l.menit ? String(l.menit) : '–']), [8, 76, 16], [0, 2])] : []),
      ...(x?.aktivitas.alat.length ? [...para('Alat dan bahan:', { bold: true, size: 21 }), ...daftar(x.aktivitas.alat)] : []),
      ...(x?.permainan.nama ? [...para(`Permainan: ${x.permainan.nama}${x.permainan.menit ? ` (${x.permainan.menit} menit)` : ''}`, { bold: true, size: 21 }), ...daftar(x.permainan.cara, true)] : []),
      ...para('Asesmen pertemuan:', { bold: true, size: 21 }), ...isi(m.asesmen),
      ...doaBlock(x?.doa_penutup, 'Doa penutup'),
    ];
  });
  const rubrik: (Paragraph | Table)[] = p.rubrik.length ? [grid(['Kriteria', 'Skor', 'Sangat baik', 'Baik', 'Cukup', 'Perlu bimbingan'], p.rubrik.map((r) => [r.kriteria, String(r.skor_maks), r.sangat_baik, r.baik, r.cukup, r.perlu_bimbingan]), [16, 8, 19, 19, 19, 19], [1])] : belum('rubrik belum diisi');
  const soal = p.pertemuan.flatMap((m, i) => { const x = pk(s, i + 1); return x ? [...soalBlock(`Pertemuan ${i + 1} · Pretest`, x.pretest, true), ...soalBlock(`Pertemuan ${i + 1} · Posttest`, x.posttest, true)] : []; });
  const refs = (s.paket?.pertemuan ?? []).flatMap((x) => x.referensi_karya.map((r) => `${r.pembuat}, ${r.judul}${r.tahun ? ` (${r.tahun})` : ''}. Sumber: ${r.sumber}${r.url ? ` — ${r.url}` : ''}`));

  return pack('Modul Ajar', [portrait([
    ...kopBlock(b.kop), ...judul('MODUL AJAR', 'Perencanaan Pembelajaran Mendalam'),
    bab('A. IDENTITAS'), identitas(b, extra),
    bab('B. IDENTIFIKASI'),
    kv([
      ['Kesiapan peserta didik', isi(p.identifikasi.kesiapan)],
      ['Karakteristik materi', isi(p.identifikasi.karakteristik_materi)],
      ['Dimensi profil lulusan', p.identifikasi.dpl.length ? daftar(p.identifikasi.dpl) : isi('')],
    ]),
    bab('C. DESAIN PEMBELAJARAN'),
    kv([
      ['Capaian pembelajaran', isi(p.desain.cp || (b.cp ? b.cp.capaian_umum : ''), 'CP belum diisi')],
      ['Tujuan pembelajaran', isi(p.desain.tujuan)],
      ['Topik kontekstual', isi(p.desain.topik_kontekstual)],
      ['Lintas disiplin ilmu', isi(p.desain.lintas_disiplin)],
      ['Praktik pedagogis', isi(p.desain.praktik_pedagogis)],
      ['Kemitraan pembelajaran', isi(p.desain.kemitraan)],
      ['Lingkungan pembelajaran', isi(p.desain.lingkungan)],
      ['Pemanfaatan digital', isi(p.desain.digital)],
      ['Pemahaman bermakna', isi(p.desain.pemahaman_bermakna)],
      ['Pertanyaan pemantik', isi(p.desain.pemantik)],
      ...(p.karya.judul || p.karya.deskripsi ? [['Karya yang dibuat', [...para(`${p.karya.jenis ? `${p.karya.jenis}: ` : ''}${p.karya.judul}`, { bold: true, size: 21 }), ...isi(p.karya.deskripsi), ...(p.karya.alat_bahan ? para(`Alat dan bahan: ${p.karya.alat_bahan}`, { size: 21 }) : [])]] as [string, (Paragraph | Table)[]]] : []),
    ]),
    bab('D. PENGALAMAN BELAJAR'), ...pertemuan,
    bab('E. ASESMEN'),
    kv([['Asesmen awal', isi(p.asesmen.awal)], ['Asesmen proses', isi(p.asesmen.proses)], ['Asesmen akhir', isi(p.asesmen.akhir)]]),
    sub('Rubrik penilaian karya'), ...rubrik,
    bab('F. DIFERENSIASI, REMEDIAL, DAN REFLEKSI'),
    kv([
      ['Diferensiasi konten', isi(p.diferensiasi.konten)], ['Diferensiasi proses', isi(p.diferensiasi.proses)], ['Diferensiasi produk', isi(p.diferensiasi.produk)],
      ['Bantuan', isi(p.diferensiasi.bantuan)], ['Pengayaan', isi(p.diferensiasi.pengayaan)], ['Remedial', isi(p.remedial)],
      ['Refleksi murid', isi(p.refleksi.murid)], ['Refleksi guru', isi(p.refleksi.guru)],
    ]),
    ...ttd(b),
    new Paragraph({ children: [new PageBreak()] }),
    ...judul('LAMPIRAN'),
    bab('Lampiran 1. Lembar Kerja Peserta Didik'),
    ...para('LKPD setiap pertemuan tersedia sebagai berkas terpisah (unduh "LKPD").', { size: 21 }),
    bab('Lampiran 2. Instrumen asesmen (dengan kunci)'),
    ...(soal.length ? soal : belum('soal pretest/posttest belum ada; tempel paket Claude untuk bab ini')),
    bab('Lampiran 3. Bahan bacaan'), ...isi(p.lampiran.bahan_bacaan),
    bab('Lampiran 4. Glosarium'), ...isi(p.lampiran.glosarium),
    bab('Lampiran 5. Daftar pustaka dan referensi karya'), ...isi(p.lampiran.pustaka), ...daftar(refs),
  ])]);
}

function kotak(tinggi: number, label?: string) {
  return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [new TableRow({ height: { value: tinggi, rule: HeightRule.ATLEAST }, children: [new TableCell({ borders: { top: line, bottom: line, left: line, right: line }, margins: { top: 80, left: 120, right: 120, bottom: 80 }, children: label ? para(label, { italics: true, size: 19 }) : [new Paragraph('')] })] })] });
}

/** LKPD: satu halaman (atau lebih) per pertemuan, untuk dicetak murid. */
export function lkpdDoc(b: Bahan, s: ModulSumber) {
  const p = s.plan;
  const pages = p.pertemuan.flatMap((m, i) => {
    const x = pk(s, i + 1);
    const langkah = x?.instruksi.length ? x.instruksi : m.lkpd.split('\n').map((t) => t.replace(/^\s*(\d+[.)]|[-•*])\s*/, '')).filter((t) => t.trim());
    return [
      ...(i ? [new Paragraph({ children: [new PageBreak()] })] : []),
      ...kopBlock(b.kop),
      ...judul('LEMBAR KERJA PESERTA DIDIK (LKPD)', `Seni Rupa · Pertemuan ${i + 1}: ${namaPertemuan(m, x)}`),
      new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [['Nama', ''], ['Kelas', ''], ['Hari, tanggal', '']].map(([k]) => new TableRow({ children: [
        new TableCell({ width: { size: 22, type: WidthType.PERCENTAGE }, borders: { top: line, bottom: line, left: line, right: line }, children: para(k!, { bold: true, size: 21, after: 0 }) }),
        new TableCell({ borders: { top: line, bottom: line, left: line, right: line }, children: [new Paragraph('')] }),
      ] })) }),
      sub('Tujuan'), ...(x?.tujuan.length ? daftar(x.tujuan, true) : isi(m.tujuan)),
      ...(x?.aktivitas.alat.length ? [sub('Alat dan bahan'), ...daftar(x.aktivitas.alat)] : []),
      sub('Langkah kerja'), ...(langkah.length ? daftar(langkah, true) : isi('')),
      sub('Ruang berkarya'), kotak(3400, 'Kerjakan atau tempel karyamu di sini.'),
      sub('Refleksi'),
      ...daftar(['Hari ini aku belajar …', 'Bagian yang paling sulit …', 'Perasaanku setelah berkarya (lingkari):  senang  /  biasa  /  bingung']),
      ...(p.rubrik.length ? [sub('Yang dinilai guru'), ...daftar(p.rubrik.map((r) => r.kriteria))] : []),
    ];
  });
  return pack('LKPD', [portrait(pages)]);
}
