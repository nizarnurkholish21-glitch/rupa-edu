/**
 * Respons berkas sebagai aliran (stream). Vercel membatasi respons fungsi biasa 4,5 MB dan menyarankan
 * streaming untuk berkas lebih besar (paket .zip, portofolio kelas berfoto).
 */
export function responsBerkas(bytes: Uint8Array, headers: Record<string, string>, potong = 256 * 1024): Response {
  let i = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(c) {
      if (i >= bytes.length) { c.close(); return; }
      c.enqueue(bytes.subarray(i, i + potong));
      i += potong;
    },
  });
  return new Response(body, { headers: { 'cache-control': 'no-store', ...headers } });
}
