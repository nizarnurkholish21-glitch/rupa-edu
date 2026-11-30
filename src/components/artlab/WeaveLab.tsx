'use client';
import { useEffect, useMemo, useState } from 'react';
import { ROUNDS, rng, type Level } from '@/lib/artlab/common';
import { WEAVE, holdsTogether, longestFloat, weave, weaveQuestion, type Weave, type WeaveKind } from '@/lib/artlab/weave';
import { Feedback, LabFrame, Progress, RoundEnd } from './LabFrame';

// Warna bahan (tampilan bahan anyaman, bukan nilai desain).
const STRAND = [
  { name: 'Bambu', c: 'rgb(214 184 120)' }, { name: 'Pandan', c: 'rgb(150 160 90)' }, { name: 'Rotan tua', c: 'rgb(140 95 55)' },
  { name: 'Merah', c: 'rgb(180 60 50)' }, { name: 'Hitam', c: 'rgb(45 40 38)' }, { name: 'Putih', c: 'rgb(240 235 220)' },
];
const S = 22;

export function WeaveView({ w, warp, weft, onToggle, size = S }: { w: Weave; warp: string; weft: string; onToggle?: (x: number, y: number) => void; size?: number }) {
  const rows = w.length, cols = w[0]?.length ?? 0, g = 2;
  return (
    <svg viewBox={`0 0 ${cols * size} ${rows * size}`} className="lab-canvas" style={{ maxWidth: cols * size + 40 }} role="img" aria-label="Pratinjau anyaman">
      {w.map((row, y) => row.map((up, x) => (
        <g key={`${x}-${y}`} onClick={onToggle ? () => onToggle(x, y) : undefined} style={{ cursor: onToggle ? 'pointer' : 'default' }}>
          {up ? <rect x={x * size + g} y={y * size} width={size - 2 * g} height={size} fill={warp} stroke="var(--ink)" strokeOpacity={0.35} />
            : <rect x={x * size} y={y * size + g} width={size} height={size - 2 * g} fill={weft} stroke="var(--ink)" strokeOpacity={0.35} />}
        </g>
      )))}
    </svg>
  );
}

function Explore({ level }: { level: Level }) {
  const kinds: WeaveKind[] = level === 'sd' ? ['tunggal', 'kepang2'] : ['tunggal', 'kepang2', 'kepang3', 'silang'];
  const [kind, setKind] = useState<WeaveKind>('tunggal');
  const [custom, setCustom] = useState<Weave | null>(null);
  const [warp, setWarp] = useState(STRAND[0]!.c), [weft, setWeft] = useState(STRAND[2]!.c);
  const w = custom ?? weave(kind);
  const lf = longestFloat(w), ok = holdsTogether(w);
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
      <WeaveView w={w} warp={warp} weft={weft} onToggle={(x, y) => setCustom(w.map((r, yy) => r.map((v, xx) => (xx === x && yy === y ? !v : v))))} />
      <div className="stack" style={{ gap: 12, flex: '1 1 260px' }}>
        <div className="row" style={{ gap: 8 }} role="group" aria-label="Pola anyaman">{kinds.map((k) => <button key={k} type="button" className={`btn ${!custom && k === kind ? 'btn-primary' : 'btn-secondary'}`} onClick={() => { setKind(k); setCustom(null); }}>{WEAVE[k].label}</button>)}</div>
        <p>{custom ? 'Pola rancanganmu sendiri. Klik kotak untuk menukar benang mana yang di atas.' : WEAVE[kind].info}</p>
        <div className="row" style={{ gap: 12 }}>
          {[['Lungsin (tegak)', warp, setWarp], ['Pakan (mendatar)', weft, setWeft]].map(([l, v, set]) => (
            <label key={l as string} className="field" style={{ flex: '0 0 160px' }}><span>{l as string}</span>
              <select value={v as string} onChange={(e) => (set as (s: string) => void)(e.target.value)}>{STRAND.map((s) => <option key={s.name} value={s.c}>{s.name}</option>)}</select></label>
          ))}
        </div>
        <ul className="list-plain t-body-sm">
          <li>Benang lepas terpanjang: <strong>{lf}</strong> {lf > 4 ? '(terlalu panjang: anyaman longgar dan mudah tersangkut)' : '(baik)'}</li>
          <li>{ok ? 'Setiap benang terkunci oleh silangan.' : 'Ada benang yang tidak terkunci sama sekali: anyaman akan lepas.'}</li>
        </ul>
        <p className="t-body-sm muted">Praktik: potong kertas warna menjadi pita 1 cm, susun sebagai lungsin, lalu masukkan pakan mengikuti pola di layar.</p>
        {custom ? <button type="button" className="btn btn-secondary" onClick={() => setCustom(null)}>Kembali ke pola siap</button> : <button type="button" className="btn btn-secondary" onClick={() => setCustom(weave(kind))}>Rancang sendiri dari pola ini</button>}
      </div>
    </div>
  );
}

