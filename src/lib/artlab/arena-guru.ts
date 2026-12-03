import { LEVELS } from './common';
import type { KataTts, SetKelompok, SetUrut, Soal } from './arena';

/**
 * Set soal Arena buatan guru untuk satu kelas. Guru menulis dalam format teks sederhana (satu baris satu butir);
 * RUPA mengubahnya menjadi data permainan. Format sengaja mudah diketik di HP.
 */
export const JENIS_ARENA = {
  kuis: { label: 'Kuis kilat', main: ['kuis-kilat'] },
  memori: { label: 'Kartu memori', main: ['kartu-memori'] },
  kelompok: { label: 'Kelompokkan', main: ['kelompokkan'] },
  urut: { label: 'Urutkan', main: ['urutkan'] },
  kata: { label: 'Kata (teka-teki silang dan cari kata)', main: ['teka-teki-silang', 'cari-kata'] },
} as const;
export type JenisArena = keyof typeof JENIS_ARENA;
export const isJenisArena = (x: string): x is JenisArena => x in JENIS_ARENA;

export const CONTOH: Record<JenisArena, string> = {
  kuis: `Warna yang berseberangan pada lingkaran warna disebut …
* komplementer
- analog
- monokromatik
- primer
> Pasangan komplementer berseberangan dan saling memperkuat.

Alat untuk menorehkan malam pada kain batik adalah …
- kuas
* canting
- palet
> Canting berisi malam cair untuk menggambar pola.`,
  memori: `Tekstur = Sifat permukaan benda
Proporsi = Perbandingan ukuran yang serasi
Canting = Alat menorehkan malam
Gerabah = Kriya dari tanah liat dibakar`,
  kelompok: `Kelompok: Dua dimensi | Tiga dimensi
Lukisan = Dua dimensi
Poster = Dua dimensi
Patung = Tiga dimensi
Keramik = Tiga dimensi`,
  urut: `Membuat sketsa pola
Menutup pola dengan malam
Mencelup kain ke pewarna
Melorod malam lalu menjemur
> Urutan dasar membatik: nyorek, nyanting, nyelup, nglorod.`,
  kata: `KONTRAS = Perbedaan mencolok antarunsur rupa
TEKSTUR = Sifat permukaan benda
CANTING = Alat menorehkan malam
IRAMA = Pengulangan unsur yang teratur`,
};

const SEMUA = [...LEVELS];
export type DataArena =
  | { soal: Soal[] } | { pasangan: { a: string; b: string; level: typeof SEMUA }[] }
  | { set: SetKelompok } | { set: SetUrut } | { kata: KataTts[] };

const baris = (t: string) => t.replace(/\r/g, '').split('\n').map((x) => x.trim());
const pendek = (s: string, n: number) => s.slice(0, n);

