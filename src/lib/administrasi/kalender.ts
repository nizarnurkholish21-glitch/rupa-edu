import { z } from 'zod';

/**
 * RUPA-KALENDER: kalender akademik sekolah dalam bentuk data. Berkas kalender (PDF/gambar/Excel) diunggah admin,
 * diubah ke JSON ini lewat Claude, ditempel balik, lalu dikonfirmasi admin. RUPA menghitung minggu efektif darinya.
 */
const Tanggal = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'format tanggal harus YYYY-MM-DD')
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), 'tanggal tidak valid');
const Rentang = z.object({
  mulai: Tanggal, selesai: Tanggal,
  keterangan: z.string().trim().min(1).max(200),
  jenis: z.enum(['libur', 'ujian', 'kegiatan']).default('libur'),
  /** Kosong = berlaku untuk semua kelas; diisi = hanya kelas itu (mis. TKA hanya XII, study tour hanya XI). */
  tingkat: z.array(z.enum(['X', 'XI', 'XII'])).max(3).default([]),
}).refine((r) => r.mulai <= r.selesai, 'tanggal selesai sebelum tanggal mulai');
const Semester = z.object({
  ke: z.coerce.number().int().min(1).max(2),
  mulai: Tanggal, selesai: Tanggal,
  tidak_efektif: z.array(Rentang).max(80).default([]),
}).refine((s) => s.mulai < s.selesai, 'semester selesai sebelum mulai');
export const KalenderIn = z.object({
  rupa_kalender: z.literal(1),
  tahun_ajaran: z.string().trim().regex(/^20\d{2}\/20\d{2}$/, 'contoh: 2026/2027'),
  semester: z.array(Semester).min(1).max(2),
  hari_sekolah: z.coerce.number().int().min(5).max(6).default(5),
  /** Koreksi manual per minggu (tanggal Senin → efektif atau tidak), diisi admin saat konfirmasi. */
  koreksi: z.record(z.string(), z.boolean()).default({}),
});
export type Kalender = z.infer<typeof KalenderIn>;

