import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { XMLValidator } from 'fast-xml-parser';
import { daftarHadirDoc, daftarNilaiDoc, gabung, kunciNama, parseCanvasCsv, rataPersen, splitCsv } from '../../src/lib/administrasi/nilai';
import type { Bahan } from '../../src/lib/administrasi/docx';

const CSV = [
  'Student,ID,SIS User ID,SIS Login ID,Section,Tugas Poster (101),"Kuis, Warna (102)",Current Score,Unposted Current Score,Final Score',
  '    Points Possible,,,,,20,10,(read only),(read only),(read only)',
  '"Pratama, Andi",11,2201,andi@sekolah.sch.id,X-1,18,8,86,86,86.5',
  '"Lestari, Bunga",12,2202,bunga@sekolah.sch.id,X-1,,EX,0,0,0',
  '"Student, Test",99,,,X-1,0,0,0,0,0',
].join('\n');
const bahan: Bahan = { kop: { nama: 'SMA Uji', logo: null }, kelas: { tahun_ajaran: '2026/2027', fase: 'E', tingkat: 'X', rombel: ['X-1'], jp_per_minggu: 2, menit_per_jp: 45, guru_nama: 'Guru Uji', guru_nip: null }, cp: null, rencana: null, kalender: null, tanggal: '2026-12-03' };
const xml = async (u8: Uint8Array) => (await JSZip.loadAsync(u8)).file('word/document.xml')!.async('string');

describe('Nilai & presensi', () => {
  it('CSV: koma/titik koma, kutip, BOM', () => {
    expect(splitCsv('﻿a;b\n"x;y";2\n')).toEqual([['a', 'b'], ['x;y', '2']]);
    expect(splitCsv('a,"b ""c"""\r\n1,2')).toEqual([['a', 'b "c"'], ['1', '2']]);
  });
  it('gradebook Canvas: kolom tugas + nilai akhir, poin maksimal, buang siswa uji dan data pribadi', () => {
    const r = parseCanvasCsv(CSV, 'X-1', 'nilai.csv');
    if ('error' in r) throw new Error(r.error);
    expect(r.ok.kolom).toEqual([{ judul: 'Tugas Poster', maks: 20 }, { judul: 'Kuis, Warna', maks: 10 }, { judul: 'Nilai akhir Canvas (%)', maks: 100 }]);
    expect(r.ok.siswa).toEqual([{ nama: 'Pratama, Andi', nilai: [18, 8, 86.5] }, { nama: 'Lestari, Bunga', nilai: [null, null, 0] }]);
    expect(JSON.stringify(r.ok)).not.toMatch(/sekolah\.sch\.id|2201/);
    expect(parseCanvasCsv('Nama;Nilai\nA;1', 'X-1', 'x.csv')).toMatchObject({ error: expect.stringMatching(/Tidak ada kolom tugas/) });
  });
  it('nama Canvas "Belakang, Depan" cocok dengan nama RUPA; rata-rata persen', () => {
    expect(kunciNama('Pratama, Andi')).toBe(kunciNama('Andi Pratama'));
    const g = gabung({ kolom: [{ judul: 'Tugas RUPA', maks: 100 }], siswa: [{ nama: 'Andi Pratama', nilai: [90] }, { nama: 'Citra', nilai: [70] }] },
      { kolom: [{ judul: 'Poster', maks: 20 }], siswa: [{ nama: 'Pratama, Andi', nilai: [18] }] });
    expect(g.siswa.find((s) => s.nama === 'Andi Pratama')!.nilai).toEqual([90, 18]);
    expect(g.hanyaSebagian).toEqual(['Citra']);
    expect(rataPersen(g.kolom, [90, 18])).toBe(90);
    expect(rataPersen(g.kolom, [null, null])).toBeNull();
  });
  it('Word: daftar nilai dan daftar hadir valid, berisi nama dan rekap', async () => {
    const n = await xml(await daftarNilaiDoc(bahan, 'X-1', gabung({ kolom: [{ judul: 'Tugas <1>', maks: 10 }], siswa: [{ nama: 'Andi', nilai: [7.5] }] }), ['uji']));
    expect(XMLValidator.validate(n)).toBe(true);
    for (const t of ['DAFTAR NILAI', 'Tugas &lt;1&gt; (10)', 'Andi', '7,5', '75']) expect(n).toContain(t);
    const h = await xml(await daftarHadirDoc(bahan, 'X-1', [{ id: 's1', class_id: 'c', title: 'P1', starts_at: '2026-07-14T01:00:00Z', late_after: 15, open: false }],
      [{ session_id: 's1', student_id: 'a', status: 'sakit', method: 'guru', note: null, recorded_at: '2026-07-14T01:00:00Z' }], [{ student_id: 'a', display_name: 'Andi' }]));
    expect(XMLValidator.validate(h)).toBe(true);
    for (const t of ['DAFTAR HADIR PESERTA DIDIK', '14 Juli', 'Andi', '>S<']) expect(h).toContain(t);
    expect(await xml(await daftarNilaiDoc(bahan, 'X-1', gabung(), []))).toContain('belum ada nilai');
  });
});
