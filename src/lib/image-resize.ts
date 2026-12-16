'use client';
// Memperkecil foto karya di browser sebelum diunggah: sisi terpanjang ≤ 1600 px, JPEG kualitas 0,82.
// Foto ponsel 4–8 MB biasanya menjadi 200–500 KB, hemat ruang Supabase gratis (1 GB). Metadata EXIF (termasuk lokasi) ikut terbuang.

export async function resizeImage(file: File, maxSide = 1600, quality = 0.82, maxBytes = 2 * 1024 * 1024): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
    throw new Error(`${file.name}: hanya foto (JPG, PNG, WEBP).`);
  }
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new Error(`${file.name}: foto tidak bisa dibaca browser ini. Coba simpan ulang sebagai JPG.`);
  });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale)), h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Browser tidak mendukung pengolahan gambar.');
  ctx.fillStyle = 'white'; // latar untuk PNG transparan (bukan nilai desain)
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', quality));
  if (!blob) throw new Error('Gagal memproses foto.');
  if (blob.size > maxBytes) throw new Error(`${file.name}: setelah diperkecil masih lebih dari ${Math.round(maxBytes / 1048576)} MB.`);
  return blob;
}
