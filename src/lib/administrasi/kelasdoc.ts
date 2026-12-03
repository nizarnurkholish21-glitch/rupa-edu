import { AlignmentType, BorderStyle, HeightRule, Paragraph, Table, TableCell, TableRow, WidthType } from 'docx';
import { grid, identitas, judul, kopBlock, landscape, pack, para, portrait, ttd, belum, type Bahan } from './docx';
import { mingguSemester, tanggalID, type Minggu } from './kalender';
import { alokasi, type Tp } from './perencanaan';
import { ATT_SHORT, ATT_STATUS, type AttRecord, type AttSession, type AttStatus } from '../lms/attendance';

/**
 * Jurnal Mengajar, template administrasi kelas kosong, dan Daftar Isi paket supervisi.
 * Isi jurnal diambil dari data: tanggal dari sesi absensi kelas RUPA, TP dari alokasi Promes pada minggu itu.
 * Kolom yang hanya guru yang tahu (catatan kejadian, kendala) sengaja dibiarkan kosong untuk diisi tangan.
 */

const tingkat = (b: Bahan) => b.kelas.tingkat as 'X' | 'XI' | 'XII';

/** Senin dari minggu yang memuat tanggal ISO (YYYY-MM-DD). */
export function seninDari(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // Senin = 0
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

export interface BarisJurnal { tanggal: string; mingguKe: number | null; semester: number | null; tp: Tp[]; jp: number; hadir: Record<AttStatus, number> | null; topik: string }

/** Peta minggu → (semester, minggu ke, TP yang dialokasikan). Kosong bila kalender belum dikonfirmasi atau TP belum disusun. */
export function petaMinggu(b: Bahan): Map<string, { semester: number; ke: number; tp: { t: Tp; jp: number }[]; efektif: boolean }> {
  const out = new Map<string, { semester: number; ke: number; tp: { t: Tp; jp: number }[]; efektif: boolean }>();
  if (!b.kalender) return out;
  const tps = b.rencana?.tp ?? [];
  for (const s of [1, 2]) {
    const ws: Minggu[] = mingguSemester(b.kalender, s, tingkat(b));
    const a = tps.length ? alokasi(tps, ws, b.kelas.jp_per_minggu, s) : null;
    for (const w of ws) {
      const tp = a ? tps.map((t, i) => ({ t, jp: a.grid.get(i)?.get(w.senin) ?? 0 })).filter((x) => x.jp > 0) : [];
      out.set(w.senin, { semester: s, ke: w.ke, tp, efektif: w.efektif });
    }
  }
  return out;
}

/** Baris jurnal: satu per sesi absensi bila kelas RUPA tertaut; bila belum, satu per minggu efektif sebagai kerangka. */
export function barisJurnal(b: Bahan, sessions: AttSession[], records: AttRecord[]): BarisJurnal[] {
  const peta = petaMinggu(b);
  const hitung = (sid: string) => {
    const c = Object.fromEntries(ATT_STATUS.map((k) => [k, 0])) as Record<AttStatus, number>;
    for (const r of records) if (r.session_id === sid) c[r.status] += 1;
    return c;
  };
  if (sessions.length) {
    return sessions.map((s) => {
      const tgl = s.starts_at.slice(0, 10);
      const m = peta.get(seninDari(tgl));
      return { tanggal: tgl, mingguKe: m?.ke ?? null, semester: m?.semester ?? null, tp: m?.tp.map((x) => x.t) ?? [], jp: b.kelas.jp_per_minggu, hadir: hitung(s.id), topik: s.title };
    });
  }
  return [...peta.entries()].filter(([, m]) => m.efektif).map(([senin, m]) => ({ tanggal: senin, mingguKe: m.ke, semester: m.semester, tp: m.tp.map((x) => x.t), jp: m.tp.reduce((a, x) => a + x.jp, 0), hadir: null, topik: '' }));
}

export function jurnalDoc(b: Bahan, rombel: string, rows: BarisJurnal[], dariAbsensi: boolean) {
  const bb = { ...b, rombel };
  const hadirTeks = (h: BarisJurnal['hadir']) => (h ? ATT_STATUS.filter((k) => h[k] > 0).map((k) => `${ATT_SHORT[k]} ${h[k]}`).join(', ') || '–' : '');
  const tabel = rows.length ? grid(
    ['No', dariAbsensi ? 'Tanggal' : 'Minggu (Senin)', 'Smt / Mg', 'Tujuan Pembelajaran', 'Materi / Kegiatan', 'JP', 'Kehadiran', 'Catatan & Kendala', 'Paraf'],
    rows.map((r, i) => [String(i + 1), tanggalID(r.tanggal), r.semester ? `${r.semester} / ${r.mingguKe}` : '–',
      r.tp.length ? r.tp.map((t) => `${t.kode} ${t.tujuan}`).join('\n') : (b.rencana?.tp.length ? '(di luar alokasi TP)' : ''),
      [r.topik, ...r.tp.map((t) => t.materi)].filter(Boolean).join('\n'), String(r.jp || ''), hadirTeks(r.hadir), '', '']),
    [4, 10, 6, 24, 20, 4, 9, 17, 6], [0, 2, 5]) : null;
  const ket = dariAbsensi
    ? 'Tanggal dan kehadiran diambil dari absensi kelas RUPA; TP dan materi dari alokasi Promes pada minggu tersebut. Isi kolom catatan dan paraf secara manual.'
    : 'Kelas RUPA untuk rombel ini belum ditautkan atau belum ada sesi absensi, sehingga jurnal disusun per minggu efektif dari Promes. Isi tanggal pertemuan, kehadiran, catatan, dan paraf secara manual.';
  return pack('Jurnal Mengajar', [landscape([
    ...kopBlock(b.kop), ...judul('JURNAL MENGAJAR GURU', `Seni Rupa · ${rombel} · ${b.kelas.tahun_ajaran}`),
    identitas(bb, [['Jumlah baris', String(rows.length)]]), new Paragraph(''),
    ...(tabel ? [tabel] : belum(b.kalender ? 'TP belum disusun dan belum ada sesi absensi' : 'kalender akademik belum dikonfirmasi admin dan belum ada sesi absensi')),
    ...para(ket, { size: 16, italics: true }),
    ...ttd(bb),
  ])]);
}

/* ---------- Template administrasi kelas (kosong, dengan kop) ---------- */

const NB = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const kosong = (n: number) => Array.from({ length: n }, () => '');
const barisKosong = (cols: number, n: number, nomor = true) => Array.from({ length: n }, (_, i) => (nomor ? [String(i + 1), ...kosong(cols - 1)] : kosong(cols)));
const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];

