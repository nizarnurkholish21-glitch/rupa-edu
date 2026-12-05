/**
 * RUPA-PORTOFOLIO: PDF portofolio karya siswa (pdf-lib, MIT). Murni: menerima data yang sudah diambil
 * dengan sesi pengguna (RLS menentukan apa yang boleh), tidak mengakses jaringan sendiri.
 */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

export interface KaryaPortofolio {
  judul: string; tanggal: string | null; teknik: string; bahan: string; cerita: string;
  foto: Uint8Array[]; nilai?: number | null; umpanBalik?: string | null;
}
export interface DataPortofolio { nama: string; kelas?: string | null; dibuat: string; karya: KaryaPortofolio[] }

/** Helvetica standar hanya mengenal WinAnsi: ganti tanda kutip/pisah tipografis, buang karakter lain (emoji, aksara non-Latin). */
export function amanWinAnsi(s: string): string {
  return s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...')
    .replace(/\r/g, '').replace(/\t/g, ' ').replace(/[^\n\x20-\x7E -ÿ]/g, '');
}

export function bungkus(teks: string, font: PDFFont, size: number, lebar: number): string[] {
  const out: string[] = [];
  for (const par of amanWinAnsi(teks).split('\n')) {
    let baris = '';
    for (const kata of par.split(/\s+/).filter(Boolean)) {
      const coba = baris ? `${baris} ${kata}` : kata;
      if (font.widthOfTextAtSize(coba, size) <= lebar) { baris = coba; continue; }
      if (baris) out.push(baris);
      let k = kata;
      while (font.widthOfTextAtSize(k, size) > lebar) { let n = k.length - 1; while (n > 1 && font.widthOfTextAtSize(k.slice(0, n), size) > lebar) n--; out.push(k.slice(0, n)); k = k.slice(n); }
      baris = k;
    }
    out.push(baris);
  }
  return out;
}

const A4: [number, number] = [595.28, 841.89];
const M = 50;

export async function buatPortofolioPdf(d: DataPortofolio): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(amanWinAnsi(`Portofolio karya - ${d.nama}`)); doc.setCreator('RUPA EDU'); doc.setProducer('RUPA EDU (pdf-lib)');
  const reg = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.1, 0.1, 0.12), muted = rgb(0.38, 0.38, 0.42);
  const W = A4[0] - 2 * M;
  let page: PDFPage = doc.addPage(A4); let y = A4[1] - M;
  const baru = () => { page = doc.addPage(A4); y = A4[1] - M; };
  const tulis = (t: string, o: { size?: number; font?: PDFFont; color?: ReturnType<typeof rgb>; gap?: number } = {}) => {
    const size = o.size ?? 10.5, font = o.font ?? reg;
    for (const l of bungkus(t, font, size, W)) { if (y - size < M) baru(); page.drawText(l, { x: M, y: y - size, size, font, color: o.color ?? ink }); y -= size * 1.35; }
    y -= o.gap ?? 4;
  };

  // Sampul
  y = A4[1] - 200;
  tulis('Portofolio Karya Seni Rupa', { size: 26, font: bold, gap: 10 });
  tulis(d.nama, { size: 18, font: bold });
  if (d.kelas) tulis(d.kelas, { size: 13, color: muted });
  tulis(`${d.karya.length} karya · disusun ${d.dibuat}`, { size: 11, color: muted, gap: 24 });
  tulis('Dihasilkan dari Jejak Karya RUPA EDU. Hak cipta setiap karya tetap milik pembuatnya.', { size: 9.5, color: muted });

  if (!d.karya.length) { baru(); tulis('Belum ada karya di Jejak Karya.', { size: 12 }); }
  for (const [i, k] of d.karya.entries()) {
    baru();
    tulis(`${i + 1}. ${k.judul}`, { size: 17, font: bold, gap: 6 });
    const meta = [k.tanggal && `Dibuat: ${k.tanggal}`, k.teknik && `Teknik: ${k.teknik}`, k.bahan && `Bahan: ${k.bahan}`].filter(Boolean).join('   ·   ');
    if (meta) tulis(meta, { size: 9.5, color: muted, gap: 10 });
    for (const bytes of k.foto) {
      let img;
      try { img = await doc.embedJpg(bytes); } catch { try { img = await doc.embedPng(bytes); } catch { continue; } }
      const s = Math.min(W / img.width, 330 / img.height, 1.5);
      const w = img.width * s, h = img.height * s;
      if (y - h < M) baru();
      page.drawImage(img, { x: M + (W - w) / 2, y: y - h, width: w, height: h });
      y -= h + 12;
    }
    if (k.cerita.trim()) { tulis('Cerita proses dan refleksi', { size: 11, font: bold }); tulis(k.cerita, { gap: 10 }); }
    if (k.nilai != null || (k.umpanBalik ?? '').trim()) {
      tulis('Penilaian guru', { size: 11, font: bold });
      if (k.nilai != null) tulis(`Nilai: ${k.nilai}`);
      if ((k.umpanBalik ?? '').trim()) tulis(`Umpan balik: ${k.umpanBalik}`);
    }
  }
  const pages = doc.getPages();
  pages.forEach((p, n) => { if (n > 0) p.drawText(amanWinAnsi(`${d.nama} · Portofolio RUPA EDU · ${n + 1}/${pages.length}`), { x: M, y: 24, size: 8, font: reg, color: muted }); });
  return doc.save();
}

export const namaBerkas = (s: string) => s.normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'siswa';
