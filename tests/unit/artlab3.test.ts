import { describe, expect, it } from 'vitest';
import { rng } from '../../src/lib/artlab/common';
import { contrast, gradePoster, POSTER_COLORS, type Poster } from '../../src/lib/artlab/poster';
import { landmarks } from '../../src/lib/artlab/figure';
import { ellipseRatio } from '../../src/lib/artlab/form';
import { addLights, areaAt, moodOf } from '../../src/lib/artlab/stage';
import { block, rotate, silhouette, key } from '../../src/lib/artlab/sculpt';
import { detectiveQuestion } from '../../src/lib/artlab/detective';

describe('Poster', () => {
  it('kontras WCAG', () => {
    expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 0);
    expect(contrast([255, 255, 255], [255, 255, 255])).toBeCloseTo(1, 5);
  });
  it('poster yang baik lulus semua; judul kecil dan kontras rendah ditandai', () => {
    const good: Poster = { title: 'Pameran Karya', sub: 'Kelas 7', body: 'Sabtu', titleSize: 64, subSize: 24, bodySize: 16, titleFont: 'serif', bodyFont: 'sans', bg: 0, fg: 1, accent: 4, align: 'kiri', margin: 32 };
    expect(gradePoster(good).every((c) => c.ok)).toBe(true);
    const bad = gradePoster({ ...good, titleSize: 20, fg: 7, title: 'Ini adalah judul poster yang terlalu panjang sekali' });
    expect(bad.filter((c) => !c.ok).length).toBeGreaterThanOrEqual(3);
    expect(POSTER_COLORS.length).toBeGreaterThan(5);
  });
});

describe('Proporsi tubuh', () => {
  it('8 kepala: dagu 1, dada 2, pusar 3, pangkal paha 4, lutut 6 kepala', () => {
    const l = landmarks(8);
    expect(l.dagu * 8).toBeCloseTo(1); expect(l.ketiak * 8).toBeCloseTo(2); expect(l.pusar * 8).toBeCloseTo(3);
    expect(l.pangkal_paha * 8).toBeCloseTo(4); expect(l.lutut * 8).toBeCloseTo(6);
  });
  it('anak: kepala relatif besar, titik tengah tubuh lebih rendah; urutan patokan selalu benar', () => {
    for (const h of [4, 5.5, 7, 7.5, 8]) { const l = landmarks(h); expect(l.dagu < l.ketiak && l.ketiak < l.pusar && l.pusar < l.pangkal_paha && l.pangkal_paha < l.lutut).toBe(true); }
    expect(landmarks(5.5).pangkal_paha).toBeGreaterThan(landmarks(8).pangkal_paha);
  });
});

describe('Gambar bentuk, panggung, patung, detektif', () => {
  it('elips makin bulat menjauhi garis mata', () => {
    expect(ellipseRatio(0)).toBe(0);
    expect(ellipseRatio(200)).toBeGreaterThan(ellipseRatio(50));
  });
  it('cahaya aditif dan arah panggung', () => {
    expect(addLights([{ c: [255, 0, 0], on: 1 }, { c: [0, 255, 0], on: 1 }])).toEqual([255, 255, 0]);
    expect(areaAt(0, 2)).toBe('Kanan depan');
    expect(moodOf([255, 30, 20], false)).toBe('marah');
    expect(moodOf([60, 70, 160], true)).toBe('tegang');
  });
  it('rotasi 4× kembali semula; siluet', () => {
    const v = new Set([key(0, 0, 0), key(1, 0, 2), key(2, 1, 0)]);
    expect([...rotate(rotate(rotate(rotate(v, 3), 3), 3), 3)].sort()).toEqual([...v].sort());
    expect(silhouette(block(2), 2)).toEqual([true, true, true, true]);
  });
  it('soal detektif berisi jawaban', () => {
    for (let s = 1; s < 50; s++) { const q = detectiveQuestion(rng(s), 'sd'); expect(q.options).toContain(q.answer); expect(new Set(q.options).size).toBe(4); }
  });
});
