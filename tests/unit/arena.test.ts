import { describe, expect, it } from 'vitest';
import { rng } from '../../src/lib/artlab/common';
import { BANK_SOAL, KATA_TTS, PASANGAN, SET_KELOMPOK, SET_URUT, cekUrut, kartuMemori, kataDariPilihan, nilaiJawaban, paketSoal, susunCariKata, susunTts } from '../../src/lib/artlab/arena';

describe('Arena Permainan: isi', () => {
  it('setiap soal punya 4 opsi unik, kunci valid, dan pembahasan', () => {
    for (const s of BANK_SOAL) {
      expect(new Set(s.opsi).size).toBe(4);
      expect(s.opsi[s.jawab]).toBeTruthy();
      expect(s.bahas.length).toBeGreaterThan(10);
    }
    for (const lv of ['sd', 'smp', 'sma'] as const) expect(BANK_SOAL.filter((s) => s.level.includes(lv)).length).toBeGreaterThanOrEqual(8);
  });
  it('kelompok, urutan, pasangan, dan kata TTS konsisten', () => {
    for (const s of SET_KELOMPOK) expect(s.item.every((i) => i.k >= 0 && i.k < s.kelompok.length)).toBe(true);
    for (const s of SET_URUT) expect(new Set(s.urutan).size).toBe(s.urutan.length);
    expect(new Set(PASANGAN.map((p) => p.a)).size).toBe(PASANGAN.length);
    for (const k of KATA_TTS) expect(k.kata).toMatch(/^[A-Z]+$/);
  });
});

describe('Arena Permainan: logika', () => {
  it('skor kuis kilat: dasar + kecepatan + beruntun; salah mengulang beruntun', () => {
    expect(nilaiJawaban(true, 15, 15, 0)).toEqual({ poin: 150, beruntun: 1 });
    expect(nilaiJawaban(true, 0, 15, 2)).toEqual({ poin: 150, beruntun: 3 });
    expect(nilaiJawaban(false, 10, 15, 4)).toEqual({ poin: 0, beruntun: 0 });
    expect(nilaiJawaban(true, 5, 0, 0)).toEqual({ poin: 100, beruntun: 1 }); // mode tanpa batas waktu
  });
  it('paket soal mengacak opsi tetapi kunci tetap menunjuk jawaban benar', () => {
    const p = paketSoal(rng(7), 'sma', 8);
    expect(p).toHaveLength(8);
    for (const s of p) { const asli = BANK_SOAL.find((b) => b.q === s.q)!; expect(s.opsi[s.jawab]).toBe(asli.opsi[asli.jawab]); }
  });
  it('kartu memori: setiap pasangan muncul dua kali', () => {
    const k = kartuMemori(rng(3), 'sd', 4);
    expect(k).toHaveLength(8);
    for (let i = 0; i < 4; i++) expect(k.filter((c) => c.pair === i)).toHaveLength(2);
  });
  it('urutan: menghitung posisi benar', () => {
    expect(cekUrut(['a', 'c', 'b'], ['a', 'b', 'c'])).toBe(1);
    expect(cekUrut(['a', 'b', 'c'], ['a', 'b', 'c'])).toBe(3);
  });
  it('teka-teki silang: kata bersilang dengan huruf yang cocok dan tidak bertabrakan', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const t = susunTts(rng(seed), KATA_TTS, 7);
      expect(t.kotak.length).toBeGreaterThanOrEqual(4);
      const g = new Map<string, string>();
      for (const p of t.kotak) for (let i = 0; i < p.kata.length; i++) {
        const key = `${p.x + (p.arah === 'mendatar' ? i : 0)},${p.y + (p.arah === 'menurun' ? i : 0)}`;
        if (g.has(key)) expect(g.get(key)).toBe(p.kata[i]);
        g.set(key, p.kata[i]!);
      }
      expect(t.kotak.every((p) => p.no >= 1)).toBe(true);
    }
  });
  it('cari kata: semua kata tertanam dan bisa dibaca dari pilihan awal–akhir', () => {
    const words = ['BATIK', 'NOKEN', 'ULOS', 'GARIS', 'WARNA'];
    const s = susunCariKata(rng(11), words, 10);
    expect(s.letak.map((l) => l.kata).sort()).toEqual([...words].sort());
    for (const l of s.letak) expect(kataDariPilihan(s.grid, [l.x, l.y], [l.x + l.dx * (l.kata.length - 1), l.y + l.dy * (l.kata.length - 1)])).toBe(l.kata);
    expect(kataDariPilihan(s.grid, [0, 0], [2, 1])).toBeNull();
  });
});
