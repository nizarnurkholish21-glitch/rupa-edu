'use client';
import { useEffect, useMemo, useState } from 'react';
import { ROUNDS, rng, type Level } from '@/lib/artlab/common';
import { FACE, LANDMARK_LABEL, PRESETS, landmarks, type Landmark } from '@/lib/artlab/figure';
import { Feedback, LabFrame, Progress, RoundEnd } from './LabFrame';

const H = 480, TOP = 20;
/** Manekin sederhana (bentuk geometris), proporsi mengikuti jumlah kepala. */
function Mannequin({ heads, arm = 20, leg = 8, marks = true, guess, onPick }: { heads: number; arm?: number; leg?: number; marks?: boolean; guess?: number | null; onPick?: (frac: number) => void }) {
  const L = landmarks(heads), hh = H / heads, cx = 160, y = (f: number) => TOP + f * H;
  const sw = hh * (heads >= 7 ? 1.0 : 0.85); // setengah lebar bahu ≈ 1 kepala
  const limb = (x1: number, y1: number, len: number, deg: number) => { const a = (deg * Math.PI) / 180; return { x2: x1 + Math.sin(a) * len, y2: y1 + Math.cos(a) * len }; };
  const shoulderY = y(L.dagu) + hh * 0.35, hipY = y(L.pangkal_paha);
  const armLen = (y(L.pangkal_paha) - shoulderY) * 1.05, legLen = y(1) - hipY;
  const la = limb(cx - sw, shoulderY, armLen, -arm), ra = limb(cx + sw, shoulderY, armLen, arm);
  const ll = limb(cx - sw * 0.45, hipY, legLen, -leg), rl = limb(cx + sw * 0.45, hipY, legLen, leg);
  return (
    <svg viewBox={`0 0 320 ${H + TOP * 2}`} className="lab-canvas" style={{ maxWidth: 320 }} aria-label={`Manekin ${heads} kepala`}
      onClick={onPick ? (e) => { const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect(); const vy = ((e.clientY - r.top) / r.height) * (H + TOP * 2); onPick(Math.max(0, Math.min(1, (vy - TOP) / H))); } : undefined}
     >
      {Array.from({ length: Math.ceil(heads) + 1 }, (_, i) => <g key={i}><line x1={20} x2={300} y1={TOP + i * hh} y2={TOP + i * hh} stroke="var(--line)" /><text x={6} y={TOP + i * hh + 4} fontSize="11" fill="var(--ink-muted)">{i}</text></g>)}
      <g stroke="var(--ink)" strokeWidth={hh * 0.28} strokeLinecap="round" fill="none" opacity={0.85}>
        <line x1={cx} y1={y(L.dagu)} x2={cx} y2={shoulderY} strokeWidth={hh * 0.22} />
        <line x1={cx - sw} y1={shoulderY} x2={la.x2} y2={la.y2} /><line x1={cx + sw} y1={shoulderY} x2={ra.x2} y2={ra.y2} />
        <line x1={cx - sw * 0.45} y1={hipY} x2={ll.x2} y2={ll.y2} strokeWidth={hh * 0.34} /><line x1={cx + sw * 0.45} y1={hipY} x2={rl.x2} y2={rl.y2} strokeWidth={hh * 0.34} />
      </g>
      <path d={`M${cx - sw} ${shoulderY} L${cx + sw} ${shoulderY} L${cx + sw * 0.6} ${y(L.pusar)} L${cx + sw * 0.7} ${hipY} L${cx - sw * 0.7} ${hipY} L${cx - sw * 0.6} ${y(L.pusar)} Z`} fill="var(--kunyit)" stroke="var(--ink)" />
      <ellipse cx={cx} cy={TOP + hh / 2} rx={hh * 0.38} ry={hh / 2} fill="var(--kunyit)" stroke="var(--ink)" />
      {marks ? (Object.keys(L) as Landmark[]).map((k) => <g key={k}><line x1={cx + 70} x2={300} y1={y(L[k])} y2={y(L[k])} stroke="var(--terakota)" strokeDasharray="3 3" /><text x={300} y={y(L[k]) - 3} fontSize="11" textAnchor="end" fill="var(--terakota)">{LANDMARK_LABEL[k]}</text></g>) : null}
      {guess != null ? <line x1={20} x2={300} y1={y(guess)} y2={y(guess)} stroke="var(--indigo)" strokeWidth={3} /> : null}
    </svg>
  );
}

function Face() {
  const W = 200, Hh = 260;
  return (
    <svg viewBox={`0 0 ${W + 120} ${Hh + 20}`} className="lab-canvas" style={{ maxWidth: 320 }} aria-label="Patokan proporsi wajah">
      <ellipse cx={W / 2} cy={10 + Hh / 2} rx={W * 0.4} ry={Hh / 2} fill="var(--surface)" stroke="var(--ink)" strokeWidth={2} />
      <line x1={W / 2} x2={W / 2} y1={10} y2={10 + Hh} stroke="var(--line-strong)" strokeDasharray="4 4" />
      {FACE.map((f) => <g key={f.label}><line x1={10} x2={W + 10} y1={10 + f.y * Hh} y2={10 + f.y * Hh} stroke="var(--terakota)" strokeDasharray="3 3" /><text x={W + 14} y={14 + f.y * Hh} fontSize="11" fill="var(--terakota)">{f.label}</text></g>)}
      {[-1, 1].map((s) => <ellipse key={s} cx={W / 2 + s * W * 0.18} cy={10 + Hh * 0.5} rx={W * 0.08} ry={Hh * 0.025} fill="none" stroke="var(--ink)" strokeWidth={2} />)}
      <path d={`M${W / 2 - 8} ${10 + Hh * 0.72} q8 6 16 0`} stroke="var(--ink)" fill="none" strokeWidth={2} />
      <path d={`M${W / 2 - 22} ${10 + Hh * 0.82} q22 10 44 0`} stroke="var(--ink)" fill="none" strokeWidth={2} />
    </svg>
  );
}

