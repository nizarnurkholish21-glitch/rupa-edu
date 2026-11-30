'use client';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ROUNDS, rng, shuffle, type Level, type Rand } from '@/lib/artlab/common';
import { CONCEPTS, detectiveQuestion, type Concept } from '@/lib/artlab/detective';
import { Feedback, LabFrame, Progress, RoundEnd } from './LabFrame';

const hue = (r: Rand) => Math.floor(r() * 360);
/** Komposisi yang dibangkitkan program untuk setiap konsep (bukan reproduksi karya orang lain). */
export function Scene({ c, seed }: { c: Concept; seed: number }) {
  const r = rng(seed), h = hue(r), W = 300, H = 200;
  const col = (hh: number, l = 50) => `hsl(${hh % 360} 60% ${l}%)`;
  let body: ReactNode = null;
  if (c === 'irama') body = Array.from({ length: 6 }, (_, i) => <circle key={i} cx={30 + i * 48} cy={100} r={16} fill={col(h)} />);
  if (c === 'simetris') body = <><rect x={120} y={40} width={60} height={120} fill={col(h)} />{[-1, 1].map((s) => <circle key={s} cx={150 + s * 85} cy={100} r={30} fill={col(h + 40)} />)}{[-1, 1].map((s) => <rect key={`r${s}`} x={150 + s * 85 - 10} y={150} width={20} height={30} fill={col(h + 40, 35)} />)}</>;
  if (c === 'asimetris') body = <><rect x={40} y={60} width={110} height={110} fill={col(h, 30)} /><circle cx={235} cy={70} r={18} fill={col(h + 180)} /><circle cx={265} cy={150} r={14} fill={col(h + 180)} /><circle cx={215} cy={135} r={10} fill={col(h + 180)} /></>;
  if (c === 'penekanan') body = <>{Array.from({ length: 14 }, (_, i) => <rect key={i} x={20 + (i % 7) * 40} y={i < 7 ? 40 : 130} width={24} height={24} fill="hsl(0 0% 70%)" />)}<circle cx={190} cy={100} r={26} fill={col(h)} /></>;
  if (c === 'gradasi') body = Array.from({ length: 8 }, (_, i) => <rect key={i} x={10 + i * 35} y={60} width={34} height={80} fill={col(h, 85 - i * 9)} />);
  if (c === 'kontras') body = <><rect width={W / 2} height={H} fill={col(h, 45)} /><rect x={W / 2} width={W / 2} height={H} fill={col(h + 180, 45)} /><circle cx={W / 2} cy={100} r={40} fill={col(h + 180, 45)} stroke={col(h, 45)} strokeWidth={12} /></>;
  if (c === 'garis') body = Array.from({ length: 7 }, (_, i) => <path key={i} d={`M10 ${30 + i * 22} q 70 ${(i % 2 ? -1 : 1) * 30} 140 0 t 140 0`} stroke={col(h + i * 10, 30)} strokeWidth={3} fill="none" />);
  if (c === 'tekstur') body = Array.from({ length: 400 }, (_, i) => <circle key={i} cx={r() * W} cy={r() * H} r={0.8 + r() * 2.2} fill={col(h, 30 + r() * 30)} />);
  return <svg viewBox={`0 0 ${W} ${H}`} className="lab-canvas" style={{ maxWidth: 420, background: 'hsl(40 30% 96%)' }} role="img" aria-label="Komposisi untuk ditebak">{body}</svg>;
}

function Detective({ level, record }: { level: Level; record: (s: number) => void }) {
  const [seed, setSeed] = useState(1);
  useEffect(() => { setSeed(Math.floor(Math.random() * 1e9)); }, []);
  const qs = useMemo(() => { const r = rng(seed); return Array.from({ length: ROUNDS }, () => detectiveQuestion(r, level)); }, [seed, level]);
  const [i, setI] = useState(0), [score, setScore] = useState(0), [pick, setPick] = useState<Concept | null>(null);
  if (i >= ROUNDS) return <RoundEnd score={score} total={ROUNDS} onAgain={() => { setSeed(seed + 1); setI(0); setScore(0); setPick(null); }} />;
  const q = qs[i]!;
  return (
    <div className="stack" style={{ gap: 12 }}>
      <Progress round={i} score={score} />
      <p className="t-title">Detektif Rupa: unsur atau prinsip apa yang paling menonjol?</p>
      <Scene c={q.answer} seed={q.seed} />
      <div className="row" style={{ gap: 8 }}>{q.options.map((o) => <button key={o} type="button" className={`btn ${pick === o ? 'btn-primary' : 'btn-secondary'}`} disabled={!!pick}
        onClick={() => { setPick(o); const ok = o === q.answer; if (ok) setScore(score + 1); if (i === ROUNDS - 1) record(score + (ok ? 1 : 0)); }}>{CONCEPTS[o]}</button>)}</div>
      {pick ? <><Feedback ok={pick === q.answer}>Jawabannya: {CONCEPTS[q.answer]}.</Feedback>
        <div><button type="button" className="btn btn-primary" autoFocus onClick={() => { setI(i + 1); setPick(null); }}>{i === ROUNDS - 1 ? 'Lihat skor' : 'Soal berikutnya'}</button></div></> : null}
    </div>
  );
}