export interface Minggu { senin: string; bulan: string; ke: number; hariEfektif: number; efektif: boolean; keterangan: string[]; dikoreksi: boolean }
export interface RekapBulan { bulan: string; label: string; jumlah: number; tidakEfektif: number; efektif: number; keterangan: string[] }

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const iso = (d: Date) => d.toISOString().slice(0, 10);
const day = (s: string) => new Date(`${s}T00:00:00Z`);
const add = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);
export const labelBulan = (ym: string) => `${BULAN[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
export const tanggalID = (s: string) => { const d = day(s); return `${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

/**
 * Minggu-minggu satu semester (Senin–Jumat, atau Senin–Sabtu bila 6 hari sekolah).
 * Satu minggu dihitung efektif bila sedikitnya 3 hari sekolahnya tidak tertutup libur/ujian/kegiatan.
 * Minggu masuk ke bulan tempat hari Kamisnya jatuh (aturan mayoritas hari). Koreksi admin selalu menang.
 */
export function mingguSemester(k: Kalender, ke: number, tingkat?: 'X' | 'XI' | 'XII'): Minggu[] {
  const s = k.semester.find((x) => x.ke === ke);
  if (!s) return [];
  const start = day(s.mulai), end = day(s.selesai);
  let mon = add(start, -((start.getUTCDay() + 6) % 7));
  const out: Minggu[] = [];
  const perBulan = new Map<string, number>();
  while (mon <= end) {
    const hari: string[] = [];
    for (let i = 0; i < k.hari_sekolah; i++) { const d = add(mon, i); if (d >= start && d <= end) hari.push(iso(d)); }
    const ket = new Set<string>();
    let efektifHari = 0;
    for (const h of hari) {
      const pada = s.tidak_efektif.filter((r) => r.mulai <= h && h <= r.selesai);
      const kena = pada.filter((r) => !r.tingkat.length || (tingkat !== undefined && r.tingkat.includes(tingkat)));
      // Tanpa tingkat (tampilan admin): kegiatan khusus kelas tertentu hanya dicatat, tidak membuat minggu tidak efektif.
      pada.filter((r) => !kena.includes(r)).forEach((r) => { if (tingkat === undefined) ket.add(`${r.keterangan} (khusus ${r.tingkat.join(', ')})`); });
      if (kena.length) kena.forEach((r) => ket.add(r.keterangan)); else efektifHari++;
    }
    const senin = iso(mon);
    const bulan = iso(add(mon, 3)).slice(0, 7);
    const ke2 = (perBulan.get(bulan) ?? 0) + 1; perBulan.set(bulan, ke2);
    const otomatis = efektifHari >= 3;
    const koreksi = k.koreksi[senin];
    out.push({ senin, bulan, ke: ke2, hariEfektif: efektifHari, efektif: koreksi ?? otomatis, keterangan: [...ket], dikoreksi: koreksi !== undefined && koreksi !== otomatis });
    mon = add(mon, 7);
  }
  return out;
}

export function rekapBulan(ws: Minggu[]): RekapBulan[] {
  const map = new Map<string, RekapBulan>();
  for (const w of ws) {
    const r = map.get(w.bulan) ?? { bulan: w.bulan, label: labelBulan(w.bulan), jumlah: 0, tidakEfektif: 0, efektif: 0, keterangan: [] };
    r.jumlah++; if (w.efektif) r.efektif++; else r.tidakEfektif++;
    for (const k of w.keterangan) if (!r.keterangan.includes(k)) r.keterangan.push(k);
    map.set(w.bulan, r);
  }
  return [...map.values()];
}

export const KALENDER_CONTOH = `{
  "rupa_kalender": 1,
  "tahun_ajaran": "2026/2027",
  "hari_sekolah": 5,
  "semester": [
    {
      "ke": 1, "mulai": "2026-07-13", "selesai": "2026-12-18",
      "tidak_efektif": [
        { "mulai": "2026-08-17", "selesai": "2026-08-17", "keterangan": "HUT RI", "jenis": "libur" },
        { "mulai": "2026-09-21", "selesai": "2026-09-25", "keterangan": "Sumatif Tengah Semester", "jenis": "ujian" },
        { "mulai": "2026-11-02", "selesai": "2026-11-05", "keterangan": "TKA", "jenis": "ujian", "tingkat": ["XII"] }
      ]
    },
    { "ke": 2, "mulai": "2027-01-04", "selesai": "2027-06-18", "tidak_efektif": [] }
  ]
}`;

export function kalenderPrompt(sekolah: string, tahun: string): string {
  return `Assalamu'alaikum. Saya lampirkan kalender akademik ${sekolah} tahun ajaran ${tahun}. Tolong ubah menjadi data untuk RUPA EDU.

ATURAN
1. Baca kalender dengan teliti. Untuk setiap semester, tulis tanggal hari pertama dan terakhir kegiatan belajar.
2. Tulis SEMUA tanggal yang tidak dipakai untuk kegiatan belajar biasa di "tidak_efektif": libur nasional, cuti bersama, libur semester, ujian/asesmen (STS, SAS/SAT, ujian sekolah), MPLS, class meeting, dan kegiatan sekolah sepanjang hari. "jenis": "libur", "ujian", atau "kegiatan".
3. Tanggal format YYYY-MM-DD. Rentang satu hari: mulai = selesai.
4. JANGAN menambah tanggal yang tidak ada di kalender, dan jangan mengira-ngira. Bila ada tanggal yang tidak terbaca atau meragukan, sebutkan di luar blok JSON agar saya periksa.
5. Bila suatu kegiatan hanya untuk kelas tertentu (mis. TKA/ujian akhir jenjang untuk XII, study tour untuk XI, MPLS untuk X), isi "tingkat" dengan kelas itu, misalnya ["XII"]. Kosongkan bila berlaku untuk semua kelas.
6. "hari_sekolah": 5 bila Senin–Jumat, 6 bila Senin–Sabtu. Kegiatan yang jatuh pada hari libur sekolah (mis. Sabtu pada sekolah 5 hari) tidak perlu ditulis.
7. Terakhir, tulis SATU blok \`\`\`json persis dengan format contoh ini:

\`\`\`json
${KALENDER_CONTOH}
\`\`\``;
}

export function parseKalender(text: string): { ok: Kalender } | { error: string } {
  const fence = [...text.matchAll(/```(?:json)?\s*\n([\s\S]*?)```/g)].map((m) => m[1]!).filter((b) => b.includes('rupa_kalender'));
  const raw = fence.length ? fence[fence.length - 1]! : text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  if (!raw.trim()) return { error: 'Tidak menemukan blok JSON RUPA-KALENDER.' };
  let json: unknown;
  try { json = JSON.parse(raw); } catch (e) { return { error: `JSON tidak terbaca (${(e as Error).message}).` }; }
  const r = KalenderIn.safeParse(json);
  if (!r.success) { const i = r.error.issues[0]!; return { error: `Isi belum sesuai di ${i.path.map((p) => (typeof p === 'number' ? `#${p + 1}` : String(p))).join(' › ') || 'akar'}: ${i.message}.` }; }
  const sem = r.data.semester.map((s) => s.ke);
  if (new Set(sem).size !== sem.length) return { error: 'Nomor semester ganda.' };
  const [a, b] = r.data.tahun_ajaran.split('/').map(Number);
  if (b !== a! + 1) return { error: 'Tahun ajaran harus berurutan, misalnya 2026/2027.' };
  return { ok: r.data };
}
