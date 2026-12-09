import { describe, expect, it } from 'vitest';
import { Lkpd, templateLkpd } from '../../src/lib/lkpd/lkpd';

describe('Pembuat LKPD', () => {
  it('template bab mengisi tujuan dari TP dan menyesuaikan kelas rendah', () => {
    const t = templateLkpd({ kelas: 1, jenjang: 'SD', babNomor: 'I', babJudul: 'Eksplorasi Media', tp: ['Menggunakan variasi alat dan bahan.'], materi: ['Gunting'], sumber: 'Buku X' });
    expect(t.tujuan).toBe('Peserta didik mampu menggunakan variasi alat dan bahan.');
    expect(t.petunjuk).toMatch(/Dengarkan penjelasan guru/);
    expect(t.kolom.split('|').length).toBe(4);
  });
  it('isian dipecah per baris, kolom dibatasi 6, judul wajib', () => {
    const p = Lkpd.safeParse({ judul: 'LKPD Uji', tujuan: 'a\n\nb', petunjuk: 'x', langkah: '1\n2', kolom: 'No|A|B|C|D|E|F|G', baris: '3', refleksi: 'r', rubrik: 'k' });
    expect(p.success && p.data.tujuan).toEqual(['a', 'b']);
    expect(p.success && p.data.kolom.length).toBe(6);
    expect(Lkpd.safeParse({ judul: '', tujuan: '', petunjuk: '', langkah: '', kolom: '', refleksi: '', rubrik: '' }).success).toBe(false);
  });
});
