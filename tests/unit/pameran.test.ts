import { describe, expect, it } from 'vitest';
import { cekGlb, keadaanTayang, ukuranTeks } from '@/lib/pameran/types';

describe('Pameran 3D: bantuan tipe', () => {
  it('ukuran karya 2D dan 3D ditulis dengan koma desimal', () => {
    expect(ukuranTeks({ dimensi: '2D', lebar_cm: 60, tinggi_cm: 80.5, dalam_cm: null })).toBe('60 × 80,5 cm');
    expect(ukuranTeks({ dimensi: '3D', lebar_cm: 30, tinggi_cm: 45, dalam_cm: 20 })).toBe('30 × 20 × 45 cm');
  });
  it('keadaan tayang dari jadwal: terjadwal, berjalan, arsip; selain disetujui tidak tayang', () => {
    const p = { status: 'disetujui' as const, mulai: '2026-12-10T00:00:00Z', selesai: '2026-12-20T00:00:00Z' };
    expect(keadaanTayang(p, Date.parse('2026-12-09T00:00:00Z'))).toBe('terjadwal');
    expect(keadaanTayang(p, Date.parse('2026-12-15T00:00:00Z'))).toBe('berjalan');
    expect(keadaanTayang(p, Date.parse('2026-12-21T00:00:00Z'))).toBe('arsip');
    expect(keadaanTayang({ ...p, status: 'diajukan' })).toBeNull();
  });
  it('model .glb diperiksa dari kepala berkas, bukan dari nama saja', async () => {
    const glb = new File([new Uint8Array([0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0])], 'patung.glb');
    expect(await cekGlb(glb)).toBeNull();
    expect(await cekGlb(new File([new Uint8Array([1, 2, 3, 4, 2, 0, 0, 0])], 'palsu.glb'))).toMatch(/tidak valid/);
    expect(await cekGlb(new File(['x'], 'patung.obj'))).toMatch(/\.glb/);
  });
});
