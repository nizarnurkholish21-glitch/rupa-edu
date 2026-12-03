'use client';
import { useState, type ReactNode } from 'react';
import { LEVELS, LEVEL_LABEL, ROUNDS, type Level } from '@/lib/artlab/common';
import { useBest, useNote } from './progress';

export function LabFrame({ lab, goal, steps, reflection, total = ROUNDS, tanpaJenjang = false, children }: {
  lab: string; tanpaJenjang?: boolean; goal: string; steps: string[]; reflection: string[]; total?: number | Record<Level, number>;
  children: (p: { level: Level; record: (score: number) => void }) => ReactNode;
}) {
  const [level, setLevel] = useState<Level>('smp');
  const [mode, setMode] = useState(0); // kunci untuk mengulang dari awal
  const { best, record } = useBest(lab);
  const { note, save } = useNote(lab);
  const max = typeof total === 'number' ? total : total[level];
  return (
    <div className="stack" style={{ gap: 24 }}>
      <div className="card" style={{ display: 'grid', gap: 12 }}>
        <p><strong>Tujuan:</strong> {goal}</p>
        <details><summary>Cara bermain</summary><ol style={{ paddingLeft: 20, marginTop: 8 }}>{steps.map((s) => <li key={s}>{s}</li>)}</ol></details>
        <div className="row" style={{ alignItems: 'center', gap: 8 }} role="group" aria-label={tanpaJenjang ? "Kendali permainan" : "Jenjang"}>
          {tanpaJenjang ? null : <span className="t-body-sm muted">Jenjang:</span>}
          {(tanpaJenjang ? [] : LEVELS).map((l) => (
            <button key={l} type="button" className={`btn ${l === level ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={l === level}
              onClick={() => { setLevel(l); setMode((m) => m + 1); }}>{LEVEL_LABEL[l]}</button>
          ))}
          <button type="button" className="btn btn-secondary" onClick={() => setMode((m) => m + 1)}>Ulang dari awal</button>
          {max > 0 ? <span className="t-body-sm muted" aria-live="polite">Skor terbaikmu ({LEVEL_LABEL[level]}): {best[level] ?? '–'} / {max}</span> : null}
        </div>
      </div>
      <div key={`${level}-${mode}`}>{children({ level, record: (s) => record(level, s) })}</div>
      <section className="card" aria-labelledby={`refleksi-${lab}`}>
        <h2 id={`refleksi-${lab}`} className="t-title">Refleksi</h2>
        <ul style={{ paddingLeft: 20, marginTop: 8 }}>{reflection.map((r) => <li key={r}>{r}</li>)}</ul>
        <div className="field" style={{ marginTop: 12 }}>
          <label htmlFor={`catatan-${lab}`}>Catatanmu</label>
          <textarea id={`catatan-${lab}`} value={note} onChange={(e) => save(e.target.value)} maxLength={2000} />
          <span className="hint">Catatan dan skor hanya tersimpan di perangkat ini. Tidak ada papan peringkat.</span>
        </div>
      </section>
    </div>
  );
}

/** Ringkasan di akhir ronde. */
export function RoundEnd({ score, total, onAgain }: { score: number; total: number; onAgain: () => void }) {
  const msg = score === total ? 'Sempurna! Coba jenjang berikutnya.' : score >= total * 0.6 ? 'Bagus! Ulangi untuk mengasah ketelitian.' : 'Tidak apa-apa. Baca lagi penjelasannya, lalu coba lagi.';
  return (
    <div className="notice" role="status"><strong>Skor: {score} / {total}</strong>{msg}
      <div style={{ marginTop: 12 }}><button type="button" className="btn btn-primary" onClick={onAgain}>Main lagi</button></div></div>
  );
}

export function Feedback({ ok, children }: { ok: boolean; children: ReactNode }) {
  return <div className={`notice${ok ? '' : ' notice-danger'}`} role="status"><strong>{ok ? 'Benar!' : 'Belum tepat.'}</strong>{children}</div>;
}

export function Progress({ round, score, total = ROUNDS }: { round: number; score: number; total?: number }) {
  return <p className="t-body-sm muted">Soal {Math.min(round + 1, total)} dari {total} · skor {score}</p>;
}

export function svgPoint(svg: SVGSVGElement, clientX: number, clientY: number) {
  const m = svg.getScreenCTM();
  if (!m) return { x: 0, y: 0 };
  const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
  return { x: p.x, y: p.y };
}
