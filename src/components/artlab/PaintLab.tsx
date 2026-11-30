'use client';
import { useEffect, useRef, useState } from 'react';
import { PAINTS, mixPaints, rgb, type RGB } from '@/lib/artlab/paint';
import { LabFrame } from './LabFrame';
import { along, canvasPoint, download } from './canvas';

const W = 640, H = 440;
type Tech = 'plakat' | 'aquarel' | 'pointilis' | 'kering';
const TECH: Record<Tech, { label: string; info: string }> = {
  plakat: { label: 'Plakat', info: 'Cat kental dan menutup (opak). Warna di bawahnya tertutup.' },
  aquarel: { label: 'Aquarel', info: 'Cat encer dan transparan. Warna menumpuk berlapis; mulailah dari warna muda.' },
  pointilis: { label: 'Pointilis', info: 'Titik-titik warna. Dari jauh mata mencampur warnanya.' },
  kering: { label: 'Sapuan kering', info: 'Kuas sedikit cat, menghasilkan tekstur kasar.' },
};

function Studio() {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [parts, setParts] = useState<number[]>([1, 1, 0, 0, 0]);
  const [tech, setTech] = useState<Tech>('plakat');
  const [size, setSize] = useState(12);
  const [swatches, setSwatches] = useState<RGB[]>([]);
  const [cur, setCur] = useState<RGB>(mixPaints([1, 1, 0, 0, 0])!);
  const clear = () => { const x = ref.current?.getContext('2d'); if (x) { x.fillStyle = 'rgb(250 248 242)'; x.fillRect(0, 0, W, H); } };
  useEffect(clear, []);
  const dab = (x: CanvasRenderingContext2D, px: number, py: number) => {
    const c = `rgb(${cur.map(Math.round).join(' ')}`;
    if (tech === 'plakat') { x.fillStyle = `${c})`; x.beginPath(); x.arc(px, py, size, 0, Math.PI * 2); x.fill(); }
    else if (tech === 'aquarel') { x.globalCompositeOperation = 'multiply'; x.fillStyle = `${c} / 0.06)`; x.beginPath(); x.arc(px, py, size * 1.3, 0, Math.PI * 2); x.fill(); x.globalCompositeOperation = 'source-over'; }
    else if (tech === 'pointilis') { x.fillStyle = `${c})`; x.beginPath(); x.arc(px + (Math.random() - 0.5) * size * 2, py + (Math.random() - 0.5) * size * 2, Math.max(2, size / 4), 0, Math.PI * 2); x.fill(); }
    else { x.fillStyle = `${c} / 0.8)`; for (let k = 0; k < 6; k++) x.fillRect(px + (Math.random() - 0.5) * size * 2, py + (Math.random() - 0.5) * size * 0.6, 2, 2); }
  };
  const stroke = (p: { x: number; y: number }) => { const x = ref.current!.getContext('2d')!; along(last.current ?? p, p, tech === 'pointilis' ? size : Math.max(1, size / 3), (a, b) => dab(x, a, b)); last.current = p; };
  const mixed = mixPaints(parts);
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="row" style={{ gap: 8 }} role="group" aria-label="Teknik">{(Object.keys(TECH) as Tech[]).map((t) => <button key={t} type="button" className={`btn ${t === tech ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={t === tech} onClick={() => setTech(t)}>{TECH[t].label}</button>)}</div>
      <p className="t-body-sm">{TECH[tech].info}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
        <canvas ref={ref} width={W} height={H} className="lab-canvas" style={{ cursor: 'crosshair' }} aria-label="Kanvas lukis"
          onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); last.current = null; stroke(canvasPoint(ref.current!, e)); }}
          onPointerMove={(e) => { if (e.buttons) stroke(canvasPoint(ref.current!, e)); }} onPointerUp={() => { last.current = null; }} />
        <div className="stack card" style={{ gap: 8, flex: '1 1 220px' }}>
          <p className="t-title">Palet</p>
          {PAINTS.map((p, k) => <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span aria-hidden="true" style={{ width: 18, height: 18, borderRadius: 9, background: rgb(p.c), border: '1px solid var(--line)' }} /><span style={{ flex: 1 }}>{p.name}</span>
            <button type="button" className="btn btn-secondary" aria-label={`Kurangi ${p.name}`} onClick={() => setParts(parts.map((v, j) => (j === k ? Math.max(0, v - 1) : v)))}>−</button><span>{parts[k]}</span>
            <button type="button" className="btn btn-secondary" aria-label={`Tambah ${p.name}`} onClick={() => setParts(parts.map((v, j) => (j === k ? Math.min(9, v + 1) : v)))}>+</button></div>)}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><div style={{ width: 48, height: 32, borderRadius: 6, background: mixed ? rgb(mixed) : 'transparent', border: '1px solid var(--line)' }} />
            <button type="button" className="btn btn-primary" disabled={!mixed} onClick={() => { if (mixed) { setCur(mixed); setSwatches([mixed, ...swatches].slice(0, 10)); } }}>Pakai campuran ini</button></div>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }} role="group" aria-label="Warna yang pernah dicampur">{swatches.map((s, k) => <button key={k} type="button" aria-label={`Warna campuran ${k + 1}`} onClick={() => setCur(s)} style={{ width: 24, height: 24, borderRadius: 4, background: rgb(s), border: s === cur ? '3px solid var(--ink)' : '1px solid var(--line)' }} />)}</div>
          <div className="field"><label htmlFor="uk">Ukuran kuas: {size}</label><input id="uk" type="range" min={2} max={40} value={size} onChange={(e) => setSize(Number(e.target.value))} /></div>
          <div className="row" style={{ gap: 8 }}><button type="button" className="btn btn-secondary" onClick={() => ref.current && download(ref.current, 'lukisan-rupa-edu.png')}>Unduh</button><button type="button" className="btn btn-secondary" onClick={clear}>Kanvas baru</button></div>
        </div>
      </div>
    </div>
  );
}

export function PaintLab() {
  return (
    <LabFrame lab="lukis" total={0} goal="Berlatih melukis: mencampur warna di palet dan mencoba teknik plakat, aquarel, pointilis, serta sapuan kering."
      steps={['Atur takaran cat di palet lalu tekan "Pakai campuran ini".', 'Pilih teknik dan ukuran kuas, lalu lukis di kanvas.', 'Coba lukis pemandangan sederhana: langit (aquarel), gunung (plakat), pepohonan (pointilis).']}
      reflection={['Apa beda hasil teknik aquarel dan plakat?', 'Warna apa yang kamu campur untuk membuat warna kulit, langit senja, atau daun di bawah bayangan?']}>
      {() => <Studio />}
    </LabFrame>
  );
}
