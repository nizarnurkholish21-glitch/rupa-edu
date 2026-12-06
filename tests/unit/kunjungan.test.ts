import { describe, expect, it } from 'vitest';
import { bagianDariJalur } from '../../src/lib/kunjungan/bagian';

describe('Bagian kunjungan', () => {
  it('memetakan jalur ke bagian', () => {
    expect(bagianDariJalur('/')).toBe('beranda');
    expect(bagianDariJalur('/art-lab/warna')).toBe('artlab');
    expect(bagianDariJalur('/perpustakaan/buku-x')).toBe('perpustakaan');
    expect(bagianDariJalur('/pengetahuan/batik')).toBe('pengetahuan');
    expect(bagianDariJalur('/nusantara/aceh')).toBe('nusantara');
    expect(bagianDariJalur('/privasi')).toBe('lain');
  });
});
