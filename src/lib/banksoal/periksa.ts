import { BabSoal, type Butir } from './schema';

export interface Laporan { galat: string[]; peringatan: string[]; ringkasan: Record<string, Record<string, number>> }

const LEVEL_C: Record<1 | 2 | 3, string[]> = { 1: ['C2'], 2: ['C3'], 3: ['C4', 'C5', 'C6'] };
const hitung = <K extends string>(xs: Butir[], f: (b: Butir) => K) => xs.reduce<Record<string, number>>((a, b) => { const k = f(b); a[k] = (a[k] ?? 0) + 1; return a; }, {});

/** Ketentuan bank soal RUPA (dari guru): 30–50 butir/bab, 30% mudah · 50% sedang · 20% sukar, 70% literasi · 30% numerasi, C2–C6, 3 level. */
export function periksaBab(input: unknown): { data?: BabSoal; laporan: Laporan } {
  const r = BabSoal.safeParse(input);
  if (!r.success) return { laporan: { galat: r.error.issues.slice(0, 15).map((i) => `${i.path.join(' › ')}: ${i.message}`), peringatan: [], ringkasan: {} } };
  const d = r.data, s = d.soal, n = s.length;
  const galat: string[] = [], peringatan: string[] = [];
  if (n < 30 || n > 50) galat.push(`Jumlah soal ${n}; ketentuan 30–50 per bab.`);
  const ids = new Set<string>();
  for (const [i, b] of s.entries()) {
    const no = `Soal ${i + 1} (${b.id})`;
    if (ids.has(b.id)) galat.push(`${no}: id ganda.`); ids.add(b.id);
    if (b.tp > d.tp.length) galat.push(`${no}: TP ${b.tp} tidak ada.`);
    if (!LEVEL_C[b.level].includes(b.kognitif)) galat.push(`${no}: level ${b.level} tidak cocok dengan ${b.kognitif}.`);
    for (const h of b.sumber_halaman) if (h < d.bab.halaman[0] || h > d.bab.halaman[1]) galat.push(`${no}: halaman sumber ${h} di luar bab (${d.bab.halaman.join('–')}).`);
    if (!/peserta didik dapat/i.test(b.indikator)) peringatan.push(`${no}: indikator sebaiknya berpola "Disajikan …, peserta didik dapat …".`);
    if (!b.stimulus.teks && !b.stimulus.tabel && !b.stimulus.gambar.length) galat.push(`${no}: tanpa stimulus.`);
    switch (b.bentuk) {
      case 'pg': if (b.kunci >= b.opsi.length) galat.push(`${no}: kunci di luar opsi.`); break;
      case 'pgk': {
        const u = new Set(b.kunci);
        if (u.size !== b.kunci.length || b.kunci.some((k) => k >= b.opsi.length)) galat.push(`${no}: kunci PG kompleks tidak valid.`);
        if (b.kunci.length >= b.opsi.length) galat.push(`${no}: semua opsi benar — tidak ada pengecoh.`);
        break;
      }
      case 'jodoh': if (b.kunci.length !== b.kiri.length || b.kunci.some((k) => k >= b.kanan.length)) galat.push(`${no}: kunci menjodohkan tidak valid.`); break;
      case 'urut': {
        const ok = b.kunci.length === b.langkah.length && [...b.kunci].sort((a, c) => a - c).every((v, j) => v === j);
        if (!ok) galat.push(`${no}: kunci mengurutkan harus permutasi langkah.`);
        if (b.kunci.every((v, j) => v === j)) peringatan.push(`${no}: langkah sudah tersaji berurutan (acak penyajiannya).`);
        break;
      }
      case 'uraian': break;
    }
  }
  const pct = (x = 0) => Math.round((x / n) * 100);
  const kes = hitung(s, (b) => b.kesukaran), kom = hitung(s, (b) => b.kompetensi), lev = hitung(s, (b) => `L${b.level}`), bent = hitung(s, (b) => b.bentuk), kog = hitung(s, (b) => b.kognitif);
  const dekat = (aktual: number, target: number, nama: string) => { if (Math.abs(aktual - target) > 5) galat.push(`${nama} ${aktual}% (target ${target}% ±5).`); };
  dekat(pct(kes.mudah), 30, 'Mudah'); dekat(pct(kes.sedang), 50, 'Sedang'); dekat(pct(kes.sukar), 20, 'Sukar');
  dekat(pct(kom.literasi), 70, 'Literasi'); dekat(pct(kom.numerasi), 30, 'Numerasi');
  for (const l of ['L1', 'L2', 'L3']) if (!lev[l]) galat.push(`Tidak ada soal ${l}.`);
  for (const bt of ['pg', 'pgk', 'jodoh', 'urut', 'uraian']) if (!bent[bt]) peringatan.push(`Belum ada bentuk ${bt}.`);
  for (const [i] of d.tp.entries()) if (!s.some((b) => b.tp === i + 1)) peringatan.push(`TP ${i + 1} belum diukur soal mana pun.`);
  return { data: d, laporan: { galat, peringatan, ringkasan: { kesukaran: kes, kompetensi: kom, level: lev, bentuk: bent, kognitif: kog } } };
}
