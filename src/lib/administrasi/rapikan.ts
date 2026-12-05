import type { Tp } from './perencanaan';

/**
 * Merapikan TP: (1) usulan elemen CP dari kata kerja dan isi TP bila elemen kosong; (2) JP disesuaikan agar total per semester
 * sama dengan JP tersedia (minggu efektif × JP per minggu), dengan perbandingan antar-TP tetap.
 * Usulan elemen hanyalah bantuan; guru memeriksa.
 */
const KUNCI: [string, RegExp][] = [
  ['Mengalami', /\b(mengidentifikasi|mengamati|mendefinisikan|mengenal|mengetahui|memahami|menjelaskan|mendeskripsikan|mengelompokkan|membandingkan|menguraikan|observasi|mengumpulkan informasi|menemukan)/i],
  ['Merefleksikan', /\b(mengapresiasi|merefleksikan|refleksi|mempresentasikan|presentasi|menilai|mengevaluasi|umpan balik|kritik|argumentasi|berargumentasi|menginterpretasi|apresiasi|mengomunikasikan|mengkomunikasikan)/i],
  ['Berpikir dan Bekerja Artistik', /\b(merancang|merencanakan|perancangan|konsep|sketsa|mengeksplorasi|eksplorasi|bereksperimen|eksperimen|memilih (alat|bahan|teknik|media)|alat dan bahan|design thinking|mockup|prototipe|kerja ?sama|berkolaborasi|jurnal visual|mendokumentasikan|tertib kerja)/i],
  ['Menciptakan', /\b(membuat|menciptakan|penciptaan|merealisasikan|menyelesaikan karya|berkarya|menghasilkan karya|mengembangkan gagasan berkarya)/i],
  ['Berdampak', /\b(publikasi|pameran|memamerkan|katalog|permasalahan sosial|masalah sosial|masalah lingkungan|isu|dampak|masyarakat|mengatasi masalah)/i],
];

export function usulElemen(teks: string, namaCp: string[]): string[] {
  const skor = KUNCI.map(([nama, re]) => ({ nama, n: (teks.match(new RegExp(re.source, 'gi')) ?? []).length }))
    .filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 2);
  const pilih = skor.length ? skor.map((x) => x.nama) : ['Mengalami'];
  return pilih.map((p) => namaCp.find((c) => c.toLowerCase().startsWith(p.toLowerCase())) ?? p);
}

/** Bagi `total` sebanding `bobot` (metode sisa terbesar), setiap butir minimal 1. */
export function bagiSebanding(bobot: number[], total: number): number[] {
  if (!bobot.length) return [];
  if (total <= bobot.length) return bobot.map(() => 1);
  const sisaTotal = total - bobot.length; // jatah minimal 1 per butir
  const w = bobot.some((x) => x > 0) ? bobot.map((x) => Math.max(0, x)) : bobot.map(() => 1);
  const jumlah = w.reduce((a, x) => a + x, 0);
  const mentah = w.map((x) => (x / jumlah) * sisaTotal);
  const dasar = mentah.map(Math.floor);
  let kurang = sisaTotal - dasar.reduce((a, b) => a + b, 0);
  const urut = mentah.map((m, i) => ({ i, f: m - Math.floor(m) })).sort((a, b) => b.f - a.f);
  for (const { i } of urut) { if (kurang <= 0) break; dasar[i]! += 1; kurang -= 1; }
  return dasar.map((d) => d + 1);
}

export function rapikanTp(tp: Tp[], o: { namaElemenCp: string[]; jpTersedia?: Partial<Record<1 | 2, number>> }): { tp: Tp[]; catatan: string[] } {
  const catatan: string[] = [];
  let diisi = 0;
  let hasil = tp.map((t) => {
    if (t.elemen.length) return t;
    diisi += 1;
    return { ...t, elemen: usulElemen(`${t.tujuan} ${t.materi}`, o.namaElemenCp), sumber: `${t.sumber}${t.sumber ? '; ' : ''}elemen: usulan RUPA, periksa`.slice(0, 400) };
  });
  if (diisi) catatan.push(`elemen CP diusulkan untuk ${diisi} TP (periksa)`);
  for (const s of [1, 2] as const) {
    const target = o.jpTersedia?.[s];
    const idx = hasil.map((t, i) => (t.semester === s ? i : -1)).filter((i) => i >= 0);
    if (!target || !idx.length) continue;
    const lama = idx.reduce((a, i) => a + hasil[i]!.jp, 0);
    if (lama === target) continue;
    const baru = bagiSebanding(idx.map((i) => hasil[i]!.jp), target);
    hasil = hasil.map((t, i) => { const k = idx.indexOf(i); return k < 0 ? t : { ...t, jp: Math.min(60, baru[k]!) }; });
    catatan.push(`JP semester ${s}: ${lama} → ${target} (minggu efektif × JP per minggu)`);
  }
  return { tp: hasil, catatan };
}

const ROMAWI: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };
/** Angka kelas dari teks identitas modul ("XII", "Kelas X / Fase E", "11"); null bila tidak terbaca. */
export function angkaKelas(teks: string): number | null {
  const t = teks.toUpperCase().replace(/FASE\s+[A-F]\b/g, ' ');
  const n = t.match(/\b(1[0-2]|[1-9])\b/);
  if (n) return Number(n[1]);
  const r = t.match(/\b(XII|XI|IX|X|VIII|VII|VI|IV|V|III|II|I)\b/);
  return r ? ROMAWI[r[1]!]! : null;
}
/** Modul masuk perangkat Data Kelas bila kelas di identitasnya sama; modul tanpa kelas terbaca tetap ikut (guru yang menilai). */
export const modulCocokKelas = (identitasKelas: string | undefined, tingkat: string) => {
  const a = angkaKelas(identitasKelas ?? ''), b = angkaKelas(tingkat);
  return a == null || b == null || a === b;
};
