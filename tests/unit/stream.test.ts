import { describe, expect, it } from 'vitest';
import { responsBerkas } from '../../src/lib/http/stream';
import { TABEL_CADANGAN } from '../../src/lib/cadangan/tabel';
import { readdirSync, readFileSync } from 'node:fs';

describe('Unduhan besar dan cadangan', () => {
  it('respons berkas mengalir utuh dalam potongan', async () => {
    const data = Uint8Array.from({ length: 1_000_003 }, (_, i) => i % 251);
    const r = responsBerkas(data, { 'content-type': 'application/zip' }, 100_000);
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(r.headers.get('content-length')).toBeNull();
    const back = new Uint8Array(await r.arrayBuffer());
    expect(back.length).toBe(data.length);
    expect(back[999_999]).toBe(data[999_999]);
  });
  it('setiap tabel cadangan memang ada di migrasi', () => {
    const sql = readdirSync('supabase/migrations').map((f) => readFileSync(`supabase/migrations/${f}`, 'utf8')).join('\n');
    for (const t of TABEL_CADANGAN) expect(sql).toMatch(new RegExp(`create table public\\.${t}\\b`));
  });
});
