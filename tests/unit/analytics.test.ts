import { describe, expect, it } from 'vitest';
import { attendanceMonthly, describeScores, itemAnalysis, rubricAverages } from '../../src/lib/lms/analytics';

describe('analitik kelas', () => {
  it('ringkasan nilai: rata-rata, median, sebaran, di bawah KKTP', () => {
    const d = describeScores([50, 70, 80, 90, 100], 100);
    expect(d).toMatchObject({ n: 5, mean: 78, median: 80, min: 50, max: 100, below: 2, buckets: [1, 0, 1, 1, 2] });
    expect(describeScores([], 100)).toMatchObject({ n: 0, mean: null, median: null });
    expect(describeScores([20, 30], 40).median).toBe(62.5);
  });
  it('kriteria rubrik terlemah tampil pertama', () => {
    const r = rubricAverages([{ kriteria: 'Teknik', skor_maks: 40 }, { kriteria: 'Gagasan', skor_maks: 60 }], [[{ kriteria: 'Teknik', skor: 20 }, { kriteria: 'Gagasan', skor: 54 }], [{ kriteria: 'Teknik', skor: 30 }, { kriteria: 'Gagasan', skor: 48 }]]);
    expect(r).toEqual([{ kriteria: 'Teknik', n: 2, pct: 63 }, { kriteria: 'Gagasan', n: 2, pct: 85 }]);
  });
  it('analisis butir memakai percobaan pertama dan menunjukkan jawaban salah tersering', () => {
    const q = [{ id: 'q1', prompt: 'Warna primer?', kind: 'pilihan_ganda', options: ['Hijau', 'Merah', 'Ungu'] }];
    const a = [
      { student_id: 's1', submitted_at: '2026-12-01T01:00:00Z', answers: { q1: 0 }, results: { q1: false } },
      { student_id: 's1', submitted_at: '2026-12-01T02:00:00Z', answers: { q1: 1 }, results: { q1: true } },
      { student_id: 's2', submitted_at: '2026-12-01T01:00:00Z', answers: { q1: 0 }, results: { q1: false } },
      { student_id: 's3', submitted_at: '2026-12-01T01:00:00Z', answers: { q1: 1 }, results: { q1: true } },
    ];
    expect(itemAnalysis(q, a)[0]).toMatchObject({ n: 3, pct: 33, level: 'sulit', wrong: [{ answer: 'Hijau', count: 2 }] });
  });
  it('kehadiran per bulan (WIB)', () => {
    const s = [{ id: 'a', class_id: 'k', title: 'x', starts_at: '2026-11-30T18:00:00Z', late_after: 15, open: false }, { id: 'b', class_id: 'k', title: 'y', starts_at: '2026-11-15T01:00:00Z', late_after: 15, open: false }];
    const r = [{ session_id: 'a', student_id: 's', status: 'hadir' as const, method: 'kode' as const, note: null, recorded_at: '' }, { session_id: 'b', student_id: 's', status: 'alpa' as const, method: 'guru' as const, note: null, recorded_at: '' }];
    expect(attendanceMonthly(s, r)).toEqual([{ month: '2026-11', present: 0, recorded: 1, sessions: 1, pct: 0 }, { month: '2026-12', present: 1, recorded: 1, sessions: 1, pct: 100 }]);
  });
});