type Card = { id: number; pair: Concept; face: 'kata' | 'gambar'; seed: number };
function Memory({ level }: { level: Level }) {
  const pairs = level === 'sd' ? 4 : level === 'smp' ? 6 : 8;
  const [seed, setSeed] = useState(1);
  useEffect(() => { setSeed(Math.floor(Math.random() * 1e9)); }, []);
  const cards = useMemo<Card[]>(() => { const r = rng(seed); const cs = shuffle(r, Object.keys(CONCEPTS) as Concept[]).slice(0, pairs);
    return shuffle(r, cs.flatMap((c, k) => [{ id: k * 2, pair: c, face: 'kata' as const, seed: 0 }, { id: k * 2 + 1, pair: c, face: 'gambar' as const, seed: Math.floor(r() * 1e6) }])); }, [seed, pairs]);
  const [open, setOpen] = useState<number[]>([]), [found, setFound] = useState<Concept[]>([]), [moves, setMoves] = useState(0);
  const flip = (c: Card) => {
    if (open.includes(c.id) || found.includes(c.pair) || open.length === 2) return;
    const n = [...open, c.id]; setOpen(n);
    if (n.length === 2) { setMoves(moves + 1); const [a, b] = n.map((id) => cards.find((x) => x.id === id)!);
      setTimeout(() => { if (a!.pair === b!.pair) setFound((f) => [...f, a!.pair]); setOpen([]); }, a!.pair === b!.pair ? 300 : 1100); }
  };
  const won = found.length === pairs;
  return (
    <div className="stack" style={{ gap: 12 }}>
      <p className="t-title">Ingat Rupa: pasangkan nama konsep dengan gambarnya.</p>
      <p className="t-body-sm muted" aria-live="polite">Langkah: {moves} · pasangan ditemukan: {found.length}/{pairs}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 8 }}>
        {cards.map((c) => { const shown = open.includes(c.id) || found.includes(c.pair);
          return <button key={c.id} type="button" onClick={() => flip(c)} aria-label={shown ? (c.face === 'kata' ? CONCEPTS[c.pair] : `Gambar ${CONCEPTS[c.pair]}`) : 'Kartu tertutup'}
            style={{ height: 100, border: '1px solid var(--line-strong)', borderRadius: 8, background: shown ? 'var(--surface-raised)' : 'var(--indigo)', color: 'var(--ink)', padding: 4, cursor: 'pointer', opacity: found.includes(c.pair) ? 0.6 : 1 }}>
            {shown ? (c.face === 'kata' ? <span className="t-body-sm">{CONCEPTS[c.pair]}</span> : <div style={{ pointerEvents: 'none' }}><Scene c={c.pair} seed={c.seed} /></div>) : null}
          </button>; })}
      </div>
      {won ? <div className="notice" role="status"><strong>Semua pasangan ditemukan dalam {moves} langkah!</strong><button type="button" className="btn btn-primary" style={{ marginTop: 8 }} onClick={() => { setSeed(seed + 1); setFound([]); setOpen([]); setMoves(0); }}>Main lagi</button></div> : null}
    </div>
  );
}

export function GamesLab() {
  const [tab, setTab] = useState<'detektif' | 'ingat'>('detektif');
  return (
    <LabFrame lab="permainan" goal="Mengenali unsur dan prinsip seni rupa (garis, tekstur, irama, keseimbangan, penekanan, gradasi, kontras) melalui permainan."
      steps={['Detektif Rupa: tebak unsur atau prinsip yang paling menonjol dari komposisi.', 'Ingat Rupa: buka dua kartu, pasangkan nama konsep dengan gambarnya. Tidak ada batas waktu.']}
      reflection={['Pilih satu karya di sekitarmu: prinsip apa yang paling menonjol?', 'Konsep mana yang paling sulit kamu bedakan? Mengapa?']}>
      {({ level, record }) => (
        <div className="stack" style={{ gap: 16 }}>
          <div className="tabs" role="tablist">{(['detektif', 'ingat'] as const).map((t) => <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)}>{t === 'detektif' ? 'Detektif Rupa' : 'Ingat Rupa'}</button>)}</div>
          {tab === 'detektif' ? <Detective level={level} record={record} /> : <Memory level={level} />}
        </div>
      )}
    </LabFrame>
  );
}
