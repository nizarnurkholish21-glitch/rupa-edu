'use client';
import { useMemo, useState } from 'react';
import { ROUNDS, rng, type Level } from '@/lib/artlab/common';
import { ARRANGEMENT, ARR_FOR, G, patternQuestion, randomMotif, tiles, type Arrangement, type Motif } from '@/lib/artlab/pattern';
import { Feedback, LabFrame, Progress, RoundEnd } from './LabFrame';

const CELL = 10, T = G * CELL; // ukuran satu motif di pratinjau

function MotifG({ m, x, y, rot = 0 }: { m: Motif; x: number; y: number; rot?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot} ${T / 2} ${T / 2})`}>
      {m.map((v, i) => (v ? <rect key={i} x={(i % G) * CELL} y={Math.floor(i / G) * CELL} width={CELL + 0.4} height={CELL + 0.4} fill="var(--indigo)" /> : null))}
    </g>
  );
}

export function PatternPreview({ m, arr, label }: { m: Motif; arr: Arrangement; label: string }) {
  if (arr === 'memancar') {
    const S = 240, cx = S / 2;
    return (
      <svg viewBox={`0 0 ${S} ${S}`} className="lab-canvas" style={{ maxWidth: 360 }} role="img" aria-label={label}>
        {Array.from({ length: 8 }, (_, k) => <g key={k} transform={`rotate(${k * 45} ${cx} ${cx})`}><MotifG m={m} x={cx - T / 2} y={cx - T - 46} /></g>)}
        <circle cx={cx} cy={cx} r={6} fill="var(--terakota)" />
      </svg>
    );
  }
  const cols = 6, rows = 4;
  return (
    <svg viewBox={`0 ${-T / 2} ${cols * T} ${rows * T}`} className="lab-canvas" style={{ maxWidth: 480 }} role="img" aria-label={label}>
      {tiles(m, arr, cols, rows + 1).map((t) => <MotifG key={`${t.col}-${t.row}`} m={t.motif} x={t.col * T} y={(t.row + t.dy - 0.5) * T} />)}
      {Array.from({ length: cols - 1 }, (_, k) => <line key={k} x1={(k + 1) * T} x2={(k + 1) * T} y1={-T / 2} y2={rows * T} stroke="var(--line)" strokeWidth={0.5} />)}
    </svg>
  );
}

function Create({ level }: { level: Level }) {
  const [m, setM] = useState<Motif>(() => randomMotif(rng(42)));
  const [arr, setArr] = useState<Arrangement>('berulang');
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
      <div className="stack" style={{ gap: 8 }}>
        <p className="t-title">1. Buat motif</p>
        <div role="group" aria-label="Kotak motif 5 kali 5" style={{ display: 'grid', gridTemplateColumns: `repeat(${G}, 36px)`, gap: 2 }}>
          {m.map((v, i) => (
            <button key={i} type="button" aria-pressed={v} aria-label={`Baris ${Math.floor(i / G) + 1} kolom ${(i % G) + 1}`}
              onClick={() => setM(m.map((x, j) => (j === i ? !x : x)))}
              style={{ width: 36, height: 36, border: '1px solid var(--line-strong)', borderRadius: 4, background: v ? 'var(--indigo)' : 'var(--surface)', cursor: 'pointer' }} />
          ))}
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn btn-secondary" onClick={() => setM(randomMotif(rng(Math.floor(Math.random() * 1e9))))}>Motif acak</button>
          <button type="button" className="btn btn-secondary" onClick={() => setM(m.map(() => false))}>Kosongkan</button>
        </div>
      </div>
      <div className="stack" style={{ gap: 8, flex: '1 1 320px' }}>
        <p className="t-title">2. Pilih cara menyusun</p>
        <div className="row" style={{ gap: 8 }} role="group" aria-label="Susunan pola">
          {ARR_FOR[level].map((a) => <button key={a} type="button" className={`btn ${a === arr ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={a === arr} onClick={() => setArr(a)}>{ARRANGEMENT[a].label}</button>)}
        </div>
        <p>{ARRANGEMENT[arr].info}</p>
        <PatternPreview m={m} arr={ARR_FOR[level].includes(arr) ? arr : 'berulang'} label={`Pratinjau pola ${ARRANGEMENT[arr].label}`} />
      </div>
    </div>
  );
}

function Challenge({ level, record }: { level: Level; record: (s: number) => void }) {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const qs = useMemo(() => { const r = rng(seed); return Array.from({ length: ROUNDS }, () => patternQuestion(r, level)); }, [seed, level]);
  const [i, setI] = useState(0), [score, setScore] = useState(0);
  const [res, setRes] = useState<{ ok: boolean; picked: Arrangement } | null>(null);
  if (i >= ROUNDS) return <RoundEnd score={score} total={ROUNDS} onAgain={() => { setSeed(seed + 1); setI(0); setScore(0); setRes(null); }} />;
  const q = qs[i]!;
  return (
    <div className="stack" style={{ gap: 12 }}>
      <Progress round={i} score={score} />
      <p className="t-title">Pola ini disusun dengan cara apa?</p>
      <PatternPreview m={q.motif} arr={q.answer} label="Pola soal" />
      <div className="row" style={{ gap: 8 }}>
        {q.options.map((o) => <button key={o} type="button" className={`btn ${res?.picked === o ? 'btn-primary' : 'btn-secondary'}`} disabled={!!res}
          onClick={() => { const ok = o === q.answer; setRes({ ok, picked: o }); if (ok) setScore(score + 1); if (i === ROUNDS - 1) record(score + (ok ? 1 : 0)); }}>{ARRANGEMENT[o].label}</button>)}
      </div>
      {res ? <>
        <Feedback ok={res.ok}>Jawabannya <strong>{ARRANGEMENT[q.answer].label}</strong>: {ARRANGEMENT[q.answer].info}</Feedback>
        <div><button type="button" className="btn btn-primary" autoFocus onClick={() => { setI(i + 1); setRes(null); }}>{i === ROUNDS - 1 ? 'Lihat skor' : 'Soal berikutnya'}</button></div>
      </> : null}
    </div>
  );
}

export function PatternLab() {
  const [tab, setTab] = useState<'buat' | 'tantangan'>('buat');
  return (
    <LabFrame lab="pola" goal="Membuat motif dan menyusunnya menjadi pola: berulang, berselang-seling, simetris, memancar, dan setengah turun."
      steps={['Di Buat pola, klik kotak-kotak untuk menggambar motif, lalu pilih cara menyusunnya.', 'Di Tantangan, kenali cara penyusunan dari pola yang ditampilkan.', 'Lanjutkan di kertas berpetak atau kain: pindahkan motifmu dan susun dengan salah satu cara.']}
      reflection={['Susunan mana yang paling cocok untuk hiasan pinggiran (bingkai), dan mana untuk bidang lingkaran seperti piring?', 'Perhatikan kain, ubin, atau anyaman di sekitarmu. Cara penyusunan apa yang dipakai?']}>
      {({ level, record }) => (
        <div className="stack" style={{ gap: 16 }}>
          <div className="tabs" role="tablist" aria-label="Bagian Lab Pola">
            {(['buat', 'tantangan'] as const).map((t) => <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)}>{t === 'buat' ? 'Buat pola' : 'Tantangan'}</button>)}
          </div>
          {tab === 'buat' ? <Create level={level} /> : <Challenge level={level} record={record} />}
        </div>
      )}
    </LabFrame>
  );
}