export function parseArena(jenis: JenisArena, teks: string): { ok: DataArena; n: number } | { error: string } {
  if (teks.length > 20_000) return { error: 'Teks terlalu panjang (maks. 20.000 karakter).' };
  const L = baris(teks);
  if (jenis === 'kuis') {
    const blok = teks.replace(/\r/g, '').split(/\n\s*\n/).map(baris).map((b) => b.filter(Boolean)).filter((b) => b.length);
    const soal: Soal[] = [];
    for (const [i, b] of blok.entries()) {
      const q = b[0]!; const opsi: string[] = []; let jawab = -1; let bahas = '';
      for (const l of b.slice(1)) {
        if (l.startsWith('*')) { jawab = opsi.length; opsi.push(pendek(l.slice(1).trim(), 160)); }
        else if (l.startsWith('-')) opsi.push(pendek(l.slice(1).trim(), 160));
        else if (l.startsWith('>')) bahas = pendek(l.slice(1).trim(), 400);
        else return { error: `Soal ${i + 1}: baris "${l.slice(0, 40)}" harus diawali "*" (jawaban benar), "-" (pilihan lain), atau ">" (pembahasan).` };
      }
      if (opsi.length < 2 || opsi.length > 4) return { error: `Soal ${i + 1}: perlu 2–4 pilihan.` };
      if (jawab < 0) return { error: `Soal ${i + 1}: tandai satu jawaban benar dengan "*".` };
      if (b.slice(1).filter((l) => l.startsWith('*')).length > 1) return { error: `Soal ${i + 1}: hanya boleh satu jawaban benar.` };
      if (q.length < 5) return { error: `Soal ${i + 1}: pertanyaan terlalu pendek.` };
      soal.push({ q: pendek(q, 300), opsi, jawab, bahas, level: SEMUA });
    }
    if (soal.length < 3 || soal.length > 30) return { error: 'Tulis 3–30 soal, dipisahkan satu baris kosong.' };
    return { ok: { soal }, n: soal.length };
  }
  const isi = L.filter(Boolean);
  const pasangan = (minimal: number, maks: number, nama: string) => {
    const ps: [string, string][] = [];
    for (const l of isi) {
      const m = l.match(/^(.+?)\s*=\s*(.+)$/);
      if (!m) return { error: `Baris "${l.slice(0, 40)}" belum memakai tanda "=" (${nama}).` };
      ps.push([pendek(m[1]!.trim(), 80), pendek(m[2]!.trim(), 160)]);
    }
    if (ps.length < minimal || ps.length > maks) return { error: `Tulis ${minimal}–${maks} baris.` };
    return { ps };
  };
  if (jenis === 'memori') {
    const r = pasangan(4, 12, 'istilah = arti');
    if ('error' in r) return { error: r.error! };
    return { ok: { pasangan: r.ps.map(([a, b]) => ({ a, b, level: SEMUA })) }, n: r.ps.length };
  }
  if (jenis === 'kelompok') {
    const head = isi[0]?.match(/^kelompok\s*:\s*(.+)$/i);
    if (!head) return { error: 'Baris pertama harus "Kelompok: A | B" (2–4 nama kelompok dipisah "|").' };
    const kelompok = head[1]!.split('|').map((x) => pendek(x.trim(), 40)).filter(Boolean);
    if (kelompok.length < 2 || kelompok.length > 4) return { error: 'Tulis 2–4 kelompok.' };
    isi.shift();
    const r = pasangan(4, 16, 'kartu = kelompok');
    if ('error' in r) return { error: r.error! };
    const item: { t: string; k: number }[] = [];
    for (const [t, g] of r.ps) {
      const k = kelompok.findIndex((x) => x.toLowerCase() === g.toLowerCase());
      if (k < 0) return { error: `Kelompok "${g}" untuk "${t}" tidak ada di baris pertama.` };
      item.push({ t, k });
    }
    if (new Set(item.map((x) => x.t)).size !== item.length) return { error: 'Ada kartu yang ditulis dua kali.' };
    return { ok: { set: { judul: '', kelompok, item, level: SEMUA } }, n: item.length };
  }
  if (jenis === 'urut') {
    const bahas = isi.filter((l) => l.startsWith('>')).map((l) => l.slice(1).trim()).join(' ');
    const urutan = isi.filter((l) => !l.startsWith('>')).map((l) => pendek(l.replace(/^\d+[.)]\s*/, ''), 120));
    if (urutan.length < 3 || urutan.length > 8) return { error: 'Tulis 3–8 langkah, satu per baris, dalam urutan yang benar.' };
    if (new Set(urutan).size !== urutan.length) return { error: 'Ada langkah yang sama persis; buat setiap langkah berbeda.' };
    return { ok: { set: { judul: '', urutan, bahas: pendek(bahas, 400), level: SEMUA } }, n: urutan.length };
  }
  const r = pasangan(4, 12, 'KATA = petunjuk');
  if ('error' in r) return { error: r.error! };
  const kata: KataTts[] = [];
  for (const [k, p] of r.ps) {
    const w = k.toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z]{3,10}$/.test(w)) return { error: `"${k}": kata harus 3–10 huruf A–Z tanpa spasi, angka, atau tanda baca.` };
    kata.push({ kata: w, petunjuk: p, level: SEMUA });
  }
  if (new Set(kata.map((x) => x.kata)).size !== kata.length) return { error: 'Ada kata yang ditulis dua kali.' };
  return { ok: { kata }, n: kata.length };
}

/** Teks asli disimpan bersama data agar guru bisa menyunting ulang. */
export interface SetArena { id: string; class_id: string; game: JenisArena; title: string; published: boolean; data: { teks: string } & DataArena; created_at: string }
