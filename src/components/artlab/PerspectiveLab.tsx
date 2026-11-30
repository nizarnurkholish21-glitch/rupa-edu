'use client';
import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { LEVEL_LABEL, ROUNDS, rng, type Level } from '@/lib/artlab/common';
import { H, W, gradePerspective, hintSegments, lerp, onePointBox, perspectiveQuestion, twoPointBox, TOLERANCE, type Pt, type PerspQ } from '@/lib/artlab/perspective';
import { Feedback, LabFrame, Progress, RoundEnd, svgPoint } from './LabFrame';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const poly = (ps: Pt[]) => ps.map((p) => `${p.x},${p.y}`).join(' ');

function Handle({ p, label, onMove, color = 'var(--terakota)' }: { p: Pt; label: string; onMove: (dx: number, dy: number) => void; color?: string }) {
  const key = (e: KeyboardEvent) => {
    const s = e.shiftKey ? 20 : 4;
    const d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
    if (d) { e.preventDefault(); onMove(d[0]!, d[1]!); }
  };
  return <g tabIndex={0} role="slider" aria-label={`${label}: geser dengan tombol panah`} aria-valuetext={`x ${Math.round(p.x)}, y ${Math.round(p.y)}`} onKeyDown={key} data-handle={label}>
    <circle cx={p.x} cy={p.y} r={14} fill="transparent" />
    <circle cx={p.x} cy={p.y} r={8} fill={color} stroke="var(--surface)" strokeWidth={2} />
  </g>;
}

function useDrag(svg: React.RefObject<SVGSVGElement | null>) {
  const drag = useRef<string | null>(null);
  return {
    start: (id: string) => (e: PointerEvent) => { drag.current = id; (e.target as Element).setPointerCapture?.(e.pointerId); },
    move: (cb: (id: string, p: Pt) => void) => (e: PointerEvent) => { if (drag.current && svg.current) cb(drag.current, svgPoint(svg.current, e.clientX, e.clientY)); },
    end: () => { drag.current = null; },
  };
}

