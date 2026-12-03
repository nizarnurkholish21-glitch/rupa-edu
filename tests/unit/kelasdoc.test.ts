import JSZip from 'jszip';
import { XMLValidator } from 'fast-xml-parser';
import { describe, expect, it } from 'vitest';
import type { Bahan } from '../../src/lib/administrasi/docx';
import { parseKalender } from '../../src/lib/administrasi/kalender';
import { barisJurnal, daftarIsiDoc, jurnalDoc, petaMinggu, seninDari, TEMPLATE_KELAS } from '../../src/lib/administrasi/kelasdoc';
import type { Perencanaan, Tp } from '../../src/lib/administrasi/perencanaan';
import type { AttRecord, AttSession } from '../../src/lib/lms/attendance';

const k = parseKalender('```json\n' + JSON.stringify({
  rupa_kalender: 1, tahun_ajaran: '2026/2027', hari_sekolah: 5,
  semester: [
    { ke: 1, mulai: '2026-07-13', selesai: '2026-08-28', tidak_efektif: [{ mulai: '2026-07-13', selesai: '2026-07-15', keterangan: 'MPLS' }, { mulai: '2026-08-24', selesai: '2026-08-28', keterangan: 'STS' }] },
    { ke: 2, mulai: '2027-01-04', selesai: '2027-01-29', tidak_efektif: [] }],
}) + '\n```');
if ('error' in k) throw new Error(k.error);
const tp = (kode: string, semester: number, jp: number): Tp => ({ kode, semester, elemen: ['Mengalami'], tujuan: `Murid mampu melakukan hal ${kode} dengan baik.`, materi: `Materi ${kode}`, kegiatan: '', asesmen: '', karya: '', jp, sumber: '' });
const rencana: Perencanaan = { rupa_perencanaan: 1, tp: [tp('10.1', 1, 4), tp('10.2', 1, 4), tp('10.3', 2, 2)] };
const bahan: Bahan = {
  kop: { nama: 'SMA Uji Nusantara', kota: 'Bandung', kepala_nama: 'Kepala Uji', kepala_nip: '123', logo: null },
  kelas: { tahun_ajaran: '2026/2027', fase: 'E', tingkat: 'X', rombel: ['X-1', 'X-2'], jp_per_minggu: 2, menit_per_jp: 45, guru_nama: 'Guru Uji', guru_nip: null },
  cp: null, rencana, kalender: k.ok, tanggal: '2026-07-13',
};
const xml = async (u8: Uint8Array) => (await JSZip.loadAsync(u8)).file('word/document.xml')!.async('string');

describe('Jurnal mengajar', () => {
  it('senin dari tanggal mana pun dalam minggu itu', () => {
    expect(seninDari('2026-07-22')).toBe('2026-07-20');
    expect(seninDari('2026-07-26T09:00:00+07:00')).toBe('2026-07-20');
    expect(seninDari('2026-07-20')).toBe('2026-07-20');
  });
  it('peta minggu memakai alokasi Promes: 10.1 di dua minggu efektif pertama', () => {
    const p = petaMinggu(bahan);
    expect(p.get('2026-07-20')?.tp.map((x) => x.t.kode)).toEqual(['10.1']);
    expect(p.get('2026-08-03')?.tp.map((x) => x.t.kode)).toEqual(['10.2']);
    expect(p.get('2026-08-24')?.efektif).toBe(false);
  });
  it('dari absensi: tanggal sesi, TP minggu itu, rekap kehadiran', () => {
    const s: AttSession[] = [{ id: 's1', class_id: 'c', title: 'Garis dan bidang', starts_at: '2026-07-22T07:30:00+07:00', late_after: 10, open: false }];
    const r: AttRecord[] = [
      { session_id: 's1', student_id: 'a', status: 'hadir', method: 'kode', note: null, recorded_at: '' },
      { session_id: 's1', student_id: 'b', status: 'sakit', method: 'guru', note: null, recorded_at: '' },
    ];
    const rows = barisJurnal(bahan, s, r);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ tanggal: '2026-07-22', semester: 1, topik: 'Garis dan bidang' });
    expect(rows[0]!.tp.map((t) => t.kode)).toEqual(['10.1']);
    expect(rows[0]!.hadir).toMatchObject({ hadir: 1, sakit: 1, alpa: 0 });
  });
  it('tanpa absensi: kerangka satu baris per minggu efektif', () => {
    const rows = barisJurnal(bahan, [], []);
    expect(rows.every((x) => x.hadir === null)).toBe(true);
    expect(rows.map((x) => x.tanggal)).toContain('2026-07-20');
    expect(rows.map((x) => x.tanggal)).not.toContain('2026-08-24');
  });
  it('Word: kop, judul, TP, keterangan sumber data; XML valid', async () => {
    const x = await xml(await jurnalDoc(bahan, 'X-1', barisJurnal(bahan, [], []), false));
    expect(XMLValidator.validate(x)).toBe(true);
    for (const t of ['SMA UJI NUSANTARA', 'JURNAL MENGAJAR GURU', 'X-1', '10.1 Murid mampu', 'per minggu efektif', 'Kepala Uji']) expect(x).toContain(t);
  });
  it('tanpa kalender dan TP: tetap jadi dengan keterangan', async () => {
    const b = { ...bahan, kalender: null, rencana: null };
    const x = await xml(await jurnalDoc(b, 'X-1', barisJurnal(b, [], []), false));
    expect(x).toContain('kalender akademik belum dikonfirmasi');
  });
});

describe('Template administrasi kelas & daftar isi', () => {
  it('enam template, semuanya ber-kop dan XML valid', async () => {
    expect(TEMPLATE_KELAS.map((t) => t.kode)).toEqual(['jadwal', 'piket', 'struktur', 'denah', 'tamu', 'kejadian']);
    for (const t of TEMPLATE_KELAS) {
      const x = await xml(await t.buat(bahan, 'X-2'));
      expect(XMLValidator.validate(x)).toBe(true);
      expect(x).toContain('SMA UJI NUSANTARA');
      expect(x).toContain('X-2');
    }
  });
  it('catatan kejadian mengingatkan privasi peserta didik', async () => {
    const x = await xml(await TEMPLATE_KELAS.find((t) => t.kode === 'kejadian')!.buat(bahan));
    expect(x).toContain('inisial atau kode');
  });
  it('daftar isi mengelompokkan per folder dan mencantumkan yang belum lengkap', async () => {
    const x = await xml(await daftarIsiDoc(bahan, [
      { folder: '01 Perencanaan', berkas: 'ATP.docx', keterangan: 'ATP' },
      { folder: '05 Administrasi Kelas', berkas: 'Jadwal Pelajaran.docx', keterangan: 'Jadwal' },
    ], ['Belum ada set soal.']));
    expect(XMLValidator.validate(x)).toBe(true);
    for (const t of ['DAFTAR ISI PAKET', '01 Perencanaan', '05 Administrasi Kelas', 'ATP.docx', 'Belum lengkap', 'Belum ada set soal.']) expect(x).toContain(t);
  });
});
