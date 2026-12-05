import JSZip from 'jszip';
import { generatePlan } from './generate';
import { DPL, Plan, type Meeting } from './types';

/**
 * Impor Modul Ajar (.docx) berformat umum "Modul Ajar Deep Learning": A. Identitas, B. Identifikasi, DESAIN PEMBELAJARAN
 * (A. CP, B. Lintas Disiplin, C. Tujuan, D. Topik, E. Kerangka, F. Langkah per pertemuan, G. Asesmen).
 * Isi disalin apa adanya ke modul ajar RUPA milik guru (privat); bagian yang tidak ditemukan diisi templat baku RUPA
 * dan dilaporkan agar guru melengkapinya.
 */
const ENT: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };
export async function docxParagraphs(buf: ArrayBuffer | Uint8Array): Promise<string[]> {
  const zip = await JSZip.loadAsync(buf);
  const xml = await zip.file('word/document.xml')?.async('string');
  if (!xml) throw new Error('Berkas bukan dokumen Word (.docx) yang valid.');
  return xml.split(/<\/w:p>/).map((p) => [...p.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:br\/>/g)].map((m) => m[1] ?? ' ').join('')
    .replace(/&(amp|lt|gt|quot|apos);/g, (m) => ENT[m] ?? m).replace(/\s+/g, ' ').trim()).filter(Boolean);
}

export interface ModulImpor {
  judul: string; kelas: string; fase: string; semester: string; jpPerPertemuan: number | null; menitPerJp: number | null;
  kesiapan: string; karakteristik: string; dpl: string[]; lintas: string; tujuan: string; topik: string;
  pedagogis: string; kemitraan: string; lingkungan: string; digital: string;
  pertemuan: { judul: string; tujuan: string; pembukaan: [number, string]; inti: [number, string]; penutup: [number, string] }[];
  asesmen: { awal: string; proses: string; akhir: string }; ditemukan: string[]; kurang: string[];
}

const re = (s: string) => new RegExp(s, 'i');
const H = {
  identitas: re('^A\\.\\s*Identitas'), identifikasi: re('^B\\.\\s*Identifikasi'), dpl: re('^(D|C)\\.?\\s*Dimensi Profil'), desain: re('^DESAIN PEMBELAJARAN'),
  cp: re('^A\\.\\s*Capaian'), lintas: re('^B\\.\\s*Lintas'), tujuan: re('^C\\.\\s*Tujuan'), topik: re('^D\\.\\s*Topik'), kerangka: re('^E\\.\\s*Kerangka'),
  langkah: re('^F\\.\\s*Langkah'), asesmen: re('^G\\.\\s*Asesmen'), akhir: /^(H\.\s|LAMPIRAN\b|Mengetahui,?$|REFLEKSI( GURU| PESERTA)?$|DAFTAR PUSTAKA)/,
};
const potong = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const gabung = (ps: string[], n: number) => potong(ps.join('\n'), n);

function bagian(ps: string[], mulai: RegExp, berhenti: RegExp[]): string[] | null {
  const i = ps.findIndex((p) => mulai.test(p));
  if (i < 0) return null;
  let j = ps.length;
  for (let k = i + 1; k < ps.length; k++) if (berhenti.some((r) => r.test(ps[k]!))) { j = k; break; }
  return ps.slice(i + 1, j);
}

function subLabel(ps: string[], label: RegExp, semua: RegExp[]): string[] {
  const i = ps.findIndex((p) => label.test(p));
  if (i < 0) return [];
  const j = ps.findIndex((p, k) => k > i && semua.some((r) => r.test(p)));
  const isi = ps.slice(i, j < 0 ? ps.length : j);
  // Baris judul (mis. "Kegiatan Pendahuluan (15 menit)") dibuang; bila judul diikuti isi pada baris yang sama, isinya dipertahankan.
  const sisa = isi[0]!.replace(label, '');
  const m = sisa.match(/^[^:]{0,80}:\s*(.+)$/);
  isi[0] = isi[0]!.length < 90 && !m ? '' : m ? m[1]! : sisa.replace(/^[\s:()-]+/, '');
  return isi.filter(Boolean);
}

