import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { docxParagraphs, modulKePlan, parseModul } from '../../src/lib/modul/impor';
import { Plan } from '../../src/lib/modul/types';

const PS = [
  'MODUL AJAR DEEP LEARNING', 'Unit 3 Membuat Poster', 'A. Identitas Modul', 'Kelas / Fase /Semester : X/ E / Genap', 'Alokasi Waktu : 2 Pertemuan (4 x 45 menit)',
  'B. Identifikasi Kesiapan Peserta Didik', 'Pengetahuan Awal: murid pernah membuat gambar.', 'D Dimensi Profil Lulusan', 'Kreativitas: menghasilkan ide.', 'Kolaborasi: bekerja kelompok.',
  'DESAIN PEMBELAJARAN', 'A. Capaian Pembelajaran (CP)', 'teks CP', 'B. Lintas Disiplin Ilmu', 'Bahasa Indonesia: menulis slogan.',
  'C. Tujuan Pembelajaran', 'Pertemuan 1: Mengenal poster', 'Murid mampu menjelaskan unsur poster.', 'Pertemuan 2: Membuat poster', 'Murid mampu membuat poster.',
  'D. Topik Pembelajaran kontekstual', 'Poster kebersihan sekolah.', 'E. Kerangka Pembelajaran', 'Praktik Pedagogik:', 'Model PjBL.', 'Kemitraan Pembelajaran:', 'Guru BK.', 'Lingkungan Belajar:', 'Kelas.', 'Pemanfaatan Digital:', 'Canva.',
  'F. Langkah-langkah Pembelajaran', 'Pertemuan 1: Mengenal poster (Fokus: Mindful)', 'Kegiatan Pendahuluan (15 menit)', 'Salam dan doa.', 'Kegiatan Inti (60 menit)', 'Mengamati contoh poster.', 'Kegiatan Penutup (15 menit)', 'Refleksi & Umpan Balik: exit ticket.',
  'Pertemuan 2: Membuat poster', 'Kegiatan Pendahuluan (10 menit)', 'Apersepsi.', 'Kegiatan Inti (70 menit)', 'Membuat poster.', 'Kegiatan Penutup (10 menit)', 'Galeri karya.',
  'G. Asesmen Pembelajaran', 'A. Asesmen Awal Pembelajaran (Diagnostik)', 'Kuis 3 soal.', 'B. Asesmen Proses Pembelajaran (Formatif)', 'Observasi.', 'C. Asesmen Akhir Pembelajaran (Sumatif)', 'Rubrik poster.', 'LAMPIRAN', 'abaikan',
];

describe('Impor modul ajar sekolah (.docx)', () => {
  it('membaca paragraf dari .docx, termasuk entitas XML', async () => {
    const zip = new JSZip();
    zip.file('word/document.xml', '<w:document><w:body><w:p><w:r><w:t>Unit 1 Seni &amp; Desain</w:t></w:r></w:p><w:p><w:r><w:t xml:space="preserve">Kelas </w:t></w:r><w:r><w:tab/><w:t>X</w:t></w:r></w:p></w:body></w:document>');
    expect(await docxParagraphs(await zip.generateAsync({ type: 'uint8array' }))).toEqual(['Unit 1 Seni & Desain', 'Kelas X']);
    await expect(docxParagraphs(await new JSZip().generateAsync({ type: 'uint8array' }))).rejects.toThrow(/bukan dokumen Word/);
  });
  it('memetakan identitas, pertemuan (menit per kegiatan), kerangka, asesmen; "Refleksi & ..." tidak memotong bagian', () => {
    const m = parseModul(PS);
    expect(m).toMatchObject({ judul: 'Unit 3 Membuat Poster', kelas: 'X', fase: 'E', jpPerPertemuan: 2, menitPerJp: 45, kurang: [] });
    expect(m.pertemuan.map((p) => [p.judul, p.pembukaan[0], p.inti[0], p.penutup[0]])).toEqual([['Mengenal poster', 15, 60, 15], ['Membuat poster', 10, 70, 10]]);
    expect(m.pertemuan[0]!.penutup[1]).toMatch(/exit ticket/);
    expect(m.pertemuan[1]!.tujuan).toMatch(/membuat poster/);
    expect(m).toMatchObject({ pedagogis: 'Model PjBL.', kemitraan: 'Guru BK.', digital: 'Canva.', asesmen: { awal: 'Kuis 3 soal.', proses: 'Observasi.', akhir: 'Rubrik poster.' } });
    expect(m.dpl).toEqual(['Kreativitas', 'Kolaborasi']);
  });
  it('hasilnya modul RUPA yang valid; semester genap terbaca', () => {
    const p = modulKePlan(parseModul(PS), { karya: 'poster', penyusun: 'Guru', sekolah: 'SMA', tahunAjaran: '2026/2027', namaBerkas: 'Unit 3.docx' });
    expect(Plan.safeParse(p).success).toBe(true);
    expect(p.identitas).toMatchObject({ kelas: 'X', fase: 'E', semester: '2', jp_per_pertemuan: 2, menit_per_jp: 45 });
    expect(p.pertemuan).toHaveLength(2);
    expect(p.karya.jenis).toBe('poster');
  });
  it('berkas tanpa struktur modul tidak dikenali', () => {
    expect(parseModul(['Surat undangan rapat', 'Kepada Yth.']).ditemukan).toEqual([]);
  });
});

