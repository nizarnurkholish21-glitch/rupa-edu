import { describe, expect, it } from 'vitest';
import { LEVELS, rng } from '../../src/lib/artlab/common';
import { nameOf, checkHarmony, colorQuestion, harmony, kindOf, mix } from '../../src/lib/artlab/color';
import { TOLERANCE, gradePerspective, hintSegments, perspectiveQuestion, W, H } from '../../src/lib/artlab/perspective';
import { centroid, gradeComposition, startShapes, CW, type Shape } from '../../src/lib/artlab/composition';
import { flipH, flipV, invert, patternQuestion, randomMotif, tiles, ARR_FOR } from '../../src/lib/artlab/pattern';

describe('Lab Warna', () => {
  it('roda RYB: primer, sekunder, tersier di posisi yang benar', () => {
    expect([0, 4, 8].map((i) => nameOf(i))).toEqual(['Kuning', 'Merah', 'Biru']);
    expect([2, 6, 10].map((i) => [nameOf(i), kindOf(i)])).toEqual([['Jingga', 'sekunder'], ['Ungu', 'sekunder'], ['Hijau', 'sekunder']]);
    expect(kindOf(3)).toBe('tersier');
  });
  it('campuran warna sesuai teori RYB', () => {
    expect(mix(4, 0).name).toBe('Jingga'); // merah + kuning
    expect(mix(4, 8).name).toBe('Ungu');
    expect(mix(8, 0).name).toBe('Hijau'); // lewat sisi terpendek
    expect(mix(0, 6).name).toMatch(/Netral/); // komplementer
    expect(mix(0, 2).name).toBe('Kuning-jingga');
  });
  it('harmoni warna', () => {
    expect(harmony('komplementer', 4).map(nameOf)).toEqual(['Hijau']);
    expect(harmony('triadik', 0).map(nameOf)).toEqual(['Merah', 'Biru']);
    expect(harmony('analog', 0)).toEqual([1, 11]);
    expect(harmony('split', 0)).toEqual([5, 7]);
    expect(checkHarmony({ answer: [1, 11] }, [11, 1])).toBe(true);
    expect(checkHarmony({ answer: [1, 11] }, [1])).toBe(false);
  });
  it('soal selalu punya tepat satu jawaban benar di antara pilihan', () => {
    for (const lv of LEVELS) for (let s = 1; s < 300; s++) {
      const q = colorQuestion(rng(s), lv);
      if (q.kind === 'campur') { expect(q.options.filter((o) => o === q.answer)).toHaveLength(1); expect(new Set(q.options).size).toBe(4); if (lv === 'sd') expect([0, 4, 8]).toContain(q.a); }
      if (q.kind === 'harmoni') expect(q.answer).not.toContain(q.base);
    }
  });
});

describe('Lab Perspektif', () => {
  it('titik hilang di garis horizon dan di dalam bidang; petunjuk garis mengarah ke sana', () => {
    for (const lv of LEVELS) for (let s = 1; s < 300; s++) {
      const q = perspectiveQuestion(rng(s), lv);
      const vps = q.kind === 'satu' ? [q.vp] : [q.vl, q.vr];
      for (const v of vps) { expect(v.y).toBe(q.horizon); expect(v.x).toBeGreaterThanOrEqual(0); expect(v.x).toBeLessThanOrEqual(W); }
      if (q.kind === 'satu') { expect(q.front.y).toBeGreaterThanOrEqual(0); expect(q.front.y + q.front.h).toBeLessThanOrEqual(H); expect(q.front.y > q.horizon || q.front.y + q.front.h < q.horizon).toBe(true); }
      for (const [a, b] of hintSegments(q)) {
        const v = vps.reduce((best, p) => (Math.abs(cross(a, b, p)) < Math.abs(cross(a, b, best)) ? p : best));
        expect(Math.abs(cross(a, b, v))).toBeLessThan(1e-6 * 1e6);
      }
      if (lv === 'sd') expect(q.kind).toBe('satu');
    }
  });
  it('penilaian memakai toleransi per jenjang; urutan dua titik bebas', () => {
    const q = perspectiveQuestion(rng(7), 'sd');
    if (q.kind !== 'satu') throw new Error('harus satu titik');
    expect(gradePerspective(q, 'sd', [{ x: q.vp.x + TOLERANCE.sd - 1, y: q.vp.y }]).ok).toBe(true);
    expect(gradePerspective(q, 'sma', [{ x: q.vp.x + TOLERANCE.sd - 1, y: q.vp.y }]).ok).toBe(false);
    let s = 1, d; do d = perspectiveQuestion(rng(s++), 'sma'); while (d.kind !== 'dua');
    expect(gradePerspective(d, 'sma', [d.vr, d.vl]).ok).toBe(true);
    expect(gradePerspective(d, 'sma', [d.vl]).ok).toBe(false);
  });
});
const cross = (a: { x: number; y: number }, b: { x: number; y: number }, p: { x: number; y: number }) => ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / Math.hypot(b.x - a.x, b.y - a.y);

