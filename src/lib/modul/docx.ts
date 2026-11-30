import { AlignmentType, BorderStyle, Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx';
import { meetingMinutes } from './generate';
import type { Plan } from './types';

const P = (text: string, bold = false) => text.split('\n').map((line) => new Paragraph({ children: [new TextRun({ text: line, bold })], spacing: { after: 60 } }));
const H = (text: string, level: (typeof HeadingLevel)[keyof typeof HeadingLevel] = HeadingLevel.HEADING_2) => new Paragraph({ text, heading: level, spacing: { before: 240, after: 120 } });
const border = { style: BorderStyle.SINGLE, size: 4, color: '999999' };
const cell = (text: string, bold = false, width?: number) => new TableCell({ children: P(text, bold), width: width ? { size: width, type: WidthType.PERCENTAGE } : undefined, borders: { top: border, bottom: border, left: border, right: border } });
const table = (rows: string[][], header = true) => new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: rows.map((r, i) => new TableRow({ children: r.map((c, j) => cell(c, header && i === 0, j === 0 && r.length === 2 ? 30 : undefined)) })) });
const kv = (pairs: [string, string][]) => table(pairs.map(([k, v]) => [k, v || '–']), false);

export async function planDocx(p: Plan, title: string): Promise<Buffer> {
  const id = p.identitas, total = id.jp_per_pertemuan * id.menit_per_jp;
  const children = [
    new Paragraph({ text: 'MODUL AJAR', heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER }),
    new Paragraph({ children: [new TextRun({ text: title, bold: true, size: 28 })], alignment: AlignmentType.CENTER, spacing: { after: 240 } }),
    H('A. Identitas / Informasi Umum'),
    kv([['Nama penyusun', id.penyusun], ['Satuan pendidikan', id.sekolah], ['Mata pelajaran', id.mapel], ['Fase / Kelas / Semester', `${id.fase} / ${id.kelas} / ${id.semester}`], ['Tahun ajaran', id.tahun],
      ['Alokasi waktu', `${p.pertemuan.length} pertemuan × ${id.jp_per_pertemuan} JP (${total} menit) = ${p.pertemuan.length * id.jp_per_pertemuan} JP`], ['Sumber', `${p.sumber.buku}, bab ${p.sumber.bab}${p.sumber.halaman ? `, hlm. ${p.sumber.halaman}` : ''}`]]),
    H('B. Identifikasi'),
    kv([['Kesiapan murid', p.identifikasi.kesiapan], ['Karakteristik materi', p.identifikasi.karakteristik_materi], ['Dimensi profil lulusan', p.identifikasi.dpl.join(', ')]]),
    H('C. Desain Pembelajaran'),
    kv([['Capaian pembelajaran', p.desain.cp], ['Tujuan pembelajaran', p.desain.tujuan], ['Topik kontekstual', p.desain.topik_kontekstual], ['Lintas disiplin', p.desain.lintas_disiplin], ['Praktik pedagogis', p.desain.praktik_pedagogis],
      ['Kemitraan pembelajaran', p.desain.kemitraan], ['Lingkungan pembelajaran', p.desain.lingkungan], ['Pemanfaatan digital', p.desain.digital], ['Pemahaman bermakna', p.desain.pemahaman_bermakna], ['Pertanyaan pemantik', p.desain.pemantik]]),
    H('D. Karya Akhir Bab'),
    kv([['Judul/jenis karya', p.karya.judul], ['Deskripsi', p.karya.deskripsi], ['Alat dan bahan', p.karya.alat_bahan]]),
    H('E. Pengalaman Belajar (Langkah Pembelajaran)'),
    ...p.pertemuan.flatMap((m) => [
      H(`${m.judul} (${meetingMinutes(m)} menit)`, HeadingLevel.HEADING_3),
      kv([['Tujuan', m.tujuan], ['Pengalaman belajar', m.pengalaman.join(', ')], ['Halaman buku', m.halaman]]),
      new Paragraph({ text: '' }),
      table([['Tahap', 'Kegiatan', 'Waktu'], ['Pembukaan', m.pembukaan.isi, `${m.pembukaan.menit} menit`], ['Inti', m.inti.isi, `${m.inti.menit} menit`], ['Penutup', m.penutup.isi, `${m.penutup.menit} menit`]]),
      ...P(`Asesmen: ${m.asesmen}`),
      kv([['Kuis pretest', m.perangkat.pretest], ['Slide aktivitas hari ini', m.perangkat.slide_aktivitas], ['Video pemantik', m.perangkat.video_pemantik], ['Slide materi', m.perangkat.slide_materi],
        ['Contoh/referensi karya', m.perangkat.referensi_karya], ['Permainan', m.perangkat.games], ['Kuis posttest', m.perangkat.posttest], ['Instruksi', m.perangkat.instruksi]]),
    ]),
    H('F. Asesmen'),
    kv([['Awal', p.asesmen.awal], ['Proses (formatif)', p.asesmen.proses], ['Akhir (sumatif)', p.asesmen.akhir]]),
    H('Rubrik Penilaian Karya', HeadingLevel.HEADING_3),
    table([['Kriteria (skor maks)', 'Sangat baik', 'Baik', 'Cukup', 'Perlu bimbingan'], ...p.rubrik.map((r) => [`${r.kriteria} (${r.skor_maks})`, r.sangat_baik, r.baik, r.cukup, r.perlu_bimbingan])]),
    H('G. Diferensiasi, Remedial, dan Pengayaan'),
    kv([['Konten', p.diferensiasi.konten], ['Proses', p.diferensiasi.proses], ['Produk', p.diferensiasi.produk], ['Bantuan', p.diferensiasi.bantuan], ['Pengayaan', p.diferensiasi.pengayaan], ['Remedial', p.remedial]]),
    H('H. Refleksi'),
    kv([['Refleksi murid', p.refleksi.murid], ['Refleksi guru', p.refleksi.guru]]),
    H('I. Lampiran'),
    ...p.pertemuan.flatMap((m) => [H(`LKPD — ${m.judul}`, HeadingLevel.HEADING_3), ...P(m.lkpd)]),
    H('Bahan bacaan', HeadingLevel.HEADING_3), ...P(p.lampiran.bahan_bacaan),
    H('Glosarium', HeadingLevel.HEADING_3), ...P(p.lampiran.glosarium),
    H('Daftar pustaka', HeadingLevel.HEADING_3), ...P(p.lampiran.pustaka),
    new Paragraph({ text: '' }),
    ...P('Draf disusun dengan bantuan kerangka RUPA EDU dan telah ditinjau/disunting oleh guru.'),
  ];
  const doc = new Document({ creator: 'RUPA EDU', title, styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } }, sections: [{ children }] });
  return Packer.toBuffer(doc);
}