function Challenge({ level, record }: { level: Level; record: (s: number) => void }) {
  const [seed, setSeed] = useState(1);
  useEffect(() => { setSeed(Math.floor(Math.random() * 1e9)); }, []);
  const qs = useMemo(() => { const r = rng(seed); return Array.from({ length: ROUNDS }, () => weaveQuestion(r, level)); }, [seed, level]);
  const [i, setI] = useState(0), [score, setScore] = useState(0), [picked, setPicked] = useState<WeaveKind | null>(null);
  if (i >= ROUNDS) return <RoundEnd score={score} total={ROUNDS} onAgain={() => { setSeed(seed + 1); setI(0); setScore(0); setPicked(null); }} />;
  const q = qs[i]!;
  return (
    <div className="stack" style={{ gap: 12 }}>
      <Progress round={i} score={score} />
      <p className="t-title">Anyaman apakah ini?</p>
      <WeaveView w={weave(q.answer, 12, 12)} warp={STRAND[(i * 2) % STRAND.length]!.c} weft={STRAND[(i * 2 + 2) % STRAND.length]!.c} />
      <div className="row" style={{ gap: 8 }}>{q.options.map((o) => <button key={o} type="button" className={`btn ${picked === o ? 'btn-primary' : 'btn-secondary'}`} disabled={picked !== null}
        onClick={() => { setPicked(o); const ok = o === q.answer; if (ok) setScore(score + 1); if (i === ROUNDS - 1) record(score + (ok ? 1 : 0)); }}>{WEAVE[o].label}</button>)}</div>
      {picked ? <><Feedback ok={picked === q.answer}>{WEAVE[q.answer].label}: {WEAVE[q.answer].info}</Feedback>
        <div><button type="button" className="btn btn-primary" autoFocus onClick={() => { setI(i + 1); setPicked(null); }}>{i === ROUNDS - 1 ? 'Lihat skor' : 'Soal berikutnya'}</button></div></> : null}
    </div>
  );
}

export function WeaveLab() {
  const [tab, setTab] = useState<'jelajah' | 'tantangan'>('jelajah');
  return (
    <LabFrame lab="anyaman" goal="Memahami teknik anyaman: lungsin dan pakan, anyaman tunggal, kepang, dan silang, serta kekuatan anyaman."
      steps={['Pilih pola anyaman dan bahan untuk lungsin dan pakan.', 'Rancang pola sendiri dengan mengeklik kotak. Perhatikan peringatan benang lepas.', 'Tantangan: kenali jenis anyaman.']}
      reflection={['Mengapa anyaman tunggal paling kuat?', 'Benda anyaman apa yang ada di rumah atau daerahmu? Bahan dan polanya apa?']}>
      {({ level, record }) => (
        <div className="stack" style={{ gap: 16 }}>
          <div className="tabs" role="tablist">{(['jelajah', 'tantangan'] as const).map((t) => <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)}>{t === 'jelajah' ? 'Jelajah & rancang' : 'Tantangan'}</button>)}</div>
          {tab === 'jelajah' ? <Explore level={level} /> : <Challenge level={level} record={record} />}
        </div>
      )}
    </LabFrame>
  );
}