function kepala(b: Bahan, rombel: string | undefined, t: string) {
  const bb = rombel ? { ...b, rombel } : b;
  return { bb, head: [...kopBlock(b.kop), ...judul(t, `Tahun Ajaran ${b.kelas.tahun_ajaran}${rombel ? ` · Kelas ${rombel}` : ''}`)] };
}
const kelasIdentitas = (b: Bahan, rombel?: string) => grid(['Kelas', 'Wali Kelas', 'Tahun Ajaran'], [[rombel ?? '', '', b.kelas.tahun_ajaran]], [30, 45, 25]);

export function jadwalDoc(b: Bahan, rombel?: string) {
  const { bb, head } = kepala(b, rombel, 'JADWAL PELAJARAN');
  return pack('Jadwal Pelajaran', [landscape([...head, kelasIdentitas(b, rombel), new Paragraph(''),
    grid(['Jam ke', 'Waktu', ...HARI], Array.from({ length: 10 }, (_, i) => [String(i + 1), '', ...kosong(5)]), [6, 12, 16, 16, 16, 16, 18], [0]),
    ...para('Catatan: tandai jam istirahat dan kegiatan rutin (upacara, tadarus, salat duha/zuhur berjamaah) sesuai ketentuan sekolah.', { size: 16, italics: true }),
    ...ttd(bb)])]);
}

