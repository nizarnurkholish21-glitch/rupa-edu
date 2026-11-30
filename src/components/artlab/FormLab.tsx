'use client';
import { useEffect, useMemo, useState } from 'react';
import { ROUNDS, rng } from '@/lib/artlab/common';
import { ellipseRatio } from '@/lib/artlab/form';
import { Feedback, LabFrame, Progress, RoundEnd } from './LabFrame';

const W = 560, H = 400;
function Cyl({ cx, top, bottom, rx, eye, kind }: { cx: number; top: number; bottom: number; rx: number; eye: number; kind: 'silinder' | 'kerucut' | 'gelas' }) {
  const rt = rx * ellipseRatio(top - eye), rb = rx * ellipseRatio(bottom - eye);
  const topVisible = top > eye; // dilihat dari atas → permukaan atas terlihat
  const tw = kind === 'kerucut' ? 0 : kind === 'gelas' ? rx * 1.15 : rx;
  return (
    <g>
      <path d={`M${cx - tw} ${top} L${cx - rx} ${bottom} A${rx} ${Math.max(rb, 0.5)} 0 0 0 ${cx + rx} ${bottom} L${cx + tw} ${top} Z`} fill="var(--kunyit)" fillOpacity={0.45} stroke="var(--ink)" strokeWidth={2} />
      <path d={`M${cx - rx} ${bottom} A${rx} ${Math.max(rb, 0.5)} 0 0 1 ${cx + rx} ${bottom}`} fill="none" stroke="var(--ink)" strokeDasharray="4 4" />
      {tw > 0 ? <ellipse cx={cx} cy={top} rx={tw} ry={Math.max(rt * (tw / rx), 0.5)} fill={topVisible ? 'var(--surface)' : 'none'} stroke="var(--ink)" strokeWidth={2} /> : null}
    </g>
  );
}

function Explore() {
  const [eye, setEye] = useState(120);
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="lab-canvas" aria-label="Benda silinder, gelas, dan kerucut dengan garis mata">
        <line x1={0} x2={W} y1={eye} y2={eye} stroke="var(--indigo)" strokeWidth={2} /><text x={8} y={eye - 6} fontSize="13" fill="var(--indigo)">garis mata</text>
        <Cyl cx={110} top={150} bottom={330} rx={55} eye={eye} kind="silinder" />
        <Cyl cx={280} top={200} bottom={340} rx={50} eye={eye} kind="gelas" />
        <Cyl cx={440} top={140} bottom={340} rx={60} eye={eye} kind="kerucut" />
        <rect x={0} y={345} width={W} height={55} fill="var(--surface-sunken)" />
      </svg>
      <div className="stack" style={{ gap: 12, flex: '1 1 240px' }}>
        <div className="field"><label htmlFor="eye">Tinggi garis mata</label><input id="eye" type="range" min={20} max={380} value={eye} onChange={(e) => setEye(Number(e.target.value))} /></div>
        <ul className="list-plain t-body-sm stack" style={{ gap: 6 }}>
          <li>Elips <strong>makin bulat</strong> makin jauh dari garis mata, dan <strong>menjadi garis</strong> tepat di garis mata.</li>
          <li>Karena itu elips alas benda biasanya lebih bulat daripada elips mulutnya (bila mata di atas benda).</li>
          <li>Alas benda selalu melengkung, tidak pernah lancip. Kesalahan umum: menggambar alas gelas datar.</li>
          <li>Gambar dulu sumbu tengah benda, lalu elips simetris terhadap sumbu itu.</li>
        </ul>
      </div>
    </div>
  );
}

