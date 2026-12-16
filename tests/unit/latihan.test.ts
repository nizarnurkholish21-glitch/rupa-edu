import { describe, expect, it } from 'vitest';
import { JENJANG, MODE, PAKET, keBankArena, soalCepat } from '@/lib/artlab/latihan';
import { jawabTambang, tambangAwal, TAMBANG_MENANG } from '@/lib/artlab/latihan/types';

describe('Art Lab: paket latihan per jenjang', () => {
  it('setiap jenjang punya minimal 3 topik dan slug unik', () => {
    for (const j of JENJANG) expect(PAKET.filter((p) => p.jenjang === j.id).length).toBeGreaterThanOrEqual(3);
    expect(new Set(PAKET.map((p) => p.slug)).size).toBe(PAKET.length);
  });

  it.each(PAKET.map((p) => [p.slug, p] as const))('%s: isi lengkap dan valid untuk semua mode', (_s, p) => {
    expect(p.soal.length).toBeGreaterThanOrEqual(10);
    expect(p.bs.length).toBeGreaterThanOrEqual(6);
    expect(p.pasangan.length).toBeGreaterThanOrEqual(6);
    expect(p.kata.length).toBeGreaterThanOrEqual(6);
    const nOpsi = p.jenjang === 'sd-a' ? 3 : 4;
    for (const [q, opsi, bahas] of p.soal) {
      expect(opsi, q).toHaveLength(nOpsi);
      expect(new Set(opsi).size, q).toBe(opsi.length);
      expect(bahas.length, q).toBeGreaterThan(5);
    }
    expect(new Set(p.soal.map(([q]) => q)).size).toBe(p.soal.length);
    expect(new Set(p.pasangan.map(([a]) => a)).size).toBe(p.pasangan.length);
    for (const [, k] of p.kelompok.item) expect(k).toBeLessThan(p.kelompok.kelompok.length);
    for (let k = 0; k < p.kelompok.kelompok.length; k++) expect(p.kelompok.item.some(([, x]) => x === k)).toBe(true);
    expect(p.urutan.langkah.length).toBeGreaterThanOrEqual(4);
    for (const [kata] of p.kata) expect(kata).toMatch(/^[A-Z]{3,12}$/);
    expect(new Set(p.bs.map(([, b]) => b)).size).toBe(2); // ada pernyataan benar dan salah
  });

  it('paket bisa dipakai bank Arena dan Tarik Tambang (kunci menunjuk jawaban benar setelah diacak)', () => {
    const p = PAKET[0]!;
    const bank = keBankArena(p);
    expect(bank.soal!.every((s) => s.jawab === 0 && s.opsi[0] === p.soal.find(([q]) => q === s.q)![1][0])).toBe(true);
    const balik = <T,>(xs: readonly T[]) => [...xs].reverse();
    const cepat = soalCepat(p, balik);
    for (const s of cepat) {
      const asli = p.soal.find(([q]) => q === s.q);
      if (asli) expect(s.opsi[s.jawab]).toBe(asli[1][0]);
      else expect(s.opsi).toEqual(['Benar', 'Salah']);
    }
    expect(MODE.length).toBe(8);
  });

  it('Tarik Tambang: benar menarik tali, salah mengunci tim, dua salah lanjut soal, menang di garis', () => {
    let r = jawabTambang(tambangAwal(), 'a', false);
    expect(r).toEqual({ s: { posisi: 0, terkunci: ['a'], selesai: false, pemenang: null }, soalSelesai: false });
    expect(jawabTambang(r.s, 'a', true).soalSelesai).toBe(false); // tim terkunci tidak bisa menjawab
    r = jawabTambang(r.s, 'b', false);
    expect(r.soalSelesai).toBe(true);
    expect(r.s.terkunci).toEqual([]);
    let s = tambangAwal();
    for (let i = 0; i < TAMBANG_MENANG; i++) s = jawabTambang(s, 'b', true).s;
    expect(s).toMatchObject({ posisi: TAMBANG_MENANG, selesai: true, pemenang: 'b' });
  });
});
