// PostgreSQL menolak karakter NUL (\u0000) dan pecahan pasangan surrogate UTF-16 yang tidak lengkap
// ("unsupported Unicode escape sequence"). Pembacaan PDF kadang menghasilkan keduanya dari font tertentu.
// Dipakai di tiga lapis: saat teks dibaca, saat baris disiapkan, dan di server sebelum masuk database.

const BAD = /\u0000|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;

export function sanitizeText(s: string): string {
  return s.replace(BAD, '');
}

/** Membersihkan semua string di dalam objek/array (bentuk data tidak berubah). */
export function sanitizeDeep<T>(v: T): T {
  if (typeof v === 'string') return sanitizeText(v) as T;
  if (Array.isArray(v)) return v.map((x) => sanitizeDeep(x)) as T;
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) out[k] = sanitizeDeep(x);
    return out as T;
  }
  return v;
}
