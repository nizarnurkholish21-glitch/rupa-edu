import JSZip from 'jszip';
import { XMLValidator } from 'fast-xml-parser';
import { describe, expect, it } from 'vitest';
import { atpDoc, promesDoc, semuaZip, type Bahan } from '../../src/lib/administrasi/docx';
import { kalenderPrompt, mingguSemester, parseKalender, rekapBulan } from '../../src/lib/administrasi/kalender';
import { alokasi, parsePerencanaan } from '../../src/lib/administrasi/perencanaan';
import { perencanaanPrompt } from '../../src/lib/administrasi/prompt';

const kal = (over: Record<string, unknown> = {}) => '```json\n' + JSON.stringify({
  rupa_kalender: 1, tahun_ajaran: '2026/2027', hari_sekolah: 5,
  semester: [
    { ke: 1, mulai: '2026-07-13', selesai: '2026-08-28', tidak_efektif: [
      { mulai: '2026-07-13', selesai: '2026-07-15', keterangan: 'MPLS', jenis: 'kegiatan' },
      { mulai: '2026-08-17', selesai: '2026-08-17', keterangan: 'HUT RI' },
      { mulai: '2026-08-24', selesai: '2026-08-28', keterangan: 'STS', jenis: 'ujian' }] },
    { ke: 2, mulai: '2027-01-04', selesai: '2027-01-29', tidak_efektif: [] }],
  ...over,
}) + '\n```';
const okK = (t: string) => { const r = parseKalender(t); if ('error' in r) throw new Error(r.error); return r.ok; };

