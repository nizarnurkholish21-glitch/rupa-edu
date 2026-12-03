'use client';
import { useMemo, useState } from 'react';
import { ROUNDS, rng, type Level } from '@/lib/artlab/common';
import { HARMONIES_FOR, HARMONY, MIXABLE, N, WHEEL, checkHarmony, colorQuestion, harmony, kindOf, mix, nameOf, swatch, NEUTRAL, type ColorQ, type Harmony } from '@/lib/artlab/color';
import { Feedback, LabFrame, Progress, RoundEnd } from './LabFrame';

const R = 150, r0 = 62, C = 160;
function wedge(i: number) {
  const a0 = ((i * 30 - 105) * Math.PI) / 180, a1 = ((i * 30 - 75) * Math.PI) / 180;
  const p = (rad: number, a: number) => `${C + rad * Math.cos(a)} ${C + rad * Math.sin(a)}`;
  return `M ${p(r0, a0)} L ${p(R, a0)} A ${R} ${R} 0 0 1 ${p(R, a1)} L ${p(r0, a1)} A ${r0} ${r0} 0 0 0 ${p(r0, a0)} Z`;
}
function labelPos(i: number) {
  const a = ((i * 30 - 90) * Math.PI) / 180, rad = (R + r0) / 2;
  return { x: C + rad * Math.cos(a), y: C + rad * Math.sin(a) };
}

function Wheel({ selected, marked, base, onPick, label }: { selected: number[]; marked?: number[]; base?: number; onPick: (i: number) => void; label: string }) {
  return (
    <svg viewBox="0 0 320 320" width="100%" style={{ maxWidth: 360 }} role="group" aria-label={label}>
      {WHEEL.map((w, i) => {
        const sel = selected.includes(i), mk = marked?.includes(i), isBase = base === i, lp = labelPos(i);
        return (
          <g key={w.name}>
            <path d={wedge(i)} fill={swatch(i)} stroke={sel || mk ? 'var(--ink)' : 'var(--surface)'} strokeWidth={sel || mk ? 5 : 2}
              strokeDasharray={mk && !sel ? '6 4' : undefined} role="button" tabIndex={0}
              aria-pressed={sel} aria-label={`${w.name} (${kindOf(i)})${isBase ? ', warna dasar' : ''}`}
              style={{ cursor: 'pointer', outlineOffset: 2 }} onClick={() => onPick(i)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(i); } }} />
            {isBase ? <text x={lp.x} y={lp.y + 6} textAnchor="middle" fontSize="20" fill="var(--ink)" aria-hidden="true">★</text> : null}
          </g>
        );
      })}
      <circle cx={C} cy={C} r={r0 - 4} fill="var(--surface-raised)" />
      <text x={C} y={C + 5} textAnchor="middle" fontSize="13" fill="var(--ink-muted)">RYB</text>
    </svg>
  );
}

