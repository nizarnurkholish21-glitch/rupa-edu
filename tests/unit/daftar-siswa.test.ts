import { describe, expect, it } from 'vitest';
import { normalizeCode, parseDaftarSiswa, prettyKodeSiswa } from '../../src/lib/lms/format';

describe('Daftar siswa berkode', () => {
  it('kode 8 dan 10 karakter diterima, lainnya ditolak', () => {
    expect(normalizeCode('abcd-2345')).toBe('ABCD2345');
    expect(normalizeCode('abcde-23456')).toBe('ABCDE23456');
    expect(normalizeCode('abc-123')).toBeNull();
    expect(prettyKodeSiswa('ABCDE23456')).toBe('ABCDE-23456');
  });
  it('tempelan dari Excel: judul diabaikan, nomor urut dibuang, rombel bawaan', () => {
    const r = parseDaftarSiswa('Nama\tRombel\n1. Aisyah Putri\tXII-1\nBima  Sakti\n', 'XII-2');
    expect(r).toEqual({ ok: [{ nama: 'Aisyah Putri', rombel: 'XII-1' }, { nama: 'Bima Sakti', rombel: 'XII-2' }] });
  });
  it('menolak NIS/surel (data minimal) dan daftar terlalu panjang', () => {
    expect(parseDaftarSiswa('Aisyah\t0012345678', 'X')).toHaveProperty('error');
    expect(parseDaftarSiswa('aisyah@contoh.sch.id', 'X')).toHaveProperty('error');
    expect(parseDaftarSiswa(Array.from({ length: 61 }, (_, i) => `Siswa ${String.fromCharCode(65 + (i % 26))}`).join('\n'), 'X')).toHaveProperty('error');
  });
});
