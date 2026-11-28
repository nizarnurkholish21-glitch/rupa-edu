import { describe, expect, it } from 'vitest';
import { itemsToText } from '../../src/lib/library/pdf-lines';
import { cleanText, tocTopEntries } from '../../src/lib/library/ingest';

const it_ = (s: string, x: number, y: number) => ({ str: s, transform: [1, 0, 0, 1, x, y] });

describe('pembacaan PDF di browser', () => {
  it('menyusun baris atas→bawah, kiri→kanan', () => {
    expect(itemsToText([it_('dunia', 60, 700), it_('Halo', 10, 701), it_('Baris dua', 10, 680)])).toBe('Halo dunia\nBaris dua');
  });
  it('membuang teks berlapis (bayangan) di posisi hampir sama, tetapi tidak kata yang memang diulang', () => {
    expect(itemsToText([it_('Analisis', 100, 500), it_('Analisis', 101.5, 499.2), it_('Unit 2', 10, 300), it_('Unit 2', 12, 301)])).toBe('Analisis\nUnit 2');
    expect(itemsToText([it_('ya', 10, 500), it_('ya', 40, 500)])).toBe('ya ya');
  });
  it('merapatkan "B a b" yang dicetak renggang', () => {
    expect(cleanText('B a b Menceritakan Hasil Pengamatan 77\nBabak baru')).toBe('Bab Menceritakan Hasil Pengamatan 77\nBabak baru');
  });
  it('daftar isi: "Bab" di baris sendiri sebelum "A. Pendahuluan" tidak menjadi bab palsu', () => {
    const toc = ['Daftar Isi', 'Menggambar Objek 93', 'A. Pendahuluan 94', 'Mengeksplorasi Simpul 111', 'Bab', 'A. Pendahuluan 112', 'B. Kegiatan 114', 'IV'].join('\n');
    expect(tocTopEntries([toc]).map((e) => [e.title, e.printed])).toEqual([['Menggambar Objek', 93], ['Mengeksplorasi Simpul', 111]]);
  });
});
