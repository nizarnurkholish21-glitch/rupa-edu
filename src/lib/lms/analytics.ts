import type { AttRecord, AttSession } from './attendance';
import { dayKey } from './format';

export const BUCKETS = ['< 60', '60–69', '70–79', '80–89', '≥ 90'] as const;
/** Ringkasan nilai (dalam persen dari skor maks). */
export function describeScores(scores: number[], max: number, kktp = 75) {
  const pct = scores.map((s) => (max > 0 ? (s / max) * 100 : 0)).sort((a, b) => a - b);
  const n = pct.length;
  const buckets = BUCKETS.map(() => 0);
  for (const p of pct) buckets[p < 60 ? 0 : p < 70 ? 1 : p < 80 ? 2 : p < 90 ? 3 : 4]!++;
  const median = n ? (n % 2 ? pct[(n - 1) / 2]! : (pct[n / 2 - 1]! + pct[n / 2]!) / 2) : null;
  return { n, mean: n ? Math.round((pct.reduce((a, b) => a + b, 0) / n) * 10) / 10 : null, median: median === null ? null : Math.round(median * 10) / 10,
    min: n ? Math.round(pct[0]!) : null, max: n ? Math.round(pct[n - 1]!) : null, below: pct.filter((p) => p < kktp).length, buckets };
}

/** Rata-rata tiap kriteria rubrik (persen dari skor maks kriteria), terendah lebih dulu = kompetensi yang perlu penguatan. */
export function rubricAverages(items: { kriteria: string; skor_maks: number }[], graded: { kriteria: string; skor: number }[][]) {
  return items.map((it) => {
    const xs = graded.map((g) => g.find((x) => x.kriteria === it.kriteria)?.skor).filter((v): v is number => typeof v === 'number');
    return { kriteria: it.kriteria, n: xs.length, pct: xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length / it.skor_maks) * 100) : null };
  }).sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101));
}

export interface QQ { id: string; prompt: string; kind: string; options: string[] }
export interface QA { student_id: string; submitted_at: string; answers: Record<string, unknown>; results: Record<string, boolean> }
/** Analisis butir dari percobaan PERTAMA tiap siswa: persentase benar dan jawaban salah yang paling sering (petunjuk miskonsepsi). */
export function itemAnalysis(questions: QQ[], attempts: QA[]) {
  const first = new Map<string, QA>();
  for (const a of [...attempts].sort((x, y) => x.submitted_at.localeCompare(y.submitted_at))) if (!first.has(a.student_id)) first.set(a.student_id, a);
  const list = [...first.values()];
  return questions.map((q) => {
    const answered = list.filter((a) => q.id in a.results);
    const right = answered.filter((a) => a.results[q.id]).length;
    const wrong = new Map<string, number>();
    for (const a of answered) if (!a.results[q.id]) {
      const raw = a.answers[q.id];
      const label = q.kind === 'pilihan_ganda' ? (q.options[Number(raw)] ?? 'tidak dijawab') : String(raw ?? '').trim().toLowerCase() || 'tidak dijawab';
      wrong.set(label, (wrong.get(label) ?? 0) + 1);
    }
    const top = [...wrong.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([answer, count]) => ({ answer, count }));
    const pct = answered.length ? Math.round((right / answered.length) * 100) : null;
    return { id: q.id, prompt: q.prompt, n: answered.length, pct, level: pct === null ? '—' : pct < 40 ? 'sulit' : pct < 75 ? 'sedang' : 'mudah', wrong: top };
  });
}

/** Persentase kehadiran (hadir + terlambat) per bulan WIB dari sesi yang tercatat. */
export function attendanceMonthly(sessions: AttSession[], records: AttRecord[]) {
  const months = new Map<string, { present: number; recorded: number; sessions: number }>();
  for (const s of sessions) {
    const m = dayKey(s.starts_at).slice(0, 7);
    const cur = months.get(m) ?? { present: 0, recorded: 0, sessions: 0 };
    cur.sessions++;
    for (const r of records) if (r.session_id === s.id) { cur.recorded++; if (r.status === 'hadir' || r.status === 'terlambat') cur.present++; }
    months.set(m, cur);
  }
  return [...months.entries()].sort().map(([month, v]) => ({ month, ...v, pct: v.recorded ? Math.round((v.present / v.recorded) * 100) : null }));
}