function Explore() {
  const [base, setBase] = useState(4);
  const [type, setType] = useState<Harmony>('komplementer');
  const [a, setA] = useState(4), [b, setB] = useState(0);
  const h = harmony(type, base);
  const m = mix(a, b);
  return (
    <div className="stack" style={{ gap: 24 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
        <Wheel selected={[base]} marked={h} base={base} onPick={setBase} label="Roda warna: pilih warna dasar" />
        <div className="stack" style={{ flex: '1 1 260px', gap: 12 }}>
          <p>Warna dasar: <strong>{nameOf(base)}</strong> <span className="muted">(warna {kindOf(base)})</span></p>
          <div className="row" style={{ gap: 8 }} role="group" aria-label="Jenis harmoni">
            {(Object.keys(HARMONY) as Harmony[]).map((t) => <button key={t} type="button" className={`btn ${t === type ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={t === type} onClick={() => setType(t)}>{HARMONY[t].label}</button>)}
          </div>
          <p>{HARMONY[type].info}</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {[base, ...h].map((i) => <div key={i} style={{ textAlign: 'center' }}><div style={{ width: 72, height: 48, background: swatch(i), borderRadius: 8, border: '1px solid var(--line)' }} /><span className="t-body-sm">{nameOf(i)}</span></div>)}
          </div>
          <p className="t-body-sm muted">Monokromatik (satu warna, terang-gelap berbeda):</p>
          <div style={{ display: 'flex' }} role="img" aria-label={`Gradasi ${nameOf(base)}`}>
            {[-30, -18, -6, 6, 18, 30].map((l) => <div key={l} style={{ flex: 1, height: 32, background: swatch(base, l) }} />)}
          </div>
        </div>
      </div>
      <div className="card stack" style={{ gap: 12 }}>
        <h2 className="t-title">Campur warna</h2>
        <div className="row" style={{ alignItems: 'flex-end', gap: 12 }}>
          {[[a, setA, 'Warna 1'], [b, setB, 'Warna 2']].map(([v, set, lbl]) => (
            <div className="field" key={lbl as string} style={{ flex: '0 0 180px' }}><label htmlFor={`mix-${lbl}`}>{lbl as string}</label>
              <select id={`mix-${lbl}`} value={v as number} onChange={(e) => (set as (n: number) => void)(Number(e.target.value))}>
                {MIXABLE.map((i) => <option key={i} value={i}>{nameOf(i)}</option>)}
              </select></div>
          ))}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 40, height: 40, background: swatch(a), borderRadius: 20 }} /> + <div style={{ width: 40, height: 40, background: swatch(b), borderRadius: 20 }} /> =
            <div style={{ width: 56, height: 56, background: m.index === null ? NEUTRAL : swatch(m.index), borderRadius: 28, border: '1px solid var(--line)' }} />
            <strong>{m.name}</strong>
          </div>
        </div>
        <p className="t-body-sm muted">Perkiraan model roda RYB dengan takaran sama. Hasil cat sungguhan bisa berbeda menurut merek dan pigmen; coba juga dengan cat air.</p>
      </div>
    </div>
  );
}

function Challenge({ level, record }: { level: Level; record: (s: number) => void }) {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const r = useMemo(() => rng(seed), [seed]);
  const [qs] = useState<ColorQ[]>(() => Array.from({ length: ROUNDS }, () => colorQuestion(r, level)));
  const [i, setI] = useState(0), [score, setScore] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  if (i >= ROUNDS) return <RoundEnd score={score} total={ROUNDS} onAgain={() => { setSeed(seed + 1); setI(0); setScore(0); setResult(null); setPicked([]); }} />;
  const q = qs[i]!;
  const finish = (ok: boolean, text: string) => { setResult({ ok, text }); if (ok) setScore((s) => s + 1); if (i === ROUNDS - 1) record(score + (ok ? 1 : 0)); };
  const next = () => { setI(i + 1); setPicked([]); setResult(null); };
  return (
    <div className="stack" style={{ gap: 16 }}>
      <Progress round={i} score={score} />
      {q.kind === 'harmoni' ? (
        <>
          <p className="t-title">Warna dasar ★ <strong>{nameOf(q.base)}</strong>. Pilih warna <strong>{HARMONY[q.type].label.toLowerCase()}</strong>-nya ({q.answer.length} warna).</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'center' }}>
            <Wheel base={q.base} selected={picked} marked={result ? q.answer : []} label="Roda warna: pilih jawaban"
              onPick={(k) => { if (result || k === q.base) return; setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k])); }} />
            <div className="stack" style={{ gap: 8, flex: '1 1 220px' }}>
              <p className="t-body-sm muted">Dipilih: {picked.length ? picked.map((k) => nameOf(k)).join(', ') : '–'}</p>
              {!result ? <button type="button" className="btn btn-primary" disabled={!picked.length}
                onClick={() => { const ok = checkHarmony(q, picked); finish(ok, `${HARMONY[q.type].info} Jawabannya: ${q.answer.map((k) => nameOf(k)).join(' dan ')} (garis putus-putus).`); }}>Periksa</button> : null}
            </div>
          </div>
        </>
      ) : q.kind === 'campur' ? (
        <>
          <p className="t-title">Campuran <strong>{nameOf(q.a)}</strong> dan <strong>{nameOf(q.b)}</strong> dengan takaran sama menghasilkan…</p>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }} aria-hidden="true"><div style={{ width: 48, height: 48, borderRadius: 24, background: swatch(q.a) }} /> + <div style={{ width: 48, height: 48, borderRadius: 24, background: swatch(q.b) }} /></div>
          <div className="row" style={{ gap: 8 }}>{q.options.map((o) => <button key={o} type="button" className="btn btn-secondary" disabled={!!result}
            onClick={() => finish(o === q.answer, `${nameOf(q.a)} + ${nameOf(q.b)} = ${q.answer}.${q.answer.startsWith('Netral') ? ' Dua warna komplementer saling menetralkan.' : ''}`)}>{o}</button>)}</div>
        </>
      ) : (
        <>
          <p className="t-title">Warna <strong>{nameOf(q.index)}</strong> termasuk warna…</p>
          <div style={{ width: 72, height: 48, borderRadius: 8, background: swatch(q.index) }} aria-hidden="true" />
          <div className="row" style={{ gap: 8 }}>{q.options.map((o) => <button key={o} type="button" className="btn btn-secondary" disabled={!!result}
            onClick={() => finish(o === q.answer, 'Primer: merah, kuning, biru (tidak bisa dibuat dari campuran). Sekunder: campuran dua primer (jingga, hijau, ungu). Tersier: campuran primer dan sekunder di sebelahnya.')}>{o.charAt(0).toUpperCase() + o.slice(1)}</button>)}</div>
        </>
      )}
      {result ? <><Feedback ok={result.ok}>{result.text}</Feedback>
        <div><button type="button" className="btn btn-primary" onClick={next} autoFocus>{i === ROUNDS - 1 ? 'Lihat skor' : 'Soal berikutnya'}</button></div></> : null}
    </div>
  );
}

export function ColorLab() {
  const [tab, setTab] = useState<'jelajah' | 'tantangan'>('jelajah');
  return (
    <LabFrame lab="warna" goal="Mengenal warna primer, sekunder, tersier, campuran warna, dan harmoni warna pada roda warna."
      steps={['Di Jelajah, klik warna pada roda untuk menjadikannya warna dasar, lalu pilih jenis harmoni.', 'Coba campur dua warna di bagian Campur warna.', 'Di Tantangan, jawab 5 soal. Warna di roda juga bisa dipilih dengan tombol Tab lalu Enter.']}
      reflection={['Harmoni warna mana yang paling cocok untuk poster yang ingin terlihat ramai dan mencolok? Mengapa?', 'Pilih satu karya atau benda di sekitarmu: harmoni warna apa yang dipakai?']}>
      {({ level, record }) => (
        <div className="stack" style={{ gap: 16 }}>
          <div className="tabs" role="tablist" aria-label="Bagian Lab Warna">
            {(['jelajah', 'tantangan'] as const).map((t) => <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)}>{t === 'jelajah' ? 'Jelajah' : 'Tantangan'}</button>)}
          </div>
          {tab === 'jelajah' ? <Explore /> : <Challenge level={level} record={record} />}
          {tab === 'tantangan' ? <p className="t-body-sm muted">Jenis soal di jenjang ini: {level === 'sd' ? 'campur warna primer, jenis warna, ' : 'campur warna, '}harmoni {HARMONIES_FOR[level].map((h) => HARMONY[h].label.toLowerCase()).join(', ')}. Roda berisi {N} warna.</p> : null}
        </div>
      )}
    </LabFrame>
  );
}
