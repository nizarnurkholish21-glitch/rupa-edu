'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ROUNDS, rng, shuffle } from '@/lib/artlab/common';
import { DIRS, castOffset, isSorted, lightQuestion, sphereShade, valueScale, zone } from '@/lib/artlab/light';
import { Feedback, LabFrame, Progress, RoundEnd } from './LabFrame';

const ZONE_LABEL = { cahaya: 'Cahaya (paling terang)', terang: 'Terang', bayangan: 'Bayangan inti', pantulan: 'Pantulan (cahaya pantul)' } as const;
const ZONE_TONE = { cahaya: 245, terang: 185, bayangan: 95, pantulan: 130 } as const;

function Sphere({ deg, zones = false, size = 300 }: { deg: number; zones?: boolean; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const x = c.getContext('2d')!, W = c.width, H = c.height, R = W * 0.3, cx = W / 2, cy = H * 0.45;
    x.fillStyle = 'rgb(236 233 226)'; x.fillRect(0, 0, W, H);
    // bayangan jatuh di lantai
    const o = castOffset(deg, R * 0.9);
    x.fillStyle = 'rgb(150 146 140 / 0.7)'; x.beginPath(); x.ellipse(cx + o.dx, cy + R * 0.95 + o.dy, R * 1.05, R * 0.28, 0, 0, Math.PI * 2); x.fill();
    const img = x.getImageData(0, 0, W, H);
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
      const v = sphereShade((px - cx) / R, (py - cy) / R, deg);
      if (v === null) continue;
      const g = zones ? ZONE_TONE[zone(v)] : Math.round(30 + v * 215);
      const i = (py * W + px) * 4; img.data[i] = g; img.data[i + 1] = g; img.data[i + 2] = g; img.data[i + 3] = 255;
    }
    x.putImageData(img, 0, 0);
  }, [deg, zones]);
  return <canvas ref={ref} width={size} height={size} className="lab-canvas" style={{ maxWidth: size }} role="img" aria-label="Bola dengan gelap-terang dan bayangan jatuh" />;
}

function Explore() {
  const [deg, setDeg] = useState(135);
  const [zones, setZones] = useState(false);
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
      <Sphere deg={deg} zones={zones} />
      <div className="stack" style={{ gap: 12, flex: '1 1 260px' }}>
        <div className="field"><label htmlFor="arah">Arah sumber cahaya: {deg}° ({deg < 30 || deg > 330 ? 'kanan' : deg < 70 ? 'kanan atas' : deg < 110 ? 'atas' : deg < 160 ? 'kiri atas' : deg < 200 ? 'kiri' : 'bawah'})</label>
          <input id="arah" type="range" min={0} max={180} value={deg} onChange={(e) => setDeg(Number(e.target.value))} /></div>
        <label style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={zones} onChange={(e) => setZones(e.target.checked)} /> Tampilkan zona gelap-terang</label>
        {zones ? <ul className="list-plain t-body-sm">{(Object.keys(ZONE_LABEL) as (keyof typeof ZONE_LABEL)[]).map((z) => <li key={z}><span aria-hidden="true" style={{ display: 'inline-block', width: 14, height: 14, background: `rgb(${ZONE_TONE[z]} ${ZONE_TONE[z]} ${ZONE_TONE[z]})`, border: '1px solid var(--line)', marginRight: 6 }} />{ZONE_LABEL[z]}</li>)}
          <li>Bayangan jatuh: di lantai, berlawanan arah dengan cahaya.</li></ul> : null}
        <p className="t-body-sm">Saat menggambar bentuk, tentukan dulu arah cahaya. Bagian yang menghadap cahaya paling terang, bayangan inti berada di sisi seberang, dan tepi gelap sedikit lebih terang karena cahaya pantul dari lantai.</p>
      </div>
    </div>
  );
}