function Explore({ level }: { level: Level }) {
  const [two, setTwo] = useState(false);
  const [horizon, setHorizon] = useState(150);
  const [vp, setVp] = useState(300);
  const [vl, setVl] = useState(40), [vr, setVr] = useState(560);
  const [depth, setDepth] = useState(0.35);
  const svg = useRef<SVGSVGElement>(null);
  const d = useDrag(svg);
  const set = (id: string, p: Pt) => {
    if (id === 'h') setHorizon(clamp(p.y, 20, H - 20));
    if (id === 'vp') { setVp(clamp(p.x, 10, W - 10)); setHorizon(clamp(p.y, 20, H - 20)); }
    if (id === 'vl') setVl(clamp(p.x, 5, 280));
    if (id === 'vr') setVr(clamp(p.x, 320, W - 5));
  };
  const V = { x: vp, y: horizon };
  const box1 = onePointBox({ x: 230, y: 250, w: 140, h: 100 }, V, depth);
  const L = { x: vl, y: horizon }, Rr = { x: vr, y: horizon };
  const b2 = twoPointBox({ x: 300, y: 240 }, { x: 300, y: 340 }, L, Rr, depth, depth);
  const far = (() => { // sudut belakang: perpotongan garis lt→VR dan rt→VL
    const a = b2.lt, b = Rr, c = b2.rt, e = L;
    const den = (a.x - b.x) * (c.y - e.y) - (a.y - b.y) * (c.x - e.x);
    if (Math.abs(den) < 1e-6) return null;
    const t = ((a.x - c.x) * (c.y - e.y) - (a.y - c.y) * (c.x - e.x)) / den;
    return lerp(a, b, t);
  })();
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="row" style={{ gap: 8 }} role="group" aria-label="Jenis perspektif">
        <button type="button" className={`btn ${!two ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={!two} onClick={() => setTwo(false)}>Satu titik hilang</button>
        {level !== 'sd' ? <button type="button" className={`btn ${two ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={two} onClick={() => setTwo(true)}>Dua titik hilang</button> : null}
      </div>
      <p className="t-body-sm">{two ? 'Rusuk tegak terdepan tetap tegak. Rusuk ke kiri menuju titik hilang kiri, rusuk ke kanan menuju titik hilang kanan.' : 'Sisi depan kotak menghadap kita. Semua garis yang menjauh dari mata bertemu di satu titik hilang pada garis horizon (setinggi mata).'} Geser titik merah atau garis horizon.</p>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="lab-canvas" onPointerMove={d.move(set)} onPointerUp={d.end} onPointerLeave={d.end} aria-label="Bidang gambar perspektif">
        <line x1={0} x2={W} y1={horizon} y2={horizon} stroke="var(--indigo)" strokeWidth={2} />
        <line x1={0} x2={W} y1={horizon} y2={horizon} stroke="transparent" strokeWidth={16} style={{ cursor: 'ns-resize' }} onPointerDown={d.start('h')} />
        <text x={8} y={horizon - 8} fontSize="13" fill="var(--indigo)">garis horizon (setinggi mata)</text>
        {!two ? <>
          {box1.front.map((p, i) => <line key={i} x1={p.x} y1={p.y} x2={V.x} y2={V.y} stroke="var(--ink-muted)" strokeDasharray="4 4" />)}
          <polygon points={poly(box1.back)} fill="none" stroke="var(--ink-muted)" strokeWidth={1.5} />
          {box1.front.map((p, i) => <line key={`s${i}`} x1={p.x} y1={p.y} x2={box1.back[i]!.x} y2={box1.back[i]!.y} stroke="var(--ink)" strokeWidth={2} />)}
          <polygon points={poly(box1.front)} fill="var(--surface-raised)" />
          <polygon points={poly(box1.front)} fill="var(--kunyit)" fillOpacity={0.35} stroke="var(--ink)" strokeWidth={2.5} />
          <g onPointerDown={d.start('vp')} style={{ cursor: 'grab' }}><Handle p={V} label="Titik hilang" onMove={(dx, dy) => { setVp((v) => clamp(v + dx, 10, W - 10)); setHorizon((h) => clamp(h + dy, 20, H - 20)); }} /></g>
        </> : <>
          {[b2.edgeTop, b2.edgeBottom].flatMap((p, i) => [<line key={`l${i}`} x1={p.x} y1={p.y} x2={L.x} y2={L.y} stroke="var(--ink-muted)" strokeDasharray="4 4" />, <line key={`r${i}`} x1={p.x} y1={p.y} x2={Rr.x} y2={Rr.y} stroke="var(--ink-muted)" strokeDasharray="4 4" />])}
          <polygon points={poly([b2.edgeTop, b2.lt, b2.lb, b2.edgeBottom])} fill="var(--kunyit)" fillOpacity={0.35} stroke="var(--ink)" strokeWidth={2.5} />
          <polygon points={poly([b2.edgeTop, b2.rt, b2.rb, b2.edgeBottom])} fill="var(--terakota)" fillOpacity={0.25} stroke="var(--ink)" strokeWidth={2.5} />
          {far ? <polygon points={poly([b2.edgeTop, b2.lt, far, b2.rt])} fill={b2.edgeTop.y > horizon ? 'var(--daun)' : 'none'} fillOpacity={0.25} stroke="var(--ink)" strokeWidth={b2.edgeTop.y > horizon ? 2.5 : 1} strokeDasharray={b2.edgeTop.y > horizon ? undefined : '3 3'} /> : null}
          <g onPointerDown={d.start('vl')} style={{ cursor: 'ew-resize' }}><Handle p={L} label="Titik hilang kiri" onMove={(dx) => setVl((v) => clamp(v + dx, 5, 280))} /></g>
          <g onPointerDown={d.start('vr')} style={{ cursor: 'ew-resize' }}><Handle p={Rr} label="Titik hilang kanan" onMove={(dx) => setVr((v) => clamp(v + dx, 320, W - 5))} /></g>
        </>}
      </svg>
      <div className="field" style={{ maxWidth: 320 }}><label htmlFor="kedalaman">Kedalaman kotak</label>
        <input id="kedalaman" type="range" min={0.1} max={0.7} step={0.01} value={depth} onChange={(e) => setDepth(Number(e.target.value))} /></div>
      <p className="t-body-sm muted">Coba: naikkan garis horizon di atas kotak, maka bagian atas kotak terlihat (dilihat dari atas). Turunkan di bawahnya, maka bagian bawah yang terlihat.</p>
    </div>
  );
}