export function piketDoc(b: Bahan, rombel?: string) {
  const { bb, head } = kepala(b, rombel, 'DAFTAR PIKET KELAS');
  return pack('Daftar Piket', [portrait([...head, kelasIdentitas(b, rombel), new Paragraph(''),
    grid(HARI, Array.from({ length: 7 }, () => kosong(5)), [20, 20, 20, 20, 20]),
    new Paragraph(''), ...para('Tugas piket:', { bold: true, size: 20 }),
    ...['Menyapu dan merapikan meja-kursi', 'Membersihkan papan tulis', 'Membuang sampah dan memilah sampah', 'Merapikan alat dan bahan seni rupa', 'Memeriksa jendela, lampu, dan kipas sebelum pulang'].flatMap((t, i) => para(`${i + 1}. ${t}`, { size: 20 })),
    ...ttd(bb)])]);
}

export function strukturDoc(b: Bahan, rombel?: string) {
  const { bb, head } = kepala(b, rombel, 'STRUKTUR ORGANISASI KELAS');
  const kotak = (jabatan: string) => new TableCell({ width: { size: 33, type: WidthType.PERCENTAGE }, children: [...para(jabatan, { bold: true, size: 20, align: AlignmentType.CENTER, after: 0 }), ...para('\n\n…………………………', { size: 20, align: AlignmentType.CENTER, after: 0 })] });
  const kosongSel = () => new TableCell({ width: { size: 33, type: WidthType.PERCENTAGE }, borders: { top: NB, bottom: NB, left: NB, right: NB }, children: [new Paragraph('')] });
  const baris = (cells: TableCell[]) => new TableRow({ height: { value: 1300, rule: HeightRule.ATLEAST }, children: cells });
  const bagan = new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [
    baris([kosongSel(), kotak('Wali Kelas'), kosongSel()]),
    baris([kosongSel(), kotak('Ketua Kelas'), kosongSel()]),
    baris([kotak('Sekretaris'), kotak('Wakil Ketua'), kotak('Bendahara')]),
    baris([kotak('Seksi Kebersihan'), kotak('Seksi Keagamaan'), kotak('Seksi Keamanan')]),
    baris([kotak('Seksi Kesenian'), kotak('Seksi Olahraga'), kotak('Seksi Perlengkapan')]),
  ] });
  return pack('Struktur Organisasi Kelas', [portrait([...head, kelasIdentitas(b, rombel), new Paragraph(''), bagan,
    ...para('Sesuaikan jabatan dengan kebutuhan kelas. Hapus kotak yang tidak dipakai.', { size: 16, italics: true }), ...ttd(bb)])]);
}

export function denahDoc(b: Bahan, rombel?: string) {
  const { bb, head } = kepala(b, rombel, 'DENAH TEMPAT DUDUK');
  const meja = () => new TableCell({ width: { size: 16, type: WidthType.PERCENTAGE }, children: [...para('……………', { size: 18, align: AlignmentType.CENTER, after: 0 }), ...para('……………', { size: 18, align: AlignmentType.CENTER, after: 0 })] });
  const lorong = () => new TableCell({ width: { size: 4, type: WidthType.PERCENTAGE }, borders: { top: NB, bottom: NB, left: NB, right: NB }, children: [new Paragraph('')] });
  const rows = Array.from({ length: 5 }, () => new TableRow({ height: { value: 760, rule: HeightRule.ATLEAST }, children: [meja(), meja(), lorong(), meja(), meja(), lorong(), meja(), meja()] }));
  return pack('Denah Tempat Duduk', [landscape([...head, kelasIdentitas(b, rombel),
    grid(['PAPAN TULIS'], [], [100]), ...para('Meja guru: ……………………', { size: 18, align: AlignmentType.RIGHT }),
    new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows }),
    ...para('Setiap kotak = satu meja untuk dua peserta didik. Tulis nama atau kode peserta didik. Sesuaikan jumlah baris dengan ruang kelas.', { size: 16, italics: true }),
    ...ttd(bb)])]);
}

