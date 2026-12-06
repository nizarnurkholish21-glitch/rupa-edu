import { describe, expect, it } from 'vitest';
import { normalizeCode, prettyKodeSiswa } from '../../src/lib/lms/format';

describe('Daftar siswa berkode', () => {
  it('kode 8 dan 10 karakter diterima, lainnya ditolak', () => {
    expect(normalizeCode('abcd-2345')).toBe('ABCD2345');
    expect(normalizeCode('abcde-23456')).toBe('ABCDE23456');
    expect(normalizeCode('abc-123')).toBeNull();
    expect(prettyKodeSiswa('ABCDE23456')).toBe('ABCDE-23456');
  });
});
