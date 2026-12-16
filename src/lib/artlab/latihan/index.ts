import { SD } from './sd';
import { SMP_SMA } from './smp-sma';
import type { Jenjang, Paket } from './types';

export * from './types';
export const PAKET: Paket[] = [...SD, ...SMP_SMA];
export const paketJenjang = (j: Jenjang) => PAKET.filter((p) => p.jenjang === j);
export const cariPaket = (slug: string) => PAKET.find((p) => p.slug === slug);

/** Mode permainan; satu paket bisa dimainkan dengan semua mode. */
export const MODE = [
  { slug: 'kuis', judul: 'Kuis Kilat', ikon: '⚡', desc: 'Jawab cepat, kumpulkan poin beruntun.', kelas: false },
  { slug: 'benar-salah', judul: 'Benar atau Salah', ikon: '✔', desc: 'Putuskan secepat kilat.', kelas: false },
  { slug: 'tarik-tambang', judul: 'Tarik Tambang', ikon: '🪢', desc: 'Dua tim beradu di satu layar proyektor.', kelas: true },
  { slug: 'memori', judul: 'Kartu Memori', ikon: '🃏', desc: 'Cocokkan istilah dengan artinya.', kelas: false },
  { slug: 'kelompokkan', judul: 'Kelompokkan', ikon: '🗂', desc: 'Masukkan tiap kartu ke kelompoknya.', kelas: false },
  { slug: 'urutkan', judul: 'Urutkan', ikon: '🔢', desc: 'Susun langkah dengan benar.', kelas: false },
  { slug: 'teka-teki-silang', judul: 'Teka-teki Silang', ikon: '✏', desc: 'Isi kotak dari petunjuk.', kelas: false },
  { slug: 'cari-kata', judul: 'Cari Kata', ikon: '🔍', desc: 'Temukan kata tersembunyi.', kelas: false },
] as const;
export type ModeSlug = (typeof MODE)[number]['slug'];
