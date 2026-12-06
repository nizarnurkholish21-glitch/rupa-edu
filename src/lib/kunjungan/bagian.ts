/** Bagian situs untuk rekap pengunjung umum (anonim). */
export type Bagian = 'beranda' | 'pengetahuan' | 'perpustakaan' | 'artlab' | 'nusantara' | 'galeri' | 'cari' | 'lain';
export const LABEL_BAGIAN: Record<Bagian | 'semua', string> = {
  semua: 'Pengunjung (semua bagian)', beranda: 'Beranda', pengetahuan: 'Pengetahuan', perpustakaan: 'Perpustakaan', artlab: 'Art Lab',
  nusantara: 'Warna Nusantara', galeri: 'Galeri', cari: 'Pencarian', lain: 'Halaman lain',
};
export function bagianDariJalur(path: string): Bagian {
  if (path === '/' || path === '') return 'beranda';
  const seg = path.split('/')[1] ?? '';
  if (seg === 'pengetahuan' || seg === 'desain-muda' || seg === 'seni-berdampak') return 'pengetahuan';
  if (seg === 'perpustakaan') return 'perpustakaan';
  if (seg === 'art-lab') return 'artlab';
  if (seg === 'nusantara') return 'nusantara';
  if (seg === 'galeri') return 'galeri';
  if (seg === 'cari') return 'cari';
  return 'lain';
}