describe('Lab Komposisi', () => {
  it('posisi awal belum memenuhi tugas', () => {
    for (const t of ['seimbang', 'sepertiga', 'irama'] as const) expect(gradeComposition(t, 'smp', startShapes(t)).ok).toBe(false);
  });
  it('keseimbangan: titik berat di tengah = seimbang, beri arah perbaikan bila tidak', () => {
    const s = startShapes('seimbang');
    expect(gradeComposition('seimbang', 'sd', s).msg).toMatch(/lebih berat di kiri/);
    // geser bentuk besar ke tengah dan bentuk lain ke kanan sampai titik berat di tengah
    const moved: Shape[] = s.map((x) => (x.id === 'a' ? { ...x, x: 250 } : x.id === 'b' ? { ...x, x: 470 } : { ...x, x: 420 }));
    const c = centroid(moved);
    const fix = moved.map((x) => (x.id === 'a' ? { ...x, x: x.x + (CW / 2 - c.x) } : x));
    expect(Math.abs(centroid(fix).x - CW / 2)).toBeLessThan(15);
    expect(gradeComposition('seimbang', 'sma', fix).ok).toBe(true);
  });
  it('titik sepertiga dan irama', () => {
    const s = startShapes('sepertiga').map((x) => (x.tone === 'aksen' ? { ...x, x: 400, y: 133 } : x));
    expect(gradeComposition('sepertiga', 'sma', s).ok).toBe(true);
    const ir = startShapes('irama').map((x, i) => ({ ...x, x: 120 + i * 110, y: 200 }));
    expect(gradeComposition('irama', 'sma', ir).ok).toBe(true);
    const uneven = ir.map((x, i) => (i === 3 ? { ...x, x: x.x + 40 } : x));
    expect(gradeComposition('irama', 'sma', uneven).msg).toMatch(/belum sama/);
    expect(gradeComposition('irama', 'sma', ir.map((x) => ({ ...x, x: x.x + 400 }))).msg).toMatch(/keluar/);
  });
});

describe('Lab Pola', () => {
  it('motif acak tidak simetris sehingga susunan bisa dibedakan', () => {
    for (let s = 1; s < 200; s++) {
      const m = randomMotif(rng(s));
      expect(flipH(m)).not.toEqual(m); expect(flipV(m)).not.toEqual(m);
    }
  });
  it('susunan ubin', () => {
    const m = randomMotif(rng(3));
    const sel = tiles(m, 'selang');
    expect(sel[1]!.motif).toEqual(invert(m)); expect(sel[4]!.motif).toEqual(invert(m)); expect(sel[5]!.motif).toEqual(m);
    const cer = tiles(m, 'cermin');
    expect(cer[1]!.motif).toEqual(flipH(m)); expect(cer[4]!.motif).toEqual(flipV(m)); expect(cer[5]!.motif).toEqual(flipV(flipH(m)));
    expect(tiles(m, 'setengah').map((t) => t.dy).slice(0, 4)).toEqual([0, 0.5, 0, 0.5]);
  });
  it('pilihan soal sesuai jenjang dan berisi jawaban', () => {
    for (const lv of LEVELS) for (let s = 1; s < 100; s++) {
      const q = patternQuestion(rng(s), lv);
      expect(q.options).toContain(q.answer);
      expect([...q.options].sort()).toEqual([...ARR_FOR[lv]].sort());
    }
  });
});

describe('Lab Komposisi: tumpukan', () => {
  it('bentuk yang bertumpuk tidak dianggap komposisi yang baik', () => {
    const s = startShapes('seimbang').map((x) => ({ ...x, x: 300, y: 200 }));
    expect(gradeComposition('seimbang', 'sd', s).msg).toMatch(/bertumpuk/);
  });
});
