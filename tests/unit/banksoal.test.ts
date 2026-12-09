import { describe, expect, it } from 'vitest';
import { periksaBab } from '../../src/lib/banksoal/periksa';

const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
function bab(n: number, ubah: (i: number) => Record<string, unknown> = () => ({})) {
  const kes = (i: number) => (i < n * 0.3 ? 'mudah' : i < n * 0.8 ? 'sedang' : 'sukar');
  const lv = (k: string) => (k === 'mudah' ? [1, 'C2'] : k === 'sedang' ? [2, 'C3'] : [3, 'C4']);
  return {
    rupa_banksoal: 1, buku: { judul: 'Buku', slug: 'buku-uji', penerbit: 'P', tahun: 2023 }, jenjang: 'SD', kelas: 1, fase: 'A',
    bab: { nomor: 'I', judul: 'Bab', halaman: [10, 20] }, cp: { sumber: 'CP', elemen: [{ nama: 'E', teks: 'T' }] }, tp: [{ teks: 'TP', elemen: 'E' }], alokasi_menit: 60,
    soal: Array.from({ length: n }, (_, i) => {
      const k = kes(i); const [level, kognitif] = lv(k);
      const dasar = { id: `s-${i}`, tp: 1, materi: 'M', indikator: 'Disajikan X, peserta didik dapat Y.', level, kognitif, kesukaran: k, kompetensi: i % 10 < 7 ? 'literasi' : 'numerasi', stimulus: { teks: 'stimulus', gambar: i === 0 ? [{ svg, keterangan: 'g' }] : [] }, pertanyaan: 'Q?', pembahasan: 'P', sumber_halaman: [12] };
      const bentuk = [
        { bentuk: 'pg', opsi: ['a', 'b', 'c', 'd', 'e'], kunci: 1 },
        { bentuk: 'pgk', opsi: ['a', 'b', 'c', 'd'], kunci: [0, 2] },
        { bentuk: 'jodoh', kiri: ['1', '2', '3'], kanan: ['a', 'b', 'c', 'd'], kunci: [2, 0, 1] },
        { bentuk: 'urut', langkah: ['a', 'b', 'c'], kunci: [2, 0, 1] },
        { bentuk: 'uraian', pedoman: [{ kriteria: 'k', skor: 1 }, { kriteria: 'l', skor: 1 }] },
      ][i % 5];
      return { ...dasar, ...bentuk, ...ubah(i) };
    }),
  };
}

describe('Bank soal: pemeriksa ketentuan', () => {
  it('bab sesuai ketentuan lolos tanpa galat', () => {
    const r = periksaBab(bab(30));
    expect(r.laporan.galat).toEqual([]);
    expect(r.laporan.ringkasan.kesukaran).toEqual({ mudah: 9, sedang: 15, sukar: 6 });
  });
  it('PG wajib 5 opsi A–E', () => {
    const r = periksaBab(bab(30, (i) => (i === 0 ? { opsi: ['a', 'b', 'c', 'd'] } : {})));
    expect(r.laporan.galat.join(' ')).toMatch(/5 opsi/);
  });
  it('menolak jumlah di luar 30–50, halaman di luar bab, level/C tidak cocok, dan SVG berbahaya', () => {
    expect(periksaBab(bab(20)).laporan.galat.join(' ')).toMatch(/30–50/);
    expect(periksaBab(bab(30, (i) => (i === 3 ? { sumber_halaman: [99] } : {}))).laporan.galat.join(' ')).toMatch(/di luar bab/);
    expect(periksaBab(bab(30, (i) => (i === 0 ? { kognitif: 'C5' } : {}))).laporan.galat.join(' ')).toMatch(/tidak cocok/);
    const jahat = periksaBab(bab(30, (i) => (i === 1 ? { stimulus: { teks: 'x', gambar: [{ svg: '<svg><script>alert(1)</script></svg>', keterangan: 'g' }] } } : {})));
    expect(jahat.laporan.galat.join(' ')).toMatch(/SVG tidak aman/);
  });
  it('komposisi kesukaran dan literasi/numerasi diperiksa (±5%)', () => {
    const semuaMudah = periksaBab(bab(30, () => ({ kesukaran: 'mudah', level: 1, kognitif: 'C2' })));
    expect(semuaMudah.laporan.galat.join(' ')).toMatch(/Mudah 100%/);
  });
});
