'use client';
import { useEffect, useMemo, useState } from 'react';
import { ROUNDS, rng, type Level } from '@/lib/artlab/common';
import { PAINTS, deltaE, mixPaints, paintTarget, rgb, similarity } from '@/lib/artlab/paint';
import { Feedback, LabFrame, Progress, RoundEnd } from './LabFrame';

const PASS: Record<Level, number> = { sd: 80, smp: 85, sma: 90 };

function Game({ level, record }: { level: Level; record: (s: number) => void }) {
  const [seed, setSeed] = useState(1);
  useEffect(() => { setSeed(Math.floor(Math.random() * 1e9)); }, []);
  const qs = useMemo(() => { const r = rng(seed); return Array.from({ length: ROUNDS }, () => paintTarget(r, level)); }, [seed, level]);
  const [i, setI] = useState(0), [score, setScore] = useState(0);
  const [parts, setParts] = useState<number[]>(PAINTS.map(() => 0));
  const [checked, setChecked] = useState<{ ok: boolean; pct: number } | null>(null);
  if (i >= ROUNDS) return <RoundEnd score={score} total={ROUNDS} onAgain={() => { setSeed(seed + 1); setI(0); setScore(0); setParts(PAINTS.map(() => 0)); setChecked(null); }} />;
  const q = qs[i]!;
  const mix = mixPaints(parts);
  const pct = mix ? similarity(deltaE(mix, q.color)) : 0;
  const pool = level === 'sd' ? PAINTS.slice(0, 4) : PAINTS;
  return (
    <div className="stack" style={{ gap: 12 }}>
      <Progress round={i} score={score} />
      <p className="t-title">Racik cat sampai warnanya sama dengan contoh.</p>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <figure style={{ margin: 0 }}><div style={{ width: 160, height: 120, borderRadius: 8, background: rgb(q.color), border: '1px solid var(--line)' }} /><figcaption className="t-body-sm muted">Contoh</figcaption></figure>
        <figure style={{ margin: 0 }}><div style={{ width: 160, height: 120, borderRadius: 8, background: mix ? rgb(mix) : 'var(--surface-raised)', border: '1px solid var(--line)' }} /><figcaption className="t-body-sm muted">Racikanmu {mix ? `· mirip ${pct}%` : ''}</figcaption></figure>
      </div>
      <div className="row" style={{ gap: 12 }}>
        {pool.map((p, k) => (
          <div key={p.id} className="card" style={{ padding: 8, textAlign: 'center', minWidth: 110 }}>
            <div aria-hidden="true" style={{ width: 28, height: 28, borderRadius: 14, background: rgb(p.c), margin: '0 auto 4px', border: '1px solid var(--line)' }} />
            <p className="t-body-sm">{p.name}</p>
            <div style={{ display: 'flex', gap: 4, justifyContent: 'center', alignItems: 'center' }}>
              <button type="button" className="btn btn-secondary" aria-label={`Kurangi ${p.name}`} disabled={!!checked || parts[k] === 0} onClick={() => setParts(parts.map((v, j) => (j === k ? v - 1 : v)))}>−</button>
              <span aria-live="polite" style={{ minWidth: 16 }}>{parts[k]}</span>
              <button type="button" className="btn btn-secondary" aria-label={`Tambah ${p.name}`} disabled={!!checked || parts[k] === 8} onClick={() => setParts(parts.map((v, j) => (j === k ? v + 1 : v)))}>+</button>
            </div>
          </div>
        ))}
      </div>
      {!checked ? <div><button type="button" className="btn btn-primary" disabled={!mix} onClick={() => { const ok = pct >= PASS[level]; setChecked({ ok, pct }); if (ok) setScore(score + 1); if (i === ROUNDS - 1) record(score + (ok ? 1 : 0)); }}>Periksa</button></div> : <>
        <Feedback ok={checked.ok}>Kemiripan {checked.pct}% (batas {PASS[level]}%). Resep contoh: {q.parts.map((n, k) => (n ? `${n} ${PAINTS[k]!.name.toLowerCase()}` : null)).filter(Boolean).join(' + ')}. Yang penting perbandingannya: 1 : 2 sama dengan 2 : 4.</Feedback>
        <div><button type="button" className="btn btn-primary" autoFocus onClick={() => { setI(i + 1); setParts(PAINTS.map(() => 0)); setChecked(null); }}>{i === ROUNDS - 1 ? 'Lihat skor' : 'Soal berikutnya'}</button></div></>}
    </div>
  );
}

export function ColorMixLab() {
  return (
    <LabFrame lab="racik-warna" goal="Melatih kepekaan warna dengan meracik cat: menentukan warna dasar dan perbandingan takarannya, termasuk mencerahkan (tint) dengan putih dan menggelapkan (shade) dengan hitam."
      steps={['Amati warna contoh: condong ke warna apa? Terang atau gelap?', 'Tambah takaran cat dengan tombol +. Yang menentukan adalah perbandingannya.', 'Periksa. Kemiripan dihitung seperti mata manusia membedakan warna (ΔE).']}
      reflection={['Warna apa yang paling sulit kamu racik? Mengapa?', 'Coba racik warna yang sama dengan cat air atau cat poster sungguhan. Apakah hasilnya sama dengan di layar?']}>
      {({ level, record }) => <Game level={level} record={record} />}
    </LabFrame>
  );
}
