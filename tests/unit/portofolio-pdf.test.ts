import { describe, expect, it } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { amanWinAnsi, bungkus, buatPortofolioPdf, namaBerkas } from '../../src/lib/portofolio/pdf';

// JPEG 1x1 piksel (data uji buatan sendiri)
const JPG = Uint8Array.from(Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64'));

describe('Portofolio PDF', () => {
  it('karakter di luar WinAnsi dibersihkan, tanda kutip tipografis diganti', () => {
    expect(amanWinAnsi('“Batik” – karya 🎨 é')).toBe('"Batik" - karya  é');
  });
  it('teks dibungkus sesuai lebar, kata sangat panjang dipotong', async () => {
    const f = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
    const l = bungkus('a'.repeat(300), f, 10, 100);
    expect(l.length).toBeGreaterThan(3);
    for (const x of l) expect(f.widthOfTextAtSize(x, 10)).toBeLessThanOrEqual(100);
  });
  it('menghasilkan PDF: sampul + satu halaman per karya, foto rusak dilewati', async () => {
    const pdf = await buatPortofolioPdf({ nama: 'Siswa Demo', kelas: 'XII-1', dibuat: '5 Desember 2026', karya: [
      { judul: 'Poster tipografi', tanggal: '2026-11-01', teknik: 'Digital', bahan: 'Tablet', cerita: 'Proses… “sketsa” dulu.', foto: [JPG, new Uint8Array([1, 2, 3])], nilai: 88, umpanBalik: 'Komposisi seimbang.' },
      { judul: 'Batik ikat celup', tanggal: null, teknik: '', bahan: '', cerita: '', foto: [] },
    ] });
    const d = await PDFDocument.load(pdf);
    expect(d.getPageCount()).toBe(3);
    expect(d.getTitle()).toContain('Siswa Demo');
  });
  it('nama berkas aman', () => expect(namaBerkas('Aisyah Putri, S.')).toBe('Aisyah-Putri-S'));
});
