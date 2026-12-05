import { describe, expect, it } from 'vitest';
import { bagiSebanding, rapikanTp, usulElemen } from '../../src/lib/administrasi/rapikan';
import { TP_SEKOLAH } from '../../src/lib/administrasi/referensi-sekolah';

const CP = ['Mengalami (Experiencing)', 'Merefleksikan (Reflecting)', 'Berpikir dan Bekerja Artistik (Thinking and Working Artistically)', 'Menciptakan (Making/ Creating)', 'Berdampak (Impacting)'];

describe('Merapikan TP', () => {
  it('bagi sebanding: total tepat, minimal 1, urutan bobot terjaga', () => {
    const r = bagiSebanding([1, 1, 3, 2, 2], 36);
    expect(r.reduce((a, b) => a + b, 0)).toBe(36);
    expect(r[2]).toBeGreaterThan(r[0]!);
    expect(bagiSebanding([5, 5], 1)).toEqual([1, 1]);
    expect(bagiSebanding([0, 0, 0], 9)).toEqual([3, 3, 3]);
  });
  it('usulan elemen memakai nama elemen CP persis', () => {
    expect(usulElemen('Mengidentifikasi unsur seni rupa; mengamati benda', CP)).toEqual(['Mengalami (Experiencing)']);
    expect(usulElemen('Merancang sketsa lalu membuat karya', CP)).toEqual(expect.arrayContaining(['Berpikir dan Bekerja Artistik (Thinking and Working Artistically)', 'Menciptakan (Making/ Creating)']));
    expect(usulElemen('Publikasi karya pada pameran', CP)[0]).toBe('Berdampak (Impacting)');
  });
  it('TP sekolah kelas X: elemen terisi, JP tiap semester = minggu efektif × JP per minggu', () => {
    const r = rapikanTp(TP_SEKOLAH.X, { namaElemenCp: CP, jpTersedia: { 1: 34, 2: 36 } });
    expect(r.tp.every((t) => t.elemen.length >= 1)).toBe(true);
    expect(r.tp.filter((t) => t.semester === 1).reduce((a, t) => a + t.jp, 0)).toBe(34);
    expect(r.tp.filter((t) => t.semester === 2).reduce((a, t) => a + t.jp, 0)).toBe(36);
    expect(r.catatan.join(' ')).toMatch(/semester 1: 9 → 34/);
    expect(r.tp[0]!.sumber).toMatch(/usulan RUPA/);
  });
  it('elemen yang sudah diisi guru tidak diubah; tanpa kalender JP tetap', () => {
    const tp = [{ ...TP_SEKOLAH.XII[0]!, elemen: ['Merefleksikan (Reflecting)'] }];
    const r = rapikanTp(tp, { namaElemenCp: CP });
    expect(r.tp[0]!.elemen).toEqual(['Merefleksikan (Reflecting)']);
    expect(r.tp[0]!.jp).toBe(tp[0]!.jp);
  });
});

describe('Modul per Data Kelas', () => {
  it('membaca kelas dari identitas modul', async () => {
    const { angkaKelas } = await import('../../src/lib/administrasi/rapikan');
    expect(angkaKelas('XII')).toBe(12);
    expect(angkaKelas('X / Fase E')).toBe(10);
    expect(angkaKelas('Kelas XI')).toBe(11);
    expect(angkaKelas('I')).toBe(1);
    expect(angkaKelas('11 SMA')).toBe(11);
    expect(angkaKelas('')).toBeNull();
  });
  it('modul kelas lain tidak ikut perangkat Data Kelas', async () => {
    const { modulCocokKelas } = await import('../../src/lib/administrasi/rapikan');
    expect(modulCocokKelas('X', 'X')).toBe(true);
    expect(modulCocokKelas('XII', 'X')).toBe(false);
    expect(modulCocokKelas('XI', 'XII')).toBe(false);
    expect(modulCocokKelas('I', 'X')).toBe(false);
    expect(modulCocokKelas('', 'XI')).toBe(true);
  });
});
