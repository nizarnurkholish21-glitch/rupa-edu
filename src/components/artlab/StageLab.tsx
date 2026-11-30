'use client';
import { useEffect, useMemo, useState } from 'react';
import { ROUNDS, rng } from '@/lib/artlab/common';
import { rgb, type RGB } from '@/lib/artlab/paint';
import { AREAS, MOODS, addLights, areaAt, moodOf, type MoodId } from '@/lib/artlab/stage';
import { Feedback, LabFrame, Progress, RoundEnd } from './LabFrame';

const LAMPS: { name: string; c: RGB }[] = [{ name: 'Merah', c: [255, 40, 30] }, { name: 'Hijau', c: [40, 220, 60] }, { name: 'Biru', c: [40, 70, 255] }, { name: 'Kuning hangat', c: [255, 190, 90] }];

function Lighting() {
  const [on, setOn] = useState([0, 0, 0, 0.8]);
  const [side, setSide] = useState(false);
  const [goal, setGoal] = useState<MoodId>('gembira');
  const c = addLights(LAMPS.map((l, k) => ({ c: l.c, on: on[k]! })));
  const mood = moodOf(c, side);
  const g = MOODS.find((m) => m.id === goal)!;
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
      <svg viewBox="0 0 400 260" className="lab-canvas" style={{ maxWidth: 480, background: 'rgb(12 12 16)' }} role="img" aria-label="Panggung dengan tata cahaya">
        <defs><radialGradient id="spot" cx={side ? '15%' : '50%'} cy="40%" r="70%"><stop offset="0" stopColor={rgb(c)} stopOpacity={0.95} /><stop offset="1" stopColor={rgb(c)} stopOpacity={0.05} /></radialGradient></defs>
        <rect x={0} y={0} width={400} height={260} fill="url(#spot)" />
        <rect x={0} y={210} width={400} height={50} fill="rgb(40 30 25)" />
        <g fill="rgb(15 15 18)"><circle cx={200} cy={95} r={18} /><path d="M178 115 h44 l10 60 h-64 z" /><rect x={184} y={175} width={12} height={38} /><rect x={204} y={175} width={12} height={38} /></g>
        <ellipse cx={side ? 245 : 200} cy={214} rx={side ? 70 : 40} ry={6} fill="rgb(0 0 0 / 0.6)" />
      </svg>
      <div className="stack" style={{ gap: 10, flex: '1 1 260px' }}>
        <div className="field"><label htmlFor="goal">Suasana yang ingin dicapai</label><select id="goal" value={goal} onChange={(e) => setGoal(e.target.value as MoodId)}>{MOODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></div>
        {LAMPS.map((l, k) => <div key={l.name} className="field"><label htmlFor={`l${k}`}>Lampu {l.name}: {Math.round(on[k]! * 100)}%</label><input id={`l${k}`} type="range" min={0} max={1} step={0.05} value={on[k]} onChange={(e) => setOn(on.map((v, j) => (j === k ? Number(e.target.value) : v)))} /></div>)}
        <label><input type="checkbox" checked={side} onChange={(e) => setSide(e.target.checked)} /> Cahaya dari samping</label>
        <Feedback ok={mood === goal}>{mood === goal ? `Suasana "${g.label}" tercapai.` : `Petunjuk: ${g.hint}`}</Feedback>
        <p className="t-body-sm muted">Cahaya lampu bercampur secara aditif: merah + hijau = kuning, ketiganya = putih. Berbeda dengan cat yang makin gelap bila dicampur.</p>
      </div>
    </div>
  );
}

function Blocking({ record }: { record: (s: number) => void }) {
  const [seed, setSeed] = useState(1);
  useEffect(() => { setSeed(Math.floor(Math.random() * 1e9)); }, []);
  const qs = useMemo(() => { const r = rng(seed); return Array.from({ length: ROUNDS }, () => ({ col: Math.floor(r() * 3), row: Math.floor(r() * 3) })); }, [seed]);
  const [i, setI] = useState(0), [score, setScore] = useState(0), [pick, setPick] = useState<[number, number] | null>(null);
  if (i >= ROUNDS) return <RoundEnd score={score} total={ROUNDS} onAgain={() => { setSeed(seed + 1); setI(0); setScore(0); setPick(null); }} />;
  const q = qs[i]!, name = areaAt(q.col, q.row);
  return (
    <div className="stack" style={{ gap: 12 }}>
      <Progress round={i} score={score} />
      <p className="t-title">Sutradara berkata: &ldquo;Aktor berdiri di <strong>{name.toLowerCase()}</strong> panggung.&rdquo; Klik areanya.</p>
      <p className="t-body-sm muted">Arah panggung dilihat dari aktor yang menghadap penonton: kanan panggung = kiri penonton. Belakang = jauh dari penonton.</p>
      <div style={{ maxWidth: 420 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
          {AREAS.map((row, ry) => row.map((a, cx) => { const isPick = pick?.[0] === cx && pick?.[1] === ry, isAns = pick && cx === q.col && ry === q.row;
            return <button key={a} type="button" disabled={!!pick} onClick={() => { setPick([cx, ry]); const ok = cx === q.col && ry === q.row; if (ok) setScore(score + 1); if (i === ROUNDS - 1) record(score + (ok ? 1 : 0)); }}
              style={{ height: 64, borderRadius: 4, border: isAns ? '3px solid var(--daun)' : isPick ? '3px solid var(--terakota)' : '1px solid var(--line-strong)', background: 'var(--surface-raised)', cursor: 'pointer' }} aria-label={`Area baris ${ry + 1} kolom ${cx + 1}`}>{pick ? <span className="t-body-sm">{a}</span> : null}</button>; }))}
        </div>
        <p className="t-body-sm" style={{ textAlign: 'center', marginTop: 8 }}>▼ Penonton ▼</p>
      </div>
      {pick ? <><Feedback ok={pick[0] === q.col && pick[1] === q.row}>{name} ada di kotak bergaris hijau.</Feedback>
        <div><button type="button" className="btn btn-primary" autoFocus onClick={() => { setI(i + 1); setPick(null); }}>{i === ROUNDS - 1 ? 'Lihat skor' : 'Soal berikutnya'}</button></div></> : null}
    </div>
  );
}

export function StageLab() {
  const [tab, setTab] = useState<'cahaya' | 'blocking'>('cahaya');
  return (
    <LabFrame lab="panggung" goal="Mengenal unsur rupa dalam seni pertunjukan: tata cahaya untuk membangun suasana dan pembagian area panggung untuk blocking aktor."
      steps={['Tata cahaya: pilih suasana, lalu atur lampu warna dan arah cahaya sampai tercapai.', 'Blocking: letakkan aktor di area panggung sesuai arahan sutradara.']}
      reflection={['Bagaimana warna dan arah cahaya mengubah perasaan penonton?', 'Rancang tata cahaya untuk satu adegan dari cerita rakyat daerahmu.']}>
      {({ record }) => (
        <div className="stack" style={{ gap: 16 }}>
          <div className="tabs" role="tablist">{(['cahaya', 'blocking'] as const).map((t) => <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)}>{t === 'cahaya' ? 'Tata cahaya' : 'Area panggung (blocking)'}</button>)}</div>
          {tab === 'cahaya' ? <Lighting /> : <Blocking record={record} />}
        </div>
      )}
    </LabFrame>
  );
}
