import { describe, expect, it } from 'vitest';
import { normalizeCode, prettyCode, wibInputToIso, isoToWibInput, dayKey, paragraphs } from '../../src/lib/lms/format';
import { parseRubric, rubricFromForm, rubricTotal, scoreRubric, validateRubric } from '../../src/lib/lms/rubric';

const fd = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

describe('kode bergabung', () => {
  it('menerima tulisan longgar, menolak yang bukan 8 karakter', () => {
    expect(normalizeCode(' abcd-2345 ')).toBe('ABCD2345');
    expect(normalizeCode('ABC')).toBeNull();
    expect(prettyCode('ABCD2345')).toBe('ABCD-2345');
  });
});

describe('tanggal WIB', () => {
  it('input datetime-local dianggap WIB dan bolak-balik konsisten', () => {
    expect(wibInputToIso('2026-12-05T10:00')).toBe('2026-12-05T03:00:00.000Z');
    expect(isoToWibInput('2026-12-05T03:00:00.000Z')).toBe('2026-12-05T10:00');
    expect(wibInputToIso('')).toBeNull();
    expect(() => wibInputToIso('besok')).toThrow();
  });
  it('pengelompokan hari memakai WIB (23.30 UTC sudah hari berikutnya di WIB)', () => {
    expect(dayKey('2026-12-05T23:30:00Z')).toBe('2026-12-06');
    expect(dayKey('2026-12-05')).toBe('2026-12-05');
  });
  it('teks dipecah menjadi paragraf tanpa ditafsirkan sebagai HTML', () => {
    expect(paragraphs('Satu\n\n<b>Dua</b>\n\n\n')).toEqual(['Satu', '<b>Dua</b>']);
  });
});

describe('rubrik', () => {
  const form = fd({ kriteria_0: 'Teknik', skor_0: '60', kriteria_1: 'Komposisi', skor_1: '40', kriteria_2: '', skor_2: '10' });
  it('membaca baris rubrik dan mengabaikan baris kosong', () => {
    const r = rubricFromForm(form);
    expect(r.map((x) => [x.kriteria, x.skor_maks])).toEqual([['Teknik', 60], ['Komposisi', 40]]);
    expect(rubricTotal(r)).toBe(100);
  });
  it('jumlah skor kriteria harus sama dengan skor maksimal tugas', () => {
    const r = rubricFromForm(form);
    expect(validateRubric(r, 100)).toBeNull();
    expect(validateRubric(r, 80)).toMatch(/harus sama/);
    expect(validateRubric([], 100)).toBeNull();
    expect(validateRubric([{ kriteria: 'X', skor_maks: 0, deskripsi: '' }], 0)).toMatch(/lebih dari 0/);
  });
  it('penilaian per kriteria: total dihitung, skor di luar batas ditolak', () => {
    const r = rubricFromForm(form);
    expect(scoreRubric(r, ['55', '35,5'])).toEqual({ total: 90.5, scores: [{ kriteria: 'Teknik', skor: 55 }, { kriteria: 'Komposisi', skor: 35.5 }] });
    expect(scoreRubric(r, ['70', '30'])).toEqual({ error: expect.stringMatching(/antara 0 dan 60/) });
    expect(scoreRubric(r, ['50', ''])).toEqual({ error: expect.stringMatching(/Isi skor/) });
  });
  it('rubrik tersimpan yang rusak dibaca dengan aman', () => {
    expect(parseRubric([{ kriteria: 'A', skor_maks: '10' }, { foo: 1 }, null])).toEqual([{ kriteria: 'A', skor_maks: 10, deskripsi: '' }]);
    expect(parseRubric('bukan array')).toEqual([]);
  });
});

import { publishStatus } from '../../src/lib/jejak/types';
describe('status tayang karya', () => {
  const base = { visibility: 'publik' as const, curation: 'menunggu' as const, guardian_ok_at: null, published_at: null, curation_note: null };
  it('menunjukkan langkah yang masih kurang', () => {
    const s = publishStatus(base);
    expect(s.label).toBe('Menunggu persetujuan');
    expect(s.steps.map((x) => x.done)).toEqual([true, false, false]);
  });
  it('tayang bila published_at ada; ditolak diberi label perbaikan; non-siswa tanpa langkah wali', () => {
    expect(publishStatus({ ...base, curation: 'disetujui', guardian_ok_at: 'x', published_at: 'y' }).label).toBe('Tayang di Galeri');
    expect(publishStatus({ ...base, curation: 'ditolak' }).label).toBe('Perlu diperbaiki');
    expect(publishStatus(base, false).steps).toHaveLength(2);
    expect(publishStatus({ ...base, visibility: 'pribadi' }).steps).toHaveLength(0);
  });
});

import { attendanceCsv, recap, type AttRecord, type AttSession } from '../../src/lib/lms/attendance';
describe('rekap absensi', () => {
  const ss: AttSession[] = [1, 2, 3].map((i) => ({ id: `s${i}`, class_id: 'k', title: `Pekan ${i}`, starts_at: `2026-12-0${i}T01:00:00Z`, late_after: 15, open: false }));
  const rec: AttRecord[] = [
    { session_id: 's1', student_id: 'a', status: 'hadir', method: 'kode', note: null, recorded_at: '' },
    { session_id: 's2', student_id: 'a', status: 'terlambat', method: 'kode', note: null, recorded_at: '' },
    { session_id: 's3', student_id: 'a', status: 'sakit', method: 'guru', note: null, recorded_at: '' },
  ];
  it('persentase dihitung dari sesi yang tercatat; hadir + terlambat = hadir', () => {
    expect(recap(ss, rec, 'a')).toMatchObject({ recorded: 3, percent: 67 });
    expect(recap(ss, rec, 'b')).toMatchObject({ recorded: 0, percent: null });
  });
  it('CSV aman untuk nama berkoma dan terbaca Excel', () => {
    const csv = attendanceCsv(ss, rec, [{ student_id: 'a', display_name: 'Budi, S.' }], (x) => x.slice(0, 10));
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toContain('"Budi, S.";Hadir;Terlambat;Sakit;1;1;0;1;0;67');
  });
});