function Explore() {
  const [heads, setHeads] = useState(8), [arm, setArm] = useState(20), [leg, setLeg] = useState(8);
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
      <Mannequin heads={heads} arm={arm} leg={leg} />
      <div className="stack" style={{ gap: 12, flex: '1 1 260px' }}>
        <div className="row" style={{ gap: 8 }}>{PRESETS.map((p) => <button key={p.id} type="button" className={`btn ${p.heads === heads ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setHeads(p.heads)}>{p.label}</button>)}</div>
        <div className="field"><label htmlFor="hd">Tinggi badan: {heads} kepala</label><input id="hd" type="range" min={4} max={8.5} step={0.5} value={heads} onChange={(e) => setHeads(Number(e.target.value))} /></div>
        <div className="field"><label htmlFor="ar">Gerak lengan</label><input id="ar" type="range" min={-160} max={160} value={arm} onChange={(e) => setArm(Number(e.target.value))} /></div>
        <div className="field"><label htmlFor="lg">Gerak kaki</label><input id="lg" type="range" min={-40} max={40} value={leg} onChange={(e) => setLeg(Number(e.target.value))} /></div>
        <p className="t-body-sm">Ukur dengan pensil: rentangkan lengan, pegang pensil tegak, lalu bandingkan tinggi kepala model dengan tinggi badannya. Pada orang dewasa, ujung jari tangan biasanya sampai pertengahan paha, dan siku setinggi pinggang.</p>
        <p className="t-body-sm muted">Proporsi setiap orang berbeda. Patokan ini alat bantu menggambar, bukan ukuran tubuh yang benar atau salah.</p>
        <Face />
      </div>
    </div>
  );
}

function Challenge({ level, record }: { level: Level; record: (s: number) => void }) {
  const [seed, setSeed] = useState(1);
  useEffect(() => { setSeed(Math.floor(Math.random() * 1e9)); }, []);
  const tol = { sd: 0.05, smp: 0.035, sma: 0.025 }[level];
  const qs = useMemo(() => { const r = rng(seed); const ks: Landmark[] = ['ketiak', 'pusar', 'pangkal_paha', 'lutut'];
    return Array.from({ length: ROUNDS }, () => ({ heads: level === 'sd' ? 8 : [5.5, 7, 7.5, 8][Math.floor(r() * 4)]!, mark: ks[Math.floor(r() * ks.length)]! })); }, [seed, level]);
  const [i, setI] = useState(0), [score, setScore] = useState(0), [guess, setGuess] = useState<number | null>(null), [done, setDone] = useState<boolean | null>(null);
  if (i >= ROUNDS) return <RoundEnd score={score} total={ROUNDS} onAgain={() => { setSeed(seed + 1); setI(0); setScore(0); setGuess(null); setDone(null); }} />;
  const q = qs[i]!, target = landmarks(q.heads)[q.mark];
  return (
    <div className="stack" style={{ gap: 12 }}>
      <Progress round={i} score={score} />
      <p className="t-title">Manekin {q.heads} kepala: klik setinggi <strong>{LANDMARK_LABEL[q.mark].toLowerCase()}</strong>.</p>
      <p className="t-body-sm muted">Garis bernomor adalah satuan tinggi kepala. Klik lagi untuk memindahkan tebakan.</p>
      <Mannequin heads={q.heads} marks={done !== null} guess={guess} onPick={done === null ? setGuess : undefined} />
      {done === null ? <div><button type="button" className="btn btn-primary" disabled={guess === null} onClick={() => { const ok = Math.abs(guess! - target) <= tol; setDone(ok); if (ok) setScore(score + 1); if (i === ROUNDS - 1) record(score + (ok ? 1 : 0)); }}>Periksa</button></div>
        : <><Feedback ok={done}>{LANDMARK_LABEL[q.mark]} berada sekitar {(target * q.heads).toFixed(1)} kepala dari puncak kepala.</Feedback>
          <div><button type="button" className="btn btn-primary" autoFocus onClick={() => { setI(i + 1); setGuess(null); setDone(null); }}>{i === ROUNDS - 1 ? 'Lihat skor' : 'Soal berikutnya'}</button></div></>}
    </div>
  );
}

export function FigureLab() {
  const [tab, setTab] = useState<'jelajah' | 'tantangan'>('jelajah');
  return (
    <LabFrame lab="proporsi" goal="Memahami proporsi tubuh dan wajah manusia dengan satuan tinggi kepala, serta menggerakkan manekin untuk gambar gerak (gesture)."
      steps={['Pilih usia, lalu amati letak dagu, dada, pusar, pangkal paha, dan lutut.', 'Gerakkan lengan dan kaki manekin untuk latihan sikap tubuh.', 'Tantangan: klik tinggi patokan tubuh.']}
      reflection={['Mengapa gambar anak-anak terlihat lucu bila kepalanya dibuat besar?', 'Ukur temanmu dengan pensil: berapa kepala tingginya?']}>
      {({ level, record }) => (
        <div className="stack" style={{ gap: 16 }}>
          <div className="tabs" role="tablist">{(['jelajah', 'tantangan'] as const).map((t) => <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)}>{t === 'jelajah' ? 'Jelajah' : 'Tantangan'}</button>)}</div>
          {tab === 'jelajah' ? <Explore /> : <Challenge level={level} record={record} />}
        </div>
      )}
    </LabFrame>
  );
}