export function bukuTamuDoc(b: Bahan, rombel?: string) {
  const { bb, head } = kepala(b, rombel, 'BUKU TAMU KELAS');
  return pack('Buku Tamu Kelas', [landscape([...head, kelasIdentitas(b, rombel),
    grid(['No', 'Hari, Tanggal', 'Nama Tamu', 'Instansi / Hubungan', 'Keperluan', 'Diterima oleh', 'Paraf'], barisKosong(7, 12), [4, 14, 18, 16, 24, 14, 10], [0]),
    ...ttd(bb)])]);
}

export function kejadianDoc(b: Bahan, rombel?: string) {
  const { bb, head } = kepala(b, rombel, 'CATATAN KEJADIAN KELAS');
  return pack('Catatan Kejadian', [landscape([...head, kelasIdentitas(b, rombel), new Paragraph(''),
    grid(['No', 'Hari, Tanggal', 'Peserta Didik (inisial/kode)', 'Uraian Kejadian', 'Tindak Lanjut', 'Paraf'], barisKosong(6, 12), [4, 13, 15, 32, 26, 10], [0]),
    ...para('Untuk menjaga privasi, tulis inisial atau kode peserta didik. Hal yang berkaitan dengan kesehatan, keluarga, atau konseling diteruskan kepada wali kelas atau guru BK, tidak dirinci di sini.', { size: 16, italics: true }),
    ...ttd(bb)])]);
}

export const TEMPLATE_KELAS = [
  { kode: 'jadwal', nama: 'Jadwal Pelajaran', buat: jadwalDoc },
  { kode: 'piket', nama: 'Daftar Piket Kelas', buat: piketDoc },
  { kode: 'struktur', nama: 'Struktur Organisasi Kelas', buat: strukturDoc },
  { kode: 'denah', nama: 'Denah Tempat Duduk', buat: denahDoc },
  { kode: 'tamu', nama: 'Buku Tamu Kelas', buat: bukuTamuDoc },
  { kode: 'kejadian', nama: 'Catatan Kejadian Kelas', buat: kejadianDoc },
] as const;

/* ---------- Daftar isi paket supervisi ---------- */

export interface IsiPaket { folder: string; berkas: string; keterangan: string }

export function daftarIsiDoc(b: Bahan, isi: IsiPaket[], catatan: string[]) {
  const folders = [...new Set(isi.map((x) => x.folder))];
  return pack('Daftar Isi Paket Supervisi', [portrait([
    ...kopBlock(b.kop), ...judul('DAFTAR ISI PAKET ADMINISTRASI PEMBELAJARAN', `Seni Rupa · ${b.kelas.tingkat} · ${b.kelas.tahun_ajaran}`),
    identitas(b, [['Disusun', tanggalID(b.tanggal)]]), new Paragraph(''),
    ...folders.flatMap((f) => [
      ...para(f, { bold: true, size: 22 }),
      grid(['No', 'Berkas', 'Keterangan'], isi.filter((x) => x.folder === f).map((x, i) => [String(i + 1), x.berkas, x.keterangan]), [6, 54, 40], [0]),
      new Paragraph(''),
    ]),
    ...(catatan.length ? [...para('Belum lengkap', { bold: true, size: 22 }), ...catatan.flatMap((c) => para(`• ${c}`, { size: 20 }))] : []),
    ...para('Semua dokumen disusun dari data di RUPA EDU. Periksa kembali isinya sebelum ditandatangani.', { size: 16, italics: true }),
    ...ttd(b),
  ])]);
}

