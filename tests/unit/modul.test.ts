import { KARYA } from '../../src/lib/modul/karya';
import { describe, expect, it } from 'vitest';
import { distribute, extractSubbab, generatePlan, meetingMinutes, splitMinutes } from '../../src/lib/modul/generate';
import { Plan } from '../../src/lib/modul/types';

const base = { buku: 'Seni Rupa untuk SMP Kelas VII', bab: 'Menggambar Flora dan Fauna', halaman: '1–24', penerbit: 'Kemendikbudristek', tahun: '2021', karya: 'gambar', fase: 'D', kelas: 'VII', semester: '1', mapel: 'Seni Rupa', sekolah: 'SMP Demo', penyusun: 'Guru', jp: 1, menit: 40, tahunAjaran: '2026/2027' };

describe('alur modul per bab', () => {
  it('membaca subbab A., B., C. berurutan dan melewati daftar lain', () => {
    const pages = ['Bab I\nA. Tujuan Pembelajaran\nA. Pengertian Gambar Flora\nlorem\n1. Langkah', 'B. Teknik Menggambar\nC. Langkah Menggambar Fauna\nB. Salah urut', 'D. Rangkuman'];
    expect(extractSubbab(pages)).toEqual(['Pengertian Gambar Flora', 'Teknik Menggambar', 'Langkah Menggambar Fauna']);
  });
  it('menit per pertemuan tepat 40 (5 + 30 + 5) dan bisa untuk 2 JP', () => {
    expect(splitMinutes(40)).toEqual([5, 30, 5]);
    expect(splitMinutes(80).reduce((a, b) => a + b)).toBe(80);
    expect(distribute(['a', 'b', 'c', 'd', 'e'], 2)).toEqual([['a', 'b', 'c'], ['d', 'e']]);
  });
  it('4 atau 5 pertemuan, selalu diakhiri merancang dan menyelesaikan karya; lolos validasi', () => {
    for (const n of [4, 5] as const) {
      const p = generatePlan({ ...base, pertemuan: n, subbab: ['Pengertian', 'Teknik', 'Langkah', 'Apresiasi'] });
      expect(Plan.safeParse(p).success).toBe(true);
      expect(p.pertemuan).toHaveLength(n);
      expect(p.pertemuan.every((m) => meetingMinutes(m) === 40)).toBe(true);
      expect(p.pertemuan.at(-2)!.judul).toMatch(/Merancang karya/);
      expect(p.pertemuan.at(-1)!.judul).toMatch(/Berkarya/);
      expect(p.pertemuan[0]!.pembukaan.isi).toMatch(/doa/);
      expect(p.rubrik.reduce((a, r) => a + r.skor_maks, 0)).toBe(100);
    }
  });
  it('tanpa subbab tetap menghasilkan materi; jenis karya menentukan alat & bahan', () => {
    const p = generatePlan({ ...base, pertemuan: 4, subbab: [], karya: 'batik' });
    expect(p.pertemuan).toHaveLength(4);
    expect(p.karya.alat_bahan).toMatch(/canting/);
    expect(p.desain.digital).toMatch(/art-lab\/batik/);
  });
});

import { planDocx } from '../../src/lib/modul/docx';
describe('ekspor Word', () => {
  it('menghasilkan berkas .docx (zip) berisi judul bab dan LKPD', async () => {
    const p = generatePlan({ ...base, pertemuan: 4, subbab: ['Pengertian'] });
    const buf = await planDocx(p, 'Modul Bab 1');
    expect(buf.subarray(0, 2).toString()).toBe('PK');
    const JSZip = (await import('jszip')).default;
    const xml = await (await JSZip.loadAsync(buf)).file('word/document.xml')!.async('string');
    expect(xml).toContain('Menggambar Flora dan Fauna');
    expect(xml).toContain('LKPD');
    expect(xml).toContain('Pembukaan');
  });
});

import { planPrompt } from '../../src/lib/modul/prompt';
describe('perangkat per pertemuan dan salinan untuk Claude', () => {
  it('setiap pertemuan berisi doa, pretest, video, slide, games, posttest, doa penutup', () => {
    const p = generatePlan({ ...base, pertemuan: 5, subbab: ['Pengertian', 'Teknik', 'Langkah'] });
    for (const m of p.pertemuan) {
      expect(m.pembukaan.isi).toMatch(/doa sebelum belajar/i); expect(m.pembukaan.isi).toMatch(/pretest/i);
      expect(m.penutup.isi).toMatch(/posttest 5–10 soal/); expect(m.penutup.isi).toMatch(/Doa penutup/);
      expect(m.perangkat.video_pemantik).toMatch(/Video pemantik/); expect(m.perangkat.slide_materi).toBeTruthy(); expect(m.perangkat.games).toBeTruthy();
    }
  });
  it('salinan prompt memuat instruksi Canvas, larangan mengarang tautan, dan bisa per pertemuan', () => {
    const p = generatePlan({ ...base, pertemuan: 4, subbab: ['Pengertian'] });
    const all = planPrompt(p, 'Bab 1'), one = planPrompt(p, 'Bab 1', 2);
    expect(all).toMatch(/Canvas/); expect(all).toMatch(/JANGAN mengarang tautan/); expect(all).toContain('Pertemuan 4');
    expect(one).toContain('Pertemuan 3'); expect(one).not.toContain('### Pertemuan 1');
  });
});

describe('Pilihan karya akhir dan fase', () => {
  it('id karya unik, tiap karya lengkap, dan id lama tetap ada', async () => {
    const { KARYA, KATEGORI_KARYA } = await import('../../src/lib/modul/karya');
    const ids = KARYA.map((k) => k.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(KARYA.length).toBeGreaterThanOrEqual(40);
    for (const lama of ['gambar', 'lukis', 'batik', 'cetak', 'anyaman', 'mozaik', 'patung', 'poster', 'kriya']) expect(ids).toContain(lama);
    for (const k of KARYA) { expect(k.langkah.length).toBeGreaterThanOrEqual(4); expect(k.kriteria).toHaveLength(5); expect(KATEGORI_KARYA).toContain(k.kategori); }
    for (const kat of KATEGORI_KARYA) expect(KARYA.filter((k) => k.kategori === kat).length).toBeGreaterThanOrEqual(3);
  });
  it('saring fase: batik bukan untuk fase A, gambar untuk semua fase', async () => {
    const { karyaById, cocokFase, FASE } = await import('../../src/lib/modul/karya');
    expect(cocokFase(karyaById('batik'), 'A')).toBe(false);
    expect(cocokFase(karyaById('batik'), 'E')).toBe(true);
    expect(['A', 'B', 'C', 'D', 'E', 'F'].every((f) => cocokFase(karyaById('gambar'), f))).toBe(true);
    expect(FASE.flatMap((f) => f.kelas)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });
  it('karya baru menghasilkan modul yang lolos validasi', () => {
    const p = generatePlan({ ...base, pertemuan: 4, subbab: [], karya: 'stop-motion' });
    expect(p.karya.alat_bahan).toMatch(/stop-motion/);
    expect(Plan.safeParse(p).success).toBe(true);
  });
  it('tidak ada kata "karya karya" di judul atau deskripsi karya akhir untuk semua pilihan', () => {
    for (const k of KARYA) {
      const p = generatePlan({ ...base, pertemuan: 4, subbab: [], karya: k.id });
      expect(`${p.karya.judul} ${p.karya.deskripsi}`).not.toMatch(/karya\s+karya/i);
    }
  });
});
