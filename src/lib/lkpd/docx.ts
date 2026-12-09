import 'server-only';
import { AlignmentType, Paragraph } from 'docx';
import { grid, pack, para, portrait } from '../administrasi/docx';
import { TINGKAT_RUBRIK, type Lkpd } from './lkpd';

export async function lkpdDoc(l: Lkpd): Promise<Uint8Array> {
  const titik = '..............................';
  const sp = () => new Paragraph({ text: '', spacing: { after: 120 } });
  const h = (t: string) => para(t, { bold: true, size: 24, after: 60 });
  const ch = [
    ...para('LEMBAR KERJA PESERTA DIDIK (LKPD)', { bold: true, size: 28, align: AlignmentType.CENTER, after: 0 }),
    ...para(l.judul, { bold: true, size: 24, align: AlignmentType.CENTER, after: 160 }),
    ...h('A. Identitas'),
    grid(['Keterangan', 'Isian'], [
      ['Satuan pendidikan', l.sekolah || titik], ['Mata pelajaran', 'Seni Rupa'], ['Kelas / Semester', `${l.kelas || '....'} / ${l.semester || '....'}`],
      ['Bab / Materi', l.bab || titik], ['Tahun ajaran', l.tahun || '..../....'], ['Alokasi waktu', l.alokasi || titik], ['Guru', l.guru || titik],
      ['Nama peserta didik', titik], ['Nomor absen / Kelompok', titik],
    ], [35, 65]),
    sp(), ...h('B. Tujuan Pembelajaran'), ...l.tujuan.flatMap((t, i) => para(`${i + 1}. ${t}`, { size: 22 })),
    sp(), ...h('C. Petunjuk'), ...l.petunjuk.flatMap((t, i) => para(`${i + 1}. ${t}`, { size: 22 })),
    sp(), ...h('D. Langkah Kegiatan'), ...l.langkah.flatMap((t, i) => para(`Langkah ${i + 1}. ${t}`, { size: 22 })),
    sp(), ...h('E. Tabel Pengamatan'),
    grid(l.kolom.length ? l.kolom : ['No', 'Yang diamati', 'Catatan'], Array.from({ length: l.baris }, (_, i) => (l.kolom.length ? l.kolom : ['No', '', '']).map((k, j) => (j === 0 && /^no\.?$/i.test(k) ? String(i + 1) : '\n')))),
    sp(), ...h('F. Refleksi'), ...l.refleksi.flatMap((t, i) => [...para(`${i + 1}. ${t}`, { size: 22 }), ...para('....................................................................................................................', { size: 22, after: 80 })]),
    sp(), ...h('G. Rubrik Penilaian'),
    grid(['Kriteria', ...TINGKAT_RUBRIK], l.rubrik.map((k) => [k, '', '', '', '']), [36, 16, 16, 16, 16]),
    ...para('Beri tanda centang (✓) pada tingkat yang dicapai.', { italics: true, size: 18 }),
    ...(l.sumber ? [sp(), ...para(`Sumber materi: ${l.sumber}`, { italics: true, size: 18 })] : []),
  ];
  return pack(l.judul, [portrait(ch)]);
}