const menitDari = (s: string) => { const m = s.match(/(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?\s*menit/i); return m ? Number(m[2] ?? m[1]) : 0; };

function bagiPertemuan(ps: string[]): { judul: string; isi: string[] }[] {
  const idx = ps.map((p, i) => (/^Pertemuan\s*(ke[-\s]*)?\d+/i.test(p) ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) return [{ judul: '', isi: ps }];
  return idx.map((s, k) => {
    let judul = ps[s]!.replace(/^Pertemuan\s*(ke[-\s]*)?\d+\s*[:.-]?\s*/i, '').replace(/\s*\(Fokus.*$/i, '').trim();
    let isi = ps.slice(s + 1, idx[k + 1] ?? ps.length);
    if (!judul && isi[0] && isi[0].length < 140 && !/^Kegiatan/i.test(isi[0])) { judul = isi[0]; isi = isi.slice(1); }
    return { judul, isi };
  });
}

export function parseModul(ps: string[]): ModulImpor {
  const ditemukan: string[] = [], kurang: string[] = [];
  const catat = (nama: string, ok: boolean) => (ok ? ditemukan : kurang).push(nama);
  const semuaH = Object.values(H);
  const ambil = (k: keyof typeof H) => bagian(ps, H[k], semuaH.filter((r) => r !== H[k]));
  const judul = ps.find((p) => /^(Modul\s+)?Unit\s*\d+/i.test(p)) ?? ps.find((p) => !/^MODUL AJAR|^MATA PELAJARAN/i.test(p)) ?? 'Modul ajar';
  const idt = ambil('identitas') ?? [];
  const nilai = (label: RegExp) => idt.find((p) => label.test(p))?.split(':').slice(1).join(':').trim() ?? '';
  const kfs = nilai(/^Kelas\s*\/\s*Fase/i).split('/').map((x) => x.trim());
  const alokasi = nilai(/^(Prediksi\s+)?Alokasi Waktu/i);
  const nPert = Number(alokasi.match(/(\d+)\s*Pertemuan/i)?.[1] ?? 0) || null;
  const xm = alokasi.match(/(\d+)\s*[x×]\s*(\d+)\s*menit/i);
  const jpPer = Number(alokasi.match(/(\d+)\s*JP\s*(per|\/)\s*pertemuan/i)?.[1] ?? 0) || null;
  const jpTotal = xm ? Number(xm[1]) : Number(alokasi.match(/total\s*(\d+)\s*JP/i)?.[1] ?? 0) || null;
  const kesiapan = ambil('identifikasi') ?? [];
  catat('Identifikasi kesiapan', kesiapan.length > 0);
  const dpl = (ambil('dpl') ?? []).map((p) => DPL.find((d) => p.toLowerCase().startsWith(d.split(' ')[0]!.toLowerCase()))).filter((x): x is (typeof DPL)[number] => Boolean(x));
  const lintas = ambil('lintas') ?? []; catat('Lintas disiplin', lintas.length > 0);
  const tujuan = ambil('tujuan') ?? []; catat('Tujuan pembelajaran', tujuan.length > 0);
  const topik = ambil('topik') ?? []; catat('Topik kontekstual', topik.length > 0);
  const kr = ambil('kerangka') ?? []; catat('Kerangka pembelajaran', kr.length > 0);
  const L = [/^Praktik Pedagog/i, /^Kemitraan/i, /^Lingkungan Belajar/i, /^Pemanfaatan Digital/i];
  const langkah = ambil('langkah') ?? []; catat('Langkah per pertemuan', langkah.length > 0);
  const tujuanPer = bagiPertemuan(tujuan);
  const K = [/^Kegiatan\s+(Pendahuluan|Awal|Pembuka)/i, /^Kegiatan\s+Inti/i, /^Kegiatan\s+(Penutup|Akhir)/i];
  const umum = (r: RegExp): [number, string] => { const s = subLabel(langkah, r, [...K, /^Pertemuan\s*\d+/i]); const head = langkah.find((p) => r.test(p)) ?? ''; return [menitDari(head), gabung(s.filter(Boolean), 4000)]; };
  const pertemuan = bagiPertemuan(langkah).slice(0, 8).map((m, i) => {
    const ada = (r: RegExp) => m.isi.some((p) => r.test(p));
    const sub = (r: RegExp, k: number): [number, string] => {
      if (ada(r)) { const s = subLabel(m.isi, r, K); const head = m.isi.find((p) => r.test(p)) ?? ''; return [menitDari(head), gabung(s.filter(Boolean), 4000)]; }
      if (k === 1) return [menitDari(m.judul), gabung(m.isi.filter((p) => !K.some((x) => x.test(p))), 4000)]; // inti = isi pertemuan tanpa label
      return umum(r); // pembukaan/penutup bersama untuk semua pertemuan
    };
    const tp = tujuanPer.length > 1 ? tujuanPer[i] : undefined;
    return { judul: potong((m.judul || tp?.judul || `Pertemuan ${i + 1}`).replace(/\s*\(\s*\d+[^)]*(menit|JP)[^)]*\)\s*$/i, ''), 160), tujuan: gabung(tp?.isi ?? (i === 0 ? tujuan : []), 1500), pembukaan: sub(K[0]!, 0), inti: sub(K[1]!, 1), penutup: sub(K[2]!, 2) };
  });
  const as = ambil('asesmen') ?? []; catat('Asesmen', as.length > 0);
  const A = [/^A\.\s*Asesmen Awal|^Asesmen Awal|Diagnostik/i, /^B\.\s*Asesmen Proses|^Asesmen Proses|Formatif/i, /^C\.\s*Asesmen Akhir|^Asesmen Akhir|Sumatif/i];
  const s = (r: RegExp) => gabung(subLabel(as, r, A), 2000);
  return {
    judul: potong(judul.replace(/^Modul\s+/i, ''), 160), kelas: kfs[0] ?? '', fase: (kfs[1] ?? '').replace(/[^A-F]/gi, '').toUpperCase().slice(0, 1), semester: kfs[2] ?? '',
    jpPerPertemuan: jpPer ?? (jpTotal && nPert ? Math.max(1, Math.min(6, Math.round(jpTotal / nPert))) : null), menitPerJp: xm ? Number(xm[2]) : null,
    kesiapan: gabung(kesiapan.slice(0, 12), 2000), karakteristik: gabung(kesiapan.slice(12), 2000), dpl: [...new Set(dpl)],
    lintas: gabung(lintas, 1500), tujuan: gabung(tujuan, 3000), topik: gabung(topik, 1500),
    pedagogis: gabung(subLabel(kr, L[0]!, L), 1500), kemitraan: gabung(subLabel(kr, L[1]!, L), 1000), lingkungan: gabung(subLabel(kr, L[2]!, L), 1000), digital: gabung(subLabel(kr, L[3]!, L), 1500),
    pertemuan, asesmen: { awal: s(A[0]!), proses: s(A[1]!), akhir: s(A[2]!) }, ditemukan, kurang,
  };
}

export function modulKePlan(m: ModulImpor, o: { karya: string; penyusun: string; sekolah: string; tahunAjaran: string; namaBerkas: string }): Plan {
  const jp = m.jpPerPertemuan ?? 2, menit = m.menitPerJp && m.menitPerJp >= 20 && m.menitPerJp <= 60 ? m.menitPerJp : 45;
  const t = generatePlan({ buku: 'Modul Ajar dokumen sekolah', bab: m.judul, halaman: '', penerbit: '', tahun: '', subbab: [], pertemuan: 4, karya: o.karya,
    fase: m.fase, kelas: m.kelas, semester: /genap|2/i.test(m.semester) ? '2' : /ganjil|1/i.test(m.semester) ? '1' : '', mapel: 'Seni Rupa', sekolah: o.sekolah, penyusun: o.penyusun, jp, menit, tahunAjaran: o.tahunAjaran });
  const isi = (v: string, dflt: string) => (v.trim() ? v : dflt);
  const pertemuan: Meeting[] = (m.pertemuan.length ? m.pertemuan : [{ judul: m.judul, tujuan: m.tujuan, pembukaan: [0, ''] as [number, string], inti: [0, ''] as [number, string], penutup: [0, ''] as [number, string] }]).map((p, i) => {
    const d = t.pertemuan[Math.min(i, t.pertemuan.length - 1)]!;
    const menitTotal = jp * menit;
    const pm = p.pembukaan[0] || d.pembukaan.menit, pt = p.penutup[0] || d.penutup.menit;
    return { ...d, judul: p.judul, tujuan: isi(p.tujuan, d.tujuan), halaman: '',
      pembukaan: { menit: pm, isi: isi(p.pembukaan[1], d.pembukaan.isi) },
      inti: { menit: p.inti[0] || Math.max(0, menitTotal - pm - pt), isi: isi(p.inti[1], d.inti.isi) },
      penutup: { menit: pt, isi: isi(p.penutup[1], d.penutup.isi) } };
  });
  const plan = {
    ...t,
    sumber: { buku: `Modul Ajar sekolah: ${o.namaBerkas}`.slice(0, 300), bab: m.judul, halaman: '', penerbit: '', tahun: '' },
    identifikasi: { kesiapan: isi(m.kesiapan, t.identifikasi.kesiapan), karakteristik_materi: isi(m.karakteristik, t.identifikasi.karakteristik_materi), dpl: m.dpl.length ? m.dpl : t.identifikasi.dpl },
    desain: { ...t.desain, tujuan: isi(m.tujuan, t.desain.tujuan), topik_kontekstual: isi(m.topik, t.desain.topik_kontekstual), lintas_disiplin: isi(m.lintas, t.desain.lintas_disiplin),
      praktik_pedagogis: isi(m.pedagogis, t.desain.praktik_pedagogis), kemitraan: isi(m.kemitraan, t.desain.kemitraan), lingkungan: isi(m.lingkungan, t.desain.lingkungan), digital: isi(m.digital, t.desain.digital) },
    pertemuan,
    asesmen: { awal: isi(m.asesmen.awal, t.asesmen.awal), proses: isi(m.asesmen.proses, t.asesmen.proses), akhir: isi(m.asesmen.akhir, t.asesmen.akhir) },
  };
  return Plan.parse(plan);
}

/** Usulan karya akhir dari judul unit modul sekolah (bisa diganti guru). */
const PETA_KARYA: [RegExp, string][] = [
  [/publikasi|pameran/i, 'pameran'], [/ilustrasi/i, 'ilustrasi'], [/kriya/i, 'kriya'], [/mockup|prototipe/i, 'kemasan'],
  [/desain/i, 'poster'], [/tiga dimensi|terapan/i, 'bahan-bekas'], [/dua dimensi|ekspresi personal/i, 'lukis'],
  [/jurnal visual/i, 'zine'], [/bahan dan aneka teknik|eksplorasi|eksperimen/i, 'mozaik'], [/seni terpadu/i, 'properti-panggung'],
  [/masalah|lingkungan sekitar/i, 'seni-berdampak'], [/apresiasi|mengamati|mendeskripsikan/i, 'zine'],
];
export const usulKarya = (judul: string) => PETA_KARYA.find(([r]) => r.test(judul))?.[1] ?? 'gambar';

/** "UNIT: 8 PENCIPTAAN KARYA SENI RUPA TERAPAN" → { no: 8, judul: "Unit 8 Penciptaan Karya Seni Rupa Terapan" }. */
const KECIL = new Set(['dan', 'di', 'dari', 'yang', 'dalam', 'untuk', 'ke', 'pada', 'atau']);
export function judulUnit(s: string): { no: number | null; judul: string } {
  const m = s.match(/unit(?:\s+pembelajaran)?\s*[:.-]?\s*(\d+)\s*[:.\-–]?\s*(.*)$/i);
  if (!m) return { no: null, judul: s.trim() };
  const isi = m[2]!.replace(/^[\s:.\-–]+/, '').trim();
  const huruf = isi === isi.toUpperCase() ? isi.toLowerCase() : isi;
  const rapi = huruf.split(/\s+/).map((w, i) => (i > 0 && KECIL.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
  return { no: Number(m[1]), judul: `Unit ${m[1]} ${rapi}`.trim() };
}

export const TANDA_MENIT = '[Perlu ditinjau guru:';
/** Sesuaikan menit setiap pertemuan dengan alokasi Data Kelas (jp × menit), sebanding; tandai agar ditinjau guru. */
export function sesuaikanMenit<T extends { pembukaan: { menit: number; isi: string }; inti: { menit: number; isi: string }; penutup: { menit: number; isi: string } }>(ms: T[], target: number): { ms: T[]; diubah: number } {
  let diubah = 0;
  const hasil = ms.map((m) => {
    const total = m.pembukaan.menit + m.inti.menit + m.penutup.menit;
    if (!total || total === target) return m;
    diubah += 1;
    const pb = Math.max(3, Math.round((m.pembukaan.menit / total) * target));
    const pt = Math.max(3, Math.round((m.penutup.menit / total) * target));
    const it = Math.max(5, target - pb - pt);
    const catatan = `${TANDA_MENIT} alokasi pertemuan disesuaikan RUPA dari ${total} menit menjadi ${target} menit. Pilih kegiatan inti yang diutamakan, sisanya jadikan tugas atau pertemuan berikutnya.]`;
    const isi = m.inti.isi.startsWith(TANDA_MENIT) ? m.inti.isi.replace(/^\[Perlu ditinjau guru:[^\]]*\]\n?/, '') : m.inti.isi;
    return { ...m, pembukaan: { ...m.pembukaan, menit: pb }, inti: { menit: it, isi: `${catatan}\n${isi}`.slice(0, 4000) }, penutup: { ...m.penutup, menit: pt } };
  });
  return { ms: hasil, diubah };
}
