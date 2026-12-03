import { describe, expect, it } from 'vitest';
import { CONTOH, JENIS_ARENA, parseArena } from '../../src/lib/artlab/arena-guru';

describe('Set soal Arena buatan guru', () => {
  it.each(Object.keys(JENIS_ARENA) as (keyof typeof JENIS_ARENA)[])('contoh %s terbaca', (j) => {
    const teks = j === 'kuis' ? `${CONTOH.kuis}\n\nApa itu tekstur?\n* sifat permukaan\n- warna\n- garis` : CONTOH[j];
    const r = parseArena(j, teks);
    if ('error' in r) throw new Error(r.error);
    expect(r.n).toBeGreaterThanOrEqual(3);
  });
  it('kuis: jawaban benar wajib satu, pilihan 2–4, baris asing ditolak', () => {
    const ok = parseArena('kuis', 'Soal satu?\n* a\n- b\n\nSoal dua?\n- a\n* b\n> karena b\n\nSoal tiga?\n* x\n- y');
    expect('ok' in ok && 'soal' in ok.ok && ok.ok.soal[1]).toMatchObject({ jawab: 1, bahas: 'karena b' });
    expect(parseArena('kuis', 'Soal satu?\n- a\n- b\n\nSoal dua?\n* a\n- b\n\nSoal tiga?\n* a\n- b')).toMatchObject({ error: expect.stringMatching(/Soal 1.*jawaban benar/) });
    expect(parseArena('kuis', 'Soal satu?\n* a\n* b\n\nSoal dua?\n* a\n- b\n\nSoal tiga?\n* a\n- b')).toMatchObject({ error: expect.stringMatching(/satu jawaban benar/) });
    expect(parseArena('kuis', 'Soal satu?\na\n* b')).toMatchObject({ error: expect.stringMatching(/harus diawali/) });
  });
  it('kelompok: nama kelompok harus dari baris pertama; kata: hanya huruf', () => {
    expect(parseArena('kelompok', 'Kelompok: A | B\nx = A\ny = B\nz = C\nw = A')).toMatchObject({ error: expect.stringMatching(/"C"/) });
    expect(parseArena('kata', 'WARNA = a\nGARIS 2 = b\nRUANG = c\nBIDANG = d')).toMatchObject({ error: expect.stringMatching(/A–Z/) });
    const r = parseArena('kata', 'warna = a\nGaris = b\nruang = c\nbidang = d');
    expect('ok' in r && 'kata' in r.ok && r.ok.kata.map((k) => k.kata)).toEqual(['WARNA', 'GARIS', 'RUANG', 'BIDANG']);
  });
  it('urut: nomor di depan dibuang; minimal 3 langkah', () => {
    const r = parseArena('urut', '1. sketsa\n2) cukil\n3. cetak\n> catatan');
    expect('ok' in r && 'set' in r.ok && 'urutan' in r.ok.set && r.ok.set.urutan).toEqual(['sketsa', 'cukil', 'cetak']);
    expect(parseArena('urut', 'a\nb')).toHaveProperty('error');
  });
});
