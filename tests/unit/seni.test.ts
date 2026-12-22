import { describe, expect, it } from 'vitest';
import { rng } from '@/lib/artlab/common';
import { acakPuzzle, bobot, cekLabel, geser, miring, puzzleSelesai, seimbang, SELESAI, SOAL_TIMBANG } from '@/lib/artlab/seni';

describe('Game seni rupa', () => {
  it('bobot visual: besar dan gelap lebih berat; papan seimbang bila torsi ~0', () => {
    expect(bobot({ id: 'a', ukuran: 2, gelap: true })).toBeGreaterThan(bobot({ id: 'b', ukuran: 2, gelap: false }));
    const b = { id: 'x', ukuran: 2 as const, gelap: false };
    expect(seimbang([{ benda: b, x: -2 }, { benda: b, x: 2 }])).toBe(true);
    expect(miring([{ benda: b, x: 4 }])).toBe(18);
  });
  it('setiap soal timbang punya jawaban di sisi kanan (x 1..4)', () => {
    for (const s of SOAL_TIMBANG) {
      const ok = s.tersedia.some((b) => [1, 2, 3, 4].some((x) => seimbang([...s.kiri, { benda: b, x }])));
      expect(ok).toBe(true);
    }
  });
  it('puzzle: geser hanya ke kotak kosong yang bertetangga; acakan selalu bisa diselesaikan dan tidak langsung selesai', () => {
    expect(geser(SELESAI, 0)).toEqual(SELESAI);
    expect(geser(SELESAI, 7)).toEqual([0, 1, 2, 3, 4, 5, 6, 8, 7]);
    for (let s = 1; s < 30; s++) {
      const p = acakPuzzle(rng(s));
      expect(puzzleSelesai(p)).toBe(false);
      let inv = 0; const a = p.filter((v) => v !== 8);
      for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i]! > a[j]!) inv++;
      expect(inv % 2).toBe(0); // 3×3 terpecahkan bila jumlah inversi genap
    }
  });
  it('label gambar dinilai per titik', () => {
    expect(cekLabel([{ id: 'a', x: 0, y: 0, label: 'Merah' }, { id: 'b', x: 0, y: 0, label: 'Biru' }], { a: 'Merah', b: 'Kuning' })).toEqual([true, false]);
  });
});
