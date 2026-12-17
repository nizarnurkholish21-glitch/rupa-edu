import { describe, expect, it } from 'vitest';
import { buatKode, kodeValid, nilaiSoal, papanSkor, poin, rapikanNama, type Pemain } from '@/lib/artlab/bersama';

describe('Main Bersama', () => {
  it('kode 6 angka dan validasinya', () => {
    expect(kodeValid(buatKode(() => 0))).toBe(true);
    expect(kodeValid(buatKode(() => 0.999999))).toBe(true);
    expect(kodeValid('012345')).toBe(false);
    expect(kodeValid('12345')).toBe(false);
  });
  it('nama panggilan dirapikan; tautan dan simbol ditolak', () => {
    expect(rapikanNama('  Rara   Ayu ')).toBe('Rara Ayu');
    expect(rapikanNama('a')).toBeNull();
    expect(rapikanNama('www.x.com')).toBeNull();
    expect(rapikanNama('<b>x</b>')).toBeNull();
  });
  it('poin: lebih cepat lebih besar, beruntun menambah, salah nol', () => {
    expect(poin(true, 0, 20, 1)).toBe(1000);
    expect(poin(true, 20000, 20, 1)).toBe(500);
    expect(poin(true, 10000, 20, 3)).toBe(950);
    expect(poin(true, 0, 20, 9)).toBe(1300);
    expect(poin(false, 0, 20, 5)).toBe(0);
  });
  it('nilai soal: jawaban pertama yang dipakai, beruntun direset bila salah, papan terurut', () => {
    const p: Pemain[] = [{ id: 'a', nama: 'Ani', skor: 0, beruntun: 1 }, { id: 'b', nama: 'Budi', skor: 0, beruntun: 2 }, { id: 'c', nama: 'Cici', skor: 0, beruntun: 0 }];
    const r = nilaiSoal(p, [{ t: 'jawab', id: 'a', i: 0, k: 1, ms: 0 }, { t: 'jawab', id: 'a', i: 0, k: 2, ms: 0 }, { t: 'jawab', id: 'b', i: 0, k: 2, ms: 0 }], 1, 20);
    expect(r.map((x) => [x.id, x.skor, x.beruntun])).toEqual([['a', 1100, 2], ['b', 0, 0], ['c', 0, 0]]);
    expect(papanSkor(r).map((x) => x.id)).toEqual(['a', 'b', 'c']);
  });
});
