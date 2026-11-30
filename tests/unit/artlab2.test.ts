import { describe, expect, it } from 'vitest';
import { rng } from '../../src/lib/artlab/common';
import { PAINTS, deltaE, mixPaints, paintTarget, similarity } from '../../src/lib/artlab/paint';
import { holdsTogether, longestFloat, weave, weaveQuestion } from '../../src/lib/artlab/weave';
import { mirrorH, printOf, printScore } from '../../src/lib/artlab/print';
import { isSorted, sphereShade, castOffset, valueScale, zone } from '../../src/lib/artlab/light';
import { mirrored } from '../../src/lib/artlab/symmetry';
import { CLOTH, DYES, dye, lorod } from '../../src/lib/artlab/batik';

describe('Tebak Warna (campur cat)', () => {
  it('kuning + biru = kehijauan; + putih lebih terang; + hitam lebih gelap', () => {
    const g = mixPaints([0, 1, 1, 0, 0])!;
    expect(g[1]).toBeGreaterThan(g[0]); expect(g[1]).toBeGreaterThan(g[2]);
    const light = mixPaints([0, 1, 1, 1, 0])!, dark = mixPaints([0, 1, 1, 0, 1])!;
    expect(light[1]).toBeGreaterThan(g[1]); expect(dark[1]).toBeLessThan(g[1]);
    expect(mixPaints([0, 0, 0, 0, 0])).toBeNull();
  });
  it('takaran sama persis = 100% mirip; takaran sebanding juga sama', () => {
    const t = paintTarget(rng(5), 'smp');
    expect(similarity(deltaE(t.color, mixPaints(t.parts)!))).toBe(100);
    expect(deltaE(mixPaints([1, 2, 0, 0, 0])!, mixPaints([2, 4, 0, 0, 0])!)).toBeLessThan(0.01);
    expect(deltaE(PAINTS[0]!.c, PAINTS[2]!.c)).toBeGreaterThan(30);
  });
});

describe('Anyaman', () => {
  it('pola dasar benar dan kokoh', () => {
    expect(weave('tunggal', 4, 2)).toEqual([[true, false, true, false], [false, true, false, true]]);
    expect(weave('kepang2', 4, 1)[0]).toEqual([true, true, false, false]);
    for (const k of ['tunggal', 'kepang2', 'kepang3', 'silang'] as const) expect(holdsTogether(weave(k))).toBe(true);
    expect(longestFloat(weave('tunggal'))).toBe(1);
    expect(longestFloat(weave('kepang3'))).toBe(3);
  });
  it('anyaman tanpa silang terdeteksi lepas', () => {
    const w = weave('tunggal', 4, 4); w[1] = [true, true, true, true];
    expect(holdsTogether(w)).toBe(false);
  });
  it('soal SD hanya tunggal/kepang dua', () => {
    for (let s = 1; s < 50; s++) expect(['tunggal', 'kepang2']).toContain(weaveQuestion(rng(s), 'sd').answer);
  });
});

describe('Cetak cukil', () => {
  const w = 3;
  const carved = [true, false, false, true, true, false]; // 3×2
  it('hasil cetak tercermin dan bagian dicukil tidak bertinta', () => {
    expect(mirrorH(carved, w)).toEqual([false, false, true, false, true, true]);
    expect(printOf(carved, w)).toEqual([true, true, false, true, false, false]);
  });
  it('mencukil huruf terbalik → hasil cetak terbaca benar; huruf tidak dibalik → skor rendah', () => {
    const W = 5, F = [ // huruf F 5×5
      1, 1, 1, 1, 0,
      1, 0, 0, 0, 0,
      1, 1, 1, 0, 0,
      1, 0, 0, 0, 0,
      1, 0, 0, 0, 0].map(Boolean);
    expect(printScore(mirrorH(F, W), F, W)).toBe(1);
    expect(printScore(F, F, W)).toBeLessThan(0.6);
  });
});

describe('Gelap-terang', () => {
  it('sisi yang menghadap cahaya lebih terang; bayangan jatuh berlawanan arah', () => {
    expect(sphereShade(0.7, 0, 0)!).toBeGreaterThan(sphereShade(-0.7, 0, 0)!);
    expect(sphereShade(0, -0.7, 90)!).toBeGreaterThan(sphereShade(0, 0.7, 90)!); // cahaya atas
    expect(sphereShade(2, 0, 0)).toBeNull();
    expect(castOffset(0).dx).toBeLessThan(0);
    expect(zone(0.95)).toBe('cahaya'); expect(zone(0.05)).toBe('pantulan');
  });
  it('skala nada', () => {
    expect(valueScale(5)).toEqual([95, 74, 53, 31, 10]);
    expect(isSorted([90, 50, 10])).toBe(true); expect(isSorted([10, 90])).toBe(false);
  });
});

describe('Simetri dan batik', () => {
  it('cermin 2 dan 8 arah', () => {
    expect(mirrored(10, 20, 100, 100, 2)).toEqual([{ x: 10, y: 20 }, { x: 90, y: 20 }]);
    expect(mirrored(60, 50, 100, 100, 8)).toHaveLength(8);
  });
  it('celup hanya mewarnai bagian tanpa malam; lorod melepas malam', () => {
    const cloth = new Uint8ClampedArray([...CLOTH, 255, ...CLOTH, 255]);
    const wax = new Uint8Array([1, 0]);
    dye(cloth, wax, DYES[2]!.c);
    expect(Array.from(cloth.slice(0, 3))).toEqual(CLOTH);
    expect(cloth[6]!).toBeGreaterThan(cloth[4]!); // kebiruan
    lorod(wax); expect(Array.from(wax)).toEqual([0, 0]);
  });
});