describe('Rapikan modul sekolah', () => {
  it('judul unit dirapikan dari berbagai format', async () => {
    const { judulUnit } = await import('../../src/lib/modul/impor');
    expect(judulUnit('UNIT: 8 PENCIPTAAN KARYA SENI RUPA TERAPAN')).toEqual({ no: 8, judul: 'Unit 8 Penciptaan Karya Seni Rupa Terapan' });
    expect(judulUnit('Unit: 6 - Seni Rupa dalam Kehidupan Sehari-hari')).toEqual({ no: 6, judul: 'Unit 6 Seni Rupa dalam Kehidupan Sehari-hari' });
    expect(judulUnit('Unit Pembelajaran 5 : Ilustrasi Deskriptif').no).toBe(5);
    expect(judulUnit('Unit: 1. Pengenalan Seni dan Keseharian').judul).toBe('Unit 1 Pengenalan Seni dan Keseharian');
  });
  it('usulan karya per unit', async () => {
    const { usulKarya } = await import('../../src/lib/modul/impor');
    expect(usulKarya('Unit 9 Publikasi Karya Seni Rupa')).toBe('pameran');
    expect(usulKarya('Unit 7 Penciptaan Seni Ilustrasi')).toBe('ilustrasi');
    expect(usulKarya('Unit 3 Penciptaan Karya Kriya')).toBe('kriya');
    expect(usulKarya('Unit 1 Pengenalan Seni dan Keseharian')).toBe('gambar');
  });
});

describe('Sesuaikan menit dengan Data Kelas', () => {
  it('90 → 40 menit sebanding, ditandai, tidak menumpuk tanda bila diulang', async () => {
    const { sesuaikanMenit, TANDA_MENIT } = await import('../../src/lib/modul/impor');
    const m = [{ pembukaan: { menit: 15, isi: 'a' }, inti: { menit: 60, isi: 'kegiatan' }, penutup: { menit: 15, isi: 'c' } }];
    const r = sesuaikanMenit(m, 40);
    expect(r.diubah).toBe(1);
    const x = r.ms[0]!;
    expect(x.pembukaan.menit + x.inti.menit + x.penutup.menit).toBe(40);
    expect(x.inti.isi.startsWith(TANDA_MENIT)).toBe(true);
    const lagi = sesuaikanMenit([{ ...x, inti: { ...x.inti, menit: 50 } }], 40).ms[0]!;
    expect(lagi.inti.isi.split(TANDA_MENIT).length).toBe(2);
    expect(sesuaikanMenit(r.ms, 40).diubah).toBe(0);
  });
});
