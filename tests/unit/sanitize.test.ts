import { describe, expect, it } from 'vitest';
import { sanitizeDeep, sanitizeText } from '../../src/lib/library/sanitize';
import { ingestText } from '../../src/lib/library/ingest';
import { chunkRows, pageRows } from '../../src/lib/library/rows';

// Karakter yang ditolak PostgreSQL ("unsupported Unicode escape sequence" / "invalid input syntax for type json").
const hasBad = (s: string) => /\u0000|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(s);

describe('pembersih teks untuk database', () => {
  it('membuang NUL dan pecahan surrogate, mempertahankan emoji/ikon utuh', () => {
    expect(sanitizeText('a\u0000b')).toBe('ab');
    expect(sanitizeText('x\ud83dy')).toBe('xy');
    expect(sanitizeText('x\ude00y')).toBe('xy');
    expect(sanitizeText('ikon 😀 utuh')).toBe('ikon 😀 utuh');
  });
  it('membersihkan isi objek bertingkat tanpa mengubah bentuknya', () => {
    expect(sanitizeDeep({ a: ['p\u0000q', 3, null], b: { c: 'r\ud83d' } })).toEqual({ a: ['pq', 3, null], b: { c: 'r' } });
  });
  it('halaman dan potongan pencarian siap dikirim tanpa karakter terlarang, walau pemotongan jatuh di tengah ikon', () => {
    const icon = '\u{F0001}'; // ikon font Material Design Icons: pasangan surrogate
    const long = `${'Teks buku dengan ikon '.repeat(5)}${icon.repeat(800)}\u0000 akhir.`;
    const r = ingestText(['Sampul\nSMA/MA Kelas X', long, `Halaman biasa ${icon} dan \u0000 nol.`].join('\f'));
    for (const p of pageRows(r)) expect(hasBad(p.content)).toBe(false);
    for (const c of chunkRows(r)) expect(hasBad(c.content)).toBe(false);
    expect(chunkRows(r).length).toBeGreaterThan(1);
  });
});