function ScaleSort() {
  const target = valueScale(7);
  const [order, setOrder] = useState<number[]>(target);
  useEffect(() => { setOrder(shuffle(rng(Math.floor(Math.random() * 1e9)), target)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [sel, setSel] = useState<number | null>(null);
  const ok = isSorted(order);
  return (
    <div className="stack" style={{ gap: 8 }}>
      <p className="t-title">Susun skala nada dari paling terang (kiri) ke paling gelap (kanan)</p>
      <p className="t-body-sm muted">Klik dua kotak untuk menukar posisinya. Latihan ini melatih mata membedakan tingkat gelap-terang sebelum mengarsir.</p>
      <div style={{ display: 'flex', gap: 4 }} role="group" aria-label="Skala nada">
        {order.map((v, i) => <button key={i} type="button" aria-label={`Kotak ${i + 1}, kecerahan ${v} persen`} aria-pressed={sel === i}
          onClick={() => { if (sel === null) setSel(i); else { const n = [...order]; [n[sel], n[i]] = [n[i]!, n[sel]!]; setOrder(n); setSel(null); } }}
          style={{ flex: 1, height: 64, background: `hsl(0 0% ${v}%)`, border: sel === i ? '3px solid var(--terakota)' : '1px solid var(--line-strong)', borderRadius: 4, cursor: 'pointer' }} />)}
      </div>
      {ok ? <Feedback ok>Urutan tepat dari terang ke gelap. Coba buat skala nada yang sama dengan pensil 2B di kertas.</Feedback> : null}
    </div>
  );
}

function Challenge({ record }: { record: (s: number) => void }) {
  const [seed, setSeed] = useState(1);
  useEffect(() => { setSeed(Math.floor(Math.random() * 1e9)); }, []);
  const qs = useMemo(() => { const r = rng(seed); return Array.from({ length: ROUNDS }, () => lightQuestion(r)); }, [seed]);
  const [i, setI] = useState(0), [score, setScore] = useState(0), [picked, setPicked] = useState<number | null>(null);
  if (i >= ROUNDS) return <RoundEnd score={score} total={ROUNDS} onAgain={() => { setSeed(seed + 1); setI(0); setScore(0); setPicked(null); }} />;
  const q = qs[i]!;
  const label = (d: number) => DIRS.find((x) => x.deg === d)!.label;
  return (
    <div className="stack" style={{ gap: 12 }}>
      <Progress round={i} score={score} />
      <p className="t-title">Dari mana arah cahaya pada bola ini?</p>
      <Sphere deg={q.answer} size={240} />
      <div className="row" style={{ gap: 8 }}>{q.options.map((o) => <button key={o} type="button" className={`btn ${picked === o ? 'btn-primary' : 'btn-secondary'}`} disabled={picked !== null}
        onClick={() => { setPicked(o); const ok = o === q.answer; if (ok) setScore(score + 1); if (i === ROUNDS - 1) record(score + (ok ? 1 : 0)); }}>{label(o)}</button>)}</div>
      {picked !== null ? <><Feedback ok={picked === q.answer}>Cahaya dari {label(q.answer).toLowerCase()}: bagian paling terang menghadap ke sana, dan bayangan jatuh ke arah sebaliknya.</Feedback>
        <div><button type="button" className="btn btn-primary" autoFocus onClick={() => { setI(i + 1); setPicked(null); }}>{i === ROUNDS - 1 ? 'Lihat skor' : 'Soal berikutnya'}</button></div></> : null}
    </div>
  );
}

export function LightLab() {
  const [tab, setTab] = useState<'jelajah' | 'skala' | 'tantangan'>('jelajah');
  return (
    <LabFrame lab="gelap-terang" goal="Memahami gelap-terang (value): skala nada, arah cahaya, bayangan inti, cahaya pantul, dan bayangan jatuh pada gambar bentuk."
      steps={['Jelajah: geser arah cahaya dan amati bola. Nyalakan zona untuk melihat pembagian gelap-terang.', 'Skala nada: susun tujuh kotak dari terang ke gelap.', 'Tantangan: tebak arah cahaya dari gelap-terang bola.', 'Praktik: susun bola atau buah di meja, beri lampu dari samping, lalu gambar dengan arsiran.']}
      reflection={['Di mana letak bayangan inti dan cahaya pantul pada benda yang kamu gambar?', 'Apa bedanya gambar yang hanya memakai garis dengan gambar yang memakai gelap-terang?']}>
      {({ record }) => (
        <div className="stack" style={{ gap: 16 }}>
          <div className="tabs" role="tablist">{(['jelajah', 'skala', 'tantangan'] as const).map((t) => <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)}>{t === 'jelajah' ? 'Jelajah' : t === 'skala' ? 'Skala nada' : 'Tantangan'}</button>)}</div>
          {tab === 'jelajah' ? <Explore /> : tab === 'skala' ? <ScaleSort /> : <Challenge record={record} />}
        </div>
      )}
    </LabFrame>
  );
}
