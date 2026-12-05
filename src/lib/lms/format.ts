// Kode bergabung dan tanggal. Semua waktu ditampilkan dalam WIB (Asia/Jakarta).

/** "kelas-7aa " → "KELAS7AA". Mengembalikan null bila bukan 8 huruf/angka. */
export function normalizeCode(raw: string): string | null {
  const c = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[A-Z0-9]{8}$|^[A-Z0-9]{10}$/.test(c) ? c : null; // 8: kode guru/kelas/wali · 10: kode pribadi siswa
}

/** Tampilan kode yang mudah didikte: "KELA-S7AA". */
export function prettyCode(code: string | null | undefined): string {
  return code && code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : '—';
}

const TZ = 'Asia/Jakarta';

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: TZ }).format(new Date(iso)) + ' WIB';
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeZone: TZ }).format(new Date(iso.length === 10 ? `${iso}T12:00:00+07:00` : iso));
}

/** Kunci hari (YYYY-MM-DD) dalam WIB, untuk mengelompokkan kalender. */
export function dayKey(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(iso.length === 10 ? `${iso}T12:00:00+07:00` : iso));
}

/** Nilai <input type="datetime-local"> dianggap WIB → ISO UTC. Kosong → null. */
export function wibInputToIso(v: string | null | undefined): string | null {
  const s = (v ?? '').trim();
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) throw new Error('Format tanggal tidak valid');
  const d = new Date(`${s}:00+07:00`);
  if (Number.isNaN(d.getTime())) throw new Error('Format tanggal tidak valid');
  return d.toISOString();
}

/** ISO → nilai untuk <input type="datetime-local"> dalam WIB. */
export function isoToWibInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(new Date(iso).getTime() + 7 * 3600_000);
  return d.toISOString().slice(0, 16);
}

/** Teks biasa → paragraf (dipisah baris kosong). Tidak pernah ditafsirkan sebagai HTML. */
export function paragraphs(text: string): string[] {
  return text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
}

export function isPast(iso: string | null | undefined, now = Date.now()): boolean {
  return Boolean(iso) && new Date(iso!).getTime() < now;
}

/** Kode pribadi siswa 10 karakter ditampilkan ABCDE-23456. */
export const prettyKodeSiswa = (k: string) => (k.length === 10 ? `${k.slice(0, 5)}-${k.slice(5)}` : k);

/** Daftar tempelan guru: satu siswa per baris, "Nama" atau "Nama<TAB/;/,>Rombel" (salin dari Excel). Baris judul diabaikan. */
export function parseDaftarSiswa(teks: string, rombelBawaan: string): { ok: { nama: string; rombel: string }[] } | { error: string } {
  const baris = teks.replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  const out: { nama: string; rombel: string }[] = [];
  for (const [i, l] of baris.entries()) {
    const [n0, r0] = l.split(/\t|;|,(?=[^,]*$)/).map((x) => x.trim());
    const nama = (n0 ?? '').replace(/^\d+[.)]?\s+/, '').replace(/\s+/g, ' ');
    if (i === 0 && /^nama\b/i.test(nama)) continue;
    if (/\d{5,}|@/.test(l)) return { error: `Baris ${i + 1}: tampaknya berisi NIS/nomor atau surel. Cukup nama dan rombel saja.` };
    if (nama.length < 2 || nama.length > 80) return { error: `Baris ${i + 1}: nama harus 2–80 karakter.` };
    out.push({ nama, rombel: (r0 || rombelBawaan).slice(0, 20) });
  }
  if (!out.length) return { error: 'Daftar kosong.' };
  if (out.length > 60) return { error: 'Maksimal 60 siswa sekali impor.' };
  return { ok: out };
}