function Challenge({ level, record }: { level: Level; record: (s: number) => void }) {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const qs = useMemo<PerspQ[]>(() => { const r = rng(seed); return Array.from({ length: ROUNDS }, () => perspectiveQuestion(r, level)); }, [seed, level]);
  const [i, setI] = useState(0), [score, setScore] = useState(0);
  const [guess, setGuess] = useState<Pt[]>([]);
  const [res, setRes] = useState<{ ok: boolean; errors: number[] } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const d = useDrag(svg);
  if (i >= ROUNDS) return <RoundEnd score={score} total={ROUNDS} onAgain={() => { setSeed(seed + 1); setI(0); setScore(0); setGuess([]); setRes(null); }} />;
  const q = qs[i]!;
  const need = q.kind === 'satu' ? 1 : 2;
  const showHorizon = level === 'sd';
  const place = (p: Pt) => {
    if (res) return;
    p = { x: clamp(p.x, 0, W), y: clamp(p.y, 0, H) };
    setGuess((g) => {
      if (g.length < need) return [...g, p];
      const k = g.reduce((best, c, j) => (Math.hypot(c.x - p.x, c.y - p.y) < Math.hypot(g[best]!.x - p.x, g[best]!.y - p.y) ? j : best), 0);
      return g.map((c, j) => (j === k ? p : c));
    });
  };
  const check = () => { const g = gradePerspective(q, level, guess); setRes(g); if (g.ok) setScore(score + 1); if (i === ROUNDS - 1) record(score + (g.ok ? 1 : 0)); };
  const targets = q.kind === 'satu' ? [q.vp] : [q.vl, q.vr];
  return (
    <div className="stack" style={{ gap: 12 }}>
      <Progress round={i} score={score} />
      <p className="t-title">{q.kind === 'satu' ? 'Perspektif satu titik: klik tempat garis-garis tebal itu akan bertemu (titik hilang).' : 'Perspektif dua titik: tandai titik hilang kiri dan kanan.'}</p>
      <p className="t-body-sm muted">Bayangkan setiap garis tebal diperpanjang. Klik lagi untuk memindahkan titik, atau pilih titik dengan Tab lalu geser dengan tombol panah (Shift untuk lompatan besar).{showHorizon ? ' Petunjuk: titik hilang selalu berada di garis horizon biru.' : ''}</p>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="lab-canvas" aria-label="Bidang soal perspektif"
        onPointerDown={(e) => { if (!(e.target as Element).closest('[data-handle]') && svg.current) place(svgPoint(svg.current, e.clientX, e.clientY)); }}
        onPointerMove={d.move((id, p) => { if (!res) setGuess((g) => g.map((c, j) => (String(j) === id ? { x: clamp(p.x, 0, W), y: clamp(p.y, 0, H) } : c))); })} onPointerUp={d.end}>
        {showHorizon || res ? <line x1={0} x2={W} y1={q.horizon} y2={q.horizon} stroke="var(--indigo)" strokeWidth={2} /> : null}
        {hintSegments(q).map(([a, b], k) => <line key={k} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--ink)" strokeWidth={3} strokeLinecap="round" />)}
        {res ? hintSegments(q, 1).map(([a, b], k) => <line key={`f${k}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--daun)" strokeDasharray="5 4" />) : null}
        {q.kind === 'satu' ? <g><rect x={q.front.x} y={q.front.y} width={q.front.w} height={q.front.h} fill="var(--surface-raised)" /><rect x={q.front.x} y={q.front.y} width={q.front.w} height={q.front.h} fill="var(--kunyit)" fillOpacity={0.35} stroke="var(--ink)" strokeWidth={2.5} /></g>
          : <line x1={q.top.x} y1={q.top.y} x2={q.bottom.x} y2={q.bottom.y} stroke="var(--ink)" strokeWidth={3} />}
        {res ? targets.map((t, k) => <circle key={`t${k}`} cx={t.x} cy={t.y} r={9} fill="none" stroke="var(--daun)" strokeWidth={3} />) : null}
        {guess.map((g, k) => <g key={k} onPointerDown={d.start(String(k))}><Handle p={g} label={need === 2 ? `Titik tebakan ${k + 1}` : 'Titik tebakan'} onMove={(dx, dy) => !res && setGuess((gs) => gs.map((c, j) => (j === k ? { x: clamp(c.x + dx, 0, W), y: clamp(c.y + dy, 0, H) } : c)))} /></g>)}
      </svg>
      {!res ? <div className="row" style={{ gap: 8 }}>
        {guess.length < need ? <button type="button" className="btn btn-secondary" onClick={() => place({ x: W / 2 + guess.length * 40, y: H / 2 })}>Taruh titik di tengah (untuk keyboard)</button> : null}
        <button type="button" className="btn btn-primary" disabled={guess.length < need} onClick={check}>Periksa</button>
      </div> : <>
        <Feedback ok={res.ok}>Meleset {res.errors.map((e) => `${e} px`).join(' dan ')} (batas {LEVEL_LABEL[level]}: {TOLERANCE[level]} px). Lingkaran hijau adalah titik hilang yang benar; garis putus-putus menunjukkan perpanjangan garisnya.</Feedback>
        <div><button type="button" className="btn btn-primary" autoFocus onClick={() => { setI(i + 1); setGuess([]); setRes(null); }}>{i === ROUNDS - 1 ? 'Lihat skor' : 'Soal berikutnya'}</button></div>
      </>}
    </div>
  );
}

export function PerspectiveLab() {
  const [tab, setTab] = useState<'jelajah' | 'tantangan'>('jelajah');
  return (
    <LabFrame lab="perspektif" goal="Memahami garis horizon dan titik hilang pada perspektif satu titik dan dua titik."
      steps={['Di Jelajah, geser titik hilang dan garis horizon, lalu amati perubahan kotak.', 'Di Tantangan, perkirakan letak titik hilang dari potongan garis. SD: satu titik dengan garis horizon terlihat. SMP/SMA: juga dua titik, tanpa garis horizon.', 'Lanjutkan di kertas: gambar kotak dengan penggaris memakai titik hilang yang sama.']}
      reflection={['Di mana garis horizon pada foto yang diambil dari lantai atas sebuah gedung? Mengapa?', 'Kapan seniman memilih perspektif dua titik dibanding satu titik?']}>
      {({ level, record }) => (
        <div className="stack" style={{ gap: 16 }}>
          <div className="tabs" role="tablist" aria-label="Bagian Lab Perspektif">
            {(['jelajah', 'tantangan'] as const).map((t) => <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)}>{t === 'jelajah' ? 'Jelajah' : 'Tantangan'}</button>)}
          </div>
          {tab === 'jelajah' ? <Explore level={level} /> : <Challenge level={level} record={record} />}
        </div>
      )}
    </LabFrame>
  );
}
