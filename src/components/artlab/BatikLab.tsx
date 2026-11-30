'use client';
import { useEffect, useRef, useState } from 'react';
import { CLOTH, DYES, PENCIL_VIEW, STEPS, WAX_VIEW, dye, lorod, type Step } from '@/lib/artlab/batik';
import { rgb } from '@/lib/artlab/paint';
import { LabFrame } from './LabFrame';
import { along, canvasPoint, disc, download } from './canvas';

const W = 480, H = 360;
type Tool = 'pensil' | 'canting' | 'tembok';
const TOOL: Record<Tool, { label: string; r: number }> = { pensil: { label: 'Pensil', r: 1.2 }, canting: { label: 'Canting (garis malam)', r: 2.2 }, tembok: { label: 'Kuas tembok (bidang malam)', r: 9 } };

function Studio() {
  const ref = useRef<HTMLCanvasElement>(null);
  const cloth = useRef(new Uint8ClampedArray(W * H * 4));
  const wax = useRef(new Uint8Array(W * H));
  const pencil = useRef(new Uint8Array(W * H));
  const last = useRef<{ x: number; y: number } | null>(null);
  const [step, setStep] = useState<Step>('nyorek');
  const [tool, setTool] = useState<Tool>('pensil');
  const [dyes, setDyes] = useState<string[]>([]);
  const [tick, setTick] = useState(0);

  const reset = () => {
    for (let i = 0; i < W * H; i++) { cloth.current.set([...CLOTH, 255], i * 4); }
    wax.current.fill(0); pencil.current.fill(0); setDyes([]); setStep('nyorek'); setTool('pensil'); setTick((t) => t + 1);
  };
  useEffect(reset, []);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const img = new ImageData(new Uint8ClampedArray(cloth.current), W, H);
    const d = img.data;
    for (let p = 0, i = 0; p < W * H; p++, i += 4) {
      if (wax.current[p]) { d[i] = (d[i]! + WAX_VIEW[0]) / 2; d[i + 1] = (d[i + 1]! + WAX_VIEW[1]) / 2; d[i + 2] = (d[i + 2]! + WAX_VIEW[2]) / 2; }
      else if (pencil.current[p]) { d[i] = PENCIL_VIEW[0]; d[i + 1] = PENCIL_VIEW[1]; d[i + 2] = PENCIL_VIEW[2]; }
    }
    c.getContext('2d')!.putImageData(img, 0, 0);
  }, [tick]);

  const paint = (p: { x: number; y: number }) => {
    const r = TOOL[tool].r, target = tool === 'pensil' ? pencil.current : wax.current;
    along(last.current ?? p, p, 1, (x, y) => disc(target, W, H, x, y, r));
    last.current = p; setTick((t) => t + 1);
  };
  const canDraw = step === 'nyorek' || step === 'nyanting';
  const go = (s: Step) => { setStep(s); setTool(s === 'nyorek' ? 'pensil' : 'canting'); };

  return (
    <div className="stack" style={{ gap: 16 }}>
      <ol className="row" style={{ gap: 8, listStyle: 'none', padding: 0 }} aria-label="Tahap membatik">
        {(Object.keys(STEPS) as Step[]).map((s) => <li key={s}><button type="button" className={`btn ${s === step ? 'btn-primary' : 'btn-secondary'}`} aria-current={s === step ? 'step' : undefined} onClick={() => go(s)}>{STEPS[s].title}</button></li>)}
      </ol>
      <p>{STEPS[step].info}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
        <canvas ref={ref} width={W} height={H} className="lab-canvas" style={{ maxWidth: 640, cursor: canDraw ? 'crosshair' : 'default' }}
          aria-label="Kain batik. Gambar dengan jari atau mouse."
          onPointerDown={(e) => { if (!canDraw) return; (e.target as Element).setPointerCapture(e.pointerId); last.current = null; paint(canvasPoint(ref.current!, e)); }}
          onPointerMove={(e) => { if (canDraw && e.buttons) paint(canvasPoint(ref.current!, e)); }}
          onPointerUp={() => { last.current = null; }} />
        <div className="stack" style={{ gap: 12, flex: '1 1 240px' }}>
          {step === 'nyanting' ? <div className="row" style={{ gap: 8 }} role="group" aria-label="Alat malam">
            {(['canting', 'tembok'] as Tool[]).map((t) => <button key={t} type="button" className={`btn ${t === tool ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={t === tool} onClick={() => setTool(t)}>{TOOL[t].label}</button>)}
          </div> : null}
          {step === 'nyelup' ? <div className="stack" style={{ gap: 8 }}>
            <p className="t-body-sm muted">Pilih pewarna untuk dicelup:</p>
            <div className="row" style={{ gap: 8 }}>{DYES.map((d) => <button key={d.id} type="button" className="btn btn-secondary" onClick={() => { dye(cloth.current, wax.current, d.c); setDyes((x) => [...x, d.name]); setTick((t) => t + 1); }}>
              <span aria-hidden="true" style={{ display: 'inline-block', width: 14, height: 14, borderRadius: 7, background: rgb(d.c), marginRight: 6 }} />{d.name}</button>)}</div>
            <p className="t-body-sm muted">Ingin dua warna? Celup warna muda dulu, kembali ke Nyanting untuk menutup bagian yang ingin tetap berwarna itu, lalu celup warna tua.</p>
          </div> : null}
          {step === 'nglorod' ? <button type="button" className="btn btn-primary" onClick={() => { lorod(wax.current); pencil.current.fill(0); setTick((t) => t + 1); }}>Lorod: lepaskan malam</button> : null}
          <p className="t-body-sm muted">Celupan: {dyes.length ? dyes.join(' → ') : 'belum ada'}</p>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={() => ref.current && download(ref.current, 'batik-rupa-edu.png')}>Unduh gambar</button>
            <button type="button" className="btn btn-secondary" onClick={reset}>Kain baru</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function BatikLab() {
  return (
    <LabFrame lab="batik" total={0} goal="Memahami proses batik tulis: nyorek, nyanting, nyelup, nglorod, dan prinsip tutup-celup (resist) untuk beberapa warna."
      steps={['Nyorek: gambar pola dengan pensil.', 'Nyanting: tutup garis pola dengan canting, atau bidang dengan kuas tembok.', 'Nyelup: pilih pewarna. Bagian bermalam tetap terang.', 'Untuk warna kedua: kembali ke Nyanting, tutup bagian berwarna yang ingin dipertahankan, lalu celup warna lebih tua.', 'Nglorod: lepaskan malam dan lihat motifnya. Unduh hasilnya untuk portofolio.']}
      reflection={['Mengapa warna muda dicelup lebih dulu daripada warna tua?', 'Apa yang terjadi pada bagian yang tertutup malam sejak awal sampai akhir?', 'Simulasi ini menyederhanakan proses. Apa saja yang berbeda dengan membatik sungguhan (suhu malam, retakan, waktu celup)?']}>
      {() => <Studio />}
    </LabFrame>
  );
}