function Challenge({ record }: { record: (s: number) => void }) {
  const [seed, setSeed] = useState(1);
  useEffect(() => { setSeed(Math.floor(Math.random() * 1e9)); }, []);
  const qs = useMemo(() => { const r = rng(seed); return Array.from({ length: ROUNDS }, () => ({ eye: 30 + Math.floor(r() * 340) })); }, [seed]);
  const [i, setI] = useState(0), [score, setScore] = useState(0), [pick, setPick] = useState<string | null>(null);
  if (i >= ROUNDS) return <RoundEnd score={score} total={ROUNDS} onAgain={() => { setSeed(seed + 1); setI(0); setScore(0); setPick(null); }} />;
  const q = qs[i]!, top = 160, bottom = 320;
  const rt = ellipseRatio(top - q.eye), rb = ellipseRatio(bottom - q.eye);
  const answer = Math.abs(rt - rb) < 0.04 ? 'sama' : rt > rb ? 'atas' : 'bawah';
  return (
    <div className="stack" style={{ gap: 12 }}>
      <Progress round={i} score={score} />
      <p className="t-title">Garis mata ada di posisi biru. Elips mana yang <strong>lebih bulat</strong> pada silinder ini?</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="lab-canvas" style={{ maxWidth: 420 }} aria-label="Silinder dan garis mata">
        <line x1={0} x2={W} y1={q.eye} y2={q.eye} stroke="var(--indigo)" strokeWidth={2} />
        <line x1={W / 2 - 80} x2={W / 2 - 80} y1={top} y2={bottom} stroke="var(--ink)" strokeWidth={2} /><line x1={W / 2 + 80} x2={W / 2 + 80} y1={top} y2={bottom} stroke="var(--ink)" strokeWidth={2} />
        {pick ? <><ellipse cx={W / 2} cy={top} rx={80} ry={Math.max(80 * rt, 0.5)} fill="none" stroke="var(--ink)" strokeWidth={2} /><ellipse cx={W / 2} cy={bottom} rx={80} ry={Math.max(80 * rb, 0.5)} fill="none" stroke="var(--ink)" strokeWidth={2} /></>
          : <><text x={W / 2} y={top + 5} textAnchor="middle" fontSize="16" fill="var(--ink-muted)">? atas</text><text x={W / 2} y={bottom + 5} textAnchor="middle" fontSize="16" fill="var(--ink-muted)">? bawah</text></>}
      </svg>
      <div className="row" style={{ gap: 8 }}>{(['atas', 'bawah', 'sama'] as const).map((o) => <button key={o} type="button" className={`btn ${pick === o ? 'btn-primary' : 'btn-secondary'}`} disabled={!!pick}
        onClick={() => { setPick(o); const ok = o === answer; if (ok) setScore(score + 1); if (i === ROUNDS - 1) record(score + (ok ? 1 : 0)); }}>{o === 'atas' ? 'Elips atas' : o === 'bawah' ? 'Elips bawah' : 'Sama bulat'}</button>)}</div>
      {pick ? <><Feedback ok={pick === answer}>Elips yang lebih jauh dari garis mata lebih bulat. Jawabannya: {answer === 'sama' ? 'kira-kira sama' : `elips ${answer}`}.</Feedback>
        <div><button type="button" className="btn btn-primary" autoFocus onClick={() => { setI(i + 1); setPick(null); }}>{i === ROUNDS - 1 ? 'Lihat skor' : 'Soal berikutnya'}</button></div></> : null}
    </div>
  );
}

export function FormLab() {
  const [tab, setTab] = useState<'jelajah' | 'tantangan'>('jelajah');
  return (
    <LabFrame lab="gambar-bentuk" goal="Menggambar bentuk benda (silinder, gelas, kerucut) dengan elips yang benar sesuai garis mata."
      steps={['Geser garis mata dan amati perubahan elips mulut dan alas benda.', 'Tantangan: tebak elips mana yang lebih bulat.', 'Praktik: susun gelas dan botol di meja, gambar dengan sumbu tengah dan elips.']}
      reflection={['Bagaimana bentuk elips mulut gelas saat kamu melihatnya tepat sejajar mata?', 'Apa kesalahan yang paling sering kamu lakukan saat menggambar benda silinder?']}>
      {({ record }) => (
        <div className="stack" style={{ gap: 16 }}>
          <div className="tabs" role="tablist">{(['jelajah', 'tantangan'] as const).map((t) => <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)}>{t === 'jelajah' ? 'Jelajah' : 'Tantangan'}</button>)}</div>
          {tab === 'jelajah' ? <Explore /> : <Challenge record={record} />}
        </div>
      )}
    </LabFrame>
  );
}
