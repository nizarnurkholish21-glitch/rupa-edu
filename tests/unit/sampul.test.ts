import { describe, expect, it } from 'vitest';
import { bungkus, judulPendek } from '@/lib/library/sampul';

describe('Sampul buku', () => {
  it('judul pendek membuang jenis buku dan jenjang', () => {
    expect(judulPendek('Panduan Guru Seni Rupa untuk SMA/MA Kelas XII')).toBe('Seni Rupa');
    expect(judulPendek('Dasar-Dasar Desain Komunikasi Visual untuk SMK/MAK Kelas X Semester 1')).toBe('Dasar-Dasar Desain Komunikasi Visual');
  });
  it('judul dibungkus per baris dan dipotong rapi', () => {
    expect(bungkus('Dasar-Dasar Desain Komunikasi Visual', 15)).toEqual(['Dasar-Dasar', 'Desain', 'Komunikasi', 'Visual']);
    expect(bungkus('a b c d e f g h i j k l m n o p q r s t u v w x y z', 3, 2)).toHaveLength(2);
  });
});