describe('Kalender akademik → minggu efektif', () => {
  it('menghitung minggu (Senin), bulan menurut hari Kamis, efektif bila ≥3 hari belajar', () => {
    const ws = mingguSemester(okK(kal()), 1);
    expect(ws.map((w) => `${w.senin}:${w.hariEfektif}:${w.efektif ? 'E' : '-'}`)).toEqual([
      '2026-07-13:2:-', '2026-07-20:5:E', '2026-07-27:5:E', '2026-08-03:5:E', '2026-08-10:5:E', '2026-08-17:4:E', '2026-08-24:0:-']);
    const r = rekapBulan(ws);
    expect(r.map((x) => [x.label, x.jumlah, x.efektif, x.tidakEfektif])).toEqual([['Juli 2026', 3, 2, 1], ['Agustus 2026', 4, 3, 1]]);
    expect(r[1]!.keterangan).toEqual(['HUT RI', 'STS']);
  });
  it('kegiatan khusus satu kelas hanya mengurangi minggu kelas itu', () => {
    const k = okK(kal({ semester: [{ ke: 1, mulai: '2026-07-20', selesai: '2026-08-07', tidak_efektif: [{ mulai: '2026-07-27', selesai: '2026-07-31', keterangan: 'TKA', jenis: 'ujian', tingkat: ['XII'] }] }] }));
    const ef = (t?: 'X' | 'XI' | 'XII') => mingguSemester(k, 1, t).filter((w) => w.efektif).length;
    expect([ef('X'), ef('XI'), ef('XII'), ef()]).toEqual([3, 3, 2, 3]);
    expect(mingguSemester(k, 1)[1]!.keterangan).toEqual(['TKA (khusus XII)']);
    expect(mingguSemester(k, 1, 'XII')[1]!.keterangan).toEqual(['TKA']);
  });
  it('koreksi admin menang atas perhitungan otomatis', () => {
    const ws = mingguSemester(okK(kal({ koreksi: { '2026-07-13': true, '2026-08-17': false } })), 1);
    expect(ws[0]).toMatchObject({ efektif: true, dikoreksi: true });
    expect(ws[5]).toMatchObject({ efektif: false, dikoreksi: true });
  });
  it('menolak tanggal tidak valid, rentang terbalik, tahun ajaran tidak berurutan', () => {
    expect(parseKalender(kal({ tahun_ajaran: '2026/2028' }))).toMatchObject({ error: expect.stringMatching(/berurutan/) });
    expect(parseKalender(kal({ semester: [{ ke: 1, mulai: '2026-13-01', selesai: '2026-12-01' }] }))).toMatchObject({ error: expect.stringMatching(/semester › #1 › mulai/) });
    expect(parseKalender(kal({ semester: [{ ke: 1, mulai: '2026-07-13', selesai: '2026-12-01', tidak_efektif: [{ mulai: '2026-08-02', selesai: '2026-08-01', keterangan: 'x' }] }] }))).toMatchObject({ error: expect.stringMatching(/sebelum tanggal mulai/) });
    expect(kalenderPrompt('SMA Uji', '2026/2027')).toContain('JANGAN menambah tanggal');
  });
});

const tp = (kode: string, semester: number, jp: number) => ({ kode, semester, elemen: ['Mengalami'], tujuan: `Murid mampu melakukan hal ${kode} dengan baik`, materi: `Materi ${kode}`, jp });
const rencana = (tps: unknown[]) => '```json\n' + JSON.stringify({ rupa_perencanaan: 1, tp: tps }) + '\n```';

describe('Perencanaan (TP/ATP) → Promes', () => {
  it('membaca tempelan, memberi catatan elemen yang tidak ada di CP, menolak kode ganda', () => {
    const r = parsePerencanaan(rencana([tp('10.1', 1, 4), { ...tp('10.2', 1, 3), elemen: 'Mengalami; Menggambar' }]), ['Mengalami', 'Menciptakan']);
    expect('ok' in r && r.ok.tp[1]!.elemen).toEqual(['Mengalami', 'Menggambar']);
    expect('ok' in r && r.notes[0]).toMatch(/Menggambar/);
    expect(parsePerencanaan(rencana([tp('10.1', 1, 4), tp('10.1', 1, 2)]))).toMatchObject({ error: expect.stringMatching(/ganda/) });
    expect(parsePerencanaan(rencana([{ ...tp('10.1', 3, 4) }]))).toMatchObject({ error: expect.stringMatching(/semester/) });
  });
  it('membagi JP ke minggu efektif berurutan, TP boleh berbagi minggu, kelebihan dilaporkan', () => {
    const ws = mingguSemester(okK(kal()), 1); // 5 minggu efektif
    const p = parsePerencanaan(rencana([tp('10.1', 1, 3), tp('10.2', 1, 4), tp('10.3', 1, 5), tp('10.4', 2, 2)]));
    if ('error' in p) throw new Error(p.error);
    const a = alokasi(p.ok.tp, ws, 2, 1);
    const row = (i: number) => Object.fromEntries(a.grid.get(i)!);
    expect(row(0)).toEqual({ '2026-07-20': 2, '2026-07-27': 1 });
    expect(row(1)).toEqual({ '2026-07-27': 1, '2026-08-03': 2, '2026-08-10': 1 });
    expect(row(2)).toEqual({ '2026-08-10': 1, '2026-08-17': 2 });
    expect([a.tersedia, a.terpakai, a.lebih]).toEqual([10, 10, 2]);
    expect(a.grid.has(3)).toBe(false);
  });
  it('paket Claude memuat CP resmi dan JP tersedia; tanpa CP melarang menulis dari ingatan', () => {
    const kelas = { tahun_ajaran: '2026/2027', fase: 'E', tingkat: 'X', rombel: ['X-1', 'X-2'], jp_per_minggu: 2, menit_per_jp: 45 };
    const cp = { fase: 'E', kelas: 'X', capaian_umum: 'Pada akhir fase E ...', elemen: [{ nama: 'Mengalami', deskripsi: 'Murid ...' }], sumber: 'Keputusan Kepala BSKAP 046/H/KR/2025', halaman: '10', diperiksa: true };
    const s = perencanaanPrompt({ sekolah: 'SMA Uji', kelas, cp, semester: [{ ke: 1, mingguEfektif: 16, jp: 32 }], buku: [] });
    expect(s).toContain('sumber: Keputusan Kepala BSKAP 046/H/KR/2025, hlm. 10');
    expect(s).toContain('Semester 1: 16 minggu efektif × 2 JP = 32 JP');
    expect(s).toContain('Kode TP: 10.1');
    expect(perencanaanPrompt({ sekolah: 'SMA Uji', kelas, cp: null, semester: [], buku: [] })).toContain('JANGAN menulis CP dari ingatan');
  });
});

describe('Dokumen Word', () => {
  const p = parsePerencanaan(rencana([tp('10.1', 1, 3), tp('10.2', 1, 4), { ...tp('10.3', 2, 2), karya: 'Poster <b>&</b>' }]));
  if ('error' in p) throw new Error(p.error);
  const bahan: Bahan = {
    kop: { nama: 'SMA Uji Nusantara', yayasan: 'Yayasan Uji', alamat: 'Jl. Contoh 1', kota: 'Bandung', kepala_nama: 'Kepala Uji', kepala_nip: '123', logo: null },
    kelas: { tahun_ajaran: '2026/2027', fase: 'E', tingkat: 'X', rombel: ['X-1', 'X-2'], jp_per_minggu: 2, menit_per_jp: 45, guru_nama: 'Guru Uji', guru_nip: null },
    cp: null, rencana: p.ok, kalender: okK(kal()), tanggal: '2026-07-13',
  };
  const docXml = async (u8: Uint8Array) => (await (await JSZip.loadAsync(u8)).file('word/document.xml')!.async('string'));
  it('ATP berisi kop, identitas, TP (teks di-escape), tanda tangan; XML valid', async () => {
    const x = await docXml(await atpDoc(bahan));
    expect(XMLValidator.validate(x)).toBe(true);
    for (const t of ['SMA UJI NUSANTARA', 'YAYASAN UJI', 'ALUR TUJUAN PEMBELAJARAN', 'X (X-1, X-2)', 'Murid mampu melakukan hal 10.2', 'Poster &lt;b&gt;&amp;&lt;/b&gt;', 'Kepala Uji', 'Bandung, 13 Juli 2026', 'semester 1 = 7 JP']) expect(x).toContain(t);
  });
  it('Promes: angka JP per minggu dan tanda minggu tidak efektif; tanpa kalender ada keterangan', async () => {
    const x = await docXml(await promesDoc(bahan, 1));
    expect(XMLValidator.validate(x)).toBe(true);
    expect(x).toContain('PROGRAM SEMESTER (PROMES) — SEMESTER 1');
    expect(x).toContain('Juli'); expect(x).toContain('Agustus');
    expect(x).toMatch(/Terpakai 7 JP; cadangan 3 JP/);
    expect(x).toContain('MPLS');
    expect(await docXml(await promesDoc({ ...bahan, kalender: null }, 1))).toContain('kalender akademik belum dikonfirmasi');
  });
  it('unduh semua: 7 dokumen, atau satu set per rombel', async () => {
    const one = await JSZip.loadAsync(await semuaZip(bahan, false));
    const files = Object.keys(one.files).filter((f) => !f.endsWith('/'));
    expect(files).toHaveLength(7);
    expect(files).toContain('Alur Tujuan Pembelajaran ATP Seni Rupa X 2026-2027.docx');
    const per = await JSZip.loadAsync(await semuaZip(bahan, true));
    const pf = Object.keys(per.files).filter((f) => !f.endsWith('/'));
    expect(pf).toHaveLength(14);
    expect(pf).toContain('X-2/Silabus Seni Rupa X-2 2026-2027.docx');
    expect(await (await JSZip.loadAsync(await per.file('X-2/Silabus Seni Rupa X-2 2026-2027.docx')!.async('uint8array'))).file('word/document.xml')!.async('string')).toContain('E / X-2');
  });
});

import { parseRombel } from '../../src/lib/administrasi/rombel';
describe('Rombel paralel', () => {
  it('memecah daftar dan pola cepat', () => {
    expect(parseRombel('X-1..4')).toEqual(['X-1', 'X-2', 'X-3', 'X-4']);
    expect(parseRombel('XI IPA 1-3, XI IPS 1')).toEqual(['XI IPA 1', 'XI IPA 2', 'XI IPA 3', 'XI IPS 1']);
    expect(parseRombel('X-1, X-2, X-1')).toEqual(['X-1', 'X-2']);
    expect(parseRombel('X-1 s/d 3')).toEqual(['X-1', 'X-2', 'X-3']);
    expect(parseRombel('X-1')).toEqual(['X-1']);
  });
});

import { imageSize } from '../../src/lib/administrasi/docx';
describe('Ukuran logo', () => {
  it('membaca ukuran PNG dan JPEG dari header', () => {
    const png = new Uint8Array(24); png.set([0x89, 0x50, 0x4e, 0x47], 0); png.set([0, 0, 2, 0x6d, 0, 0, 2, 0x34], 16);
    expect(imageSize(png)).toEqual({ w: 621, h: 564 });
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0, 100, 0, 200, 3, 0, 0, 0]);
    expect(imageSize(jpg)).toEqual({ w: 200, h: 100 });
    expect(imageSize(new Uint8Array([1, 2, 3]))).toBeNull();
  });
});
