import { describe, expect, it } from 'vitest';
import { parsePerencanaan } from '../../src/lib/administrasi/perencanaan';
import { MODUL_SEKOLAH, TP_SEKOLAH } from '../../src/lib/administrasi/referensi-sekolah';

describe('TP dari dokumen perangkat sekolah', () => {
  it.each(['X', 'XI', 'XII'] as const)('kelas %s lolos validasi RUPA-PERENCANAAN, kode unik, dua semester', (t) => {
    const r = parsePerencanaan(JSON.stringify({ rupa_perencanaan: 1, tp: TP_SEKOLAH[t] }));
    if ('error' in r) throw new Error(r.error);
    expect(r.ok.tp.length).toBe(TP_SEKOLAH[t].length);
    expect(new Set(r.ok.tp.map((x) => x.semester))).toEqual(new Set([1, 2]));
    expect(r.ok.tp.every((x) => x.kode.startsWith(t === 'X' ? '10.' : t === 'XI' ? '11.' : '12.'))).toBe(true);
    expect(r.ok.tp.every((x) => !/…$/.test(x.tujuan))).toBe(true);
  });
  it('jumlah TP dan modul sesuai dokumen', () => {
    expect([TP_SEKOLAH.X.length, TP_SEKOLAH.XI.length, TP_SEKOLAH.XII.length]).toEqual([10, 16, 9]);
    expect([MODUL_SEKOLAH.X.length, MODUL_SEKOLAH.XI.length, MODUL_SEKOLAH.XII.length]).toEqual([10, 5, 9]);
  });
});
