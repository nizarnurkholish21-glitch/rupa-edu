import type { RGB } from './paint';

/** Pewarna batik (perkiraan warna celupan; bukan nilai desain). */
export const DYES: { id: string; name: string; c: RGB }[] = [
  { id: 'kuning', name: 'Kuning (soga muda)', c: [235, 190, 90] },
  { id: 'merah', name: 'Merah', c: [190, 60, 50] },
  { id: 'biru', name: 'Biru (indigo)', c: [50, 70, 140] },
  { id: 'cokelat', name: 'Cokelat (soga)', c: [130, 80, 45] },
  { id: 'hijau', name: 'Hijau', c: [70, 120, 70] },
];
export const CLOTH: RGB = [245, 240, 228]; // kain mori

/** Celup: bagian kain yang TIDAK tertutup malam menyerap pewarna (dikalikan, seperti celupan bertumpuk). */
export function dye(cloth: Uint8ClampedArray, wax: Uint8Array, c: RGB): void {
  for (let p = 0, i = 0; p < wax.length; p++, i += 4) {
    if (wax[p]) continue;
    cloth[i] = (cloth[i]! * c[0]) / 255; cloth[i + 1] = (cloth[i + 1]! * c[1]) / 255; cloth[i + 2] = (cloth[i + 2]! * c[2]) / 255;
  }
}
/** Lorod: malam dilepas (dengan air panas). */
export const lorod = (wax: Uint8Array) => wax.fill(0);

export type Step = 'nyorek' | 'nyanting' | 'nyelup' | 'nglorod';
export const STEPS: Record<Step, { title: string; info: string }> = {
  nyorek: { title: '1. Nyorek (membuat pola)', info: 'Gambar pola dengan pensil di atas kain mori. Garis pensil hanya panduan.' },
  nyanting: { title: '2. Nyanting / nembok (menutup dengan malam)', info: 'Bagian yang ditutup malam (lilin batik) akan tetap berwarna seperti sekarang. Tutup garis pola, isen-isen (titik dan garis kecil), atau bidang yang ingin dipertahankan.' },
  nyelup: { title: '3. Nyelup (mewarnai)', info: 'Kain dicelup ke pewarna. Hanya bagian tanpa malam yang berubah warna. Untuk warna kedua: tutup lagi bagian yang ingin dipertahankan, lalu celup lagi.' },
  nglorod: { title: '4. Nglorod (melepas malam)', info: 'Kain direbus sehingga malam luruh. Motif putih/terang muncul di bekas tutupan malam.' },
};
/** Warna tampilan malam (lilin) di layar. */
export const WAX_VIEW: RGB = [250, 225, 150];
export const PENCIL_VIEW: RGB = [120, 120, 120];
