'use client';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Level } from '@/lib/artlab/common';
import { CH, CW, TASKS, TASKS_FOR, THIRDS, centroid, gradeComposition, startShapes, type Shape, type Task, type Tone } from '@/lib/artlab/composition';
import { LabFrame, svgPoint } from './LabFrame';

const FILL: Record<Tone, string> = { gelap: 'var(--ink)', terang: 'var(--line-strong)', aksen: 'var(--terakota)' };
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function ShapeEl({ s }: { s: Shape }) {
  const h = s.size / 2;
  if (s.kind === 'lingkaran') return <circle cx={s.x} cy={s.y} r={h} fill={FILL[s.tone]} />;
  if (s.kind === 'persegi') return <rect x={s.x - h} y={s.y - h} width={s.size} height={s.size} fill={FILL[s.tone]} />;
  return <polygon points={`${s.x},${s.y - h} ${s.x + h},${s.y + h} ${s.x - h},${s.y + h}`} fill={FILL[s.tone]} />;
}

function Board({ task, level, onDone }: { task: Task; level: Level; onDone: () => void }) {
  const [shapes, setShapes] = useState<Shape[]>(() => startShapes(task));
  const [guides, setGuides] = useState({ thirds: task === 'sepertiga' && level === 'sd', center: task === 'seimbang', weight: level === 'sd' });
  const [fb, setFb] = useState<{ ok: boolean; msg: string } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const move = (id: string, x: number, y: number) => { setFb(null); setShapes((ss) => ss.map((s) => (s.id === id ? { ...s, x: clamp(x, s.size / 2, CW - s.size / 2), y: clamp(y, s.size / 2, CH - s.size / 2) } : s))); };
  const down = (s: Shape) => (e: PointerEvent) => { if (!svg.current) return; const p = svgPoint(svg.current, e.clientX, e.clientY); drag.current = { id: s.id, dx: s.x - p.x, dy: s.y - p.y }; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); };
  const key = (s: Shape) => (e: KeyboardEvent) => {
    const st = e.shiftKey ? 30 : 6;
    const d = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
    if (d) { e.preventDefault(); move(s.id, s.x + d[0]!, s.y + d[1]!); }
  };
  const c = centroid(shapes);
  const check = () => { const r = gradeComposition(task, level, shapes); setFb(r); if (r.ok) onDone(); };
  return (
    <div className="stack" style={{ gap: 12 }}>
      <p className="t-title">{TASKS[task].goal}</p>
      <p className="t-body-sm muted">{TASKS[task].info} Seret bentuk dengan jari/mouse, atau pilih dengan Tab lalu geser dengan tombol panah.</p>
      <div className="row" style={{ gap: 16 }} role="group" aria-label="Garis bantu">
        {([['thirds', 'Garis sepertiga'], ['center', 'Garis tengah'], ['weight', 'Titik berat']] as const).map(([k, l]) => (
          <label key={k} style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={guides[k]} onChange={(e) => setGuides({ ...guides, [k]: e.target.checked })} />{l}</label>
        ))}
      </div>
      <svg ref={svg} viewBox={`0 0 ${CW} ${CH}`} className="lab-canvas" aria-label="Bidang komposisi"
        onPointerMove={(e) => { if (drag.current && svg.current) { const p = svgPoint(svg.current, e.clientX, e.clientY); move(drag.current.id, p.x + drag.current.dx, p.y + drag.current.dy); } }}
        onPointerUp={() => { drag.current = null; }}>
        {guides.thirds ? <g stroke="var(--indigo)" strokeDasharray="6 5">
          {[1, 2].map((k) => <line key={`v${k}`} x1={(CW * k) / 3} x2={(CW * k) / 3} y1={0} y2={CH} />)}
          {[1, 2].map((k) => <line key={`h${k}`} y1={(CH * k) / 3} y2={(CH * k) / 3} x1={0} x2={CW} />)}
          {THIRDS.map((t, k) => <circle key={k} cx={t.x} cy={t.y} r={5} fill="var(--indigo)" stroke="none" />)}
        </g> : null}
        {guides.center ? <line x1={CW / 2} x2={CW / 2} y1={0} y2={CH} stroke="var(--daun)" strokeWidth={2} strokeDasharray="2 6" /> : null}
        {shapes.map((s) => (
          <g key={s.id} tabIndex={0} role="button" aria-label={`${s.kind} ${s.tone}, ukuran ${s.size}`} onPointerDown={down(s)} onKeyDown={key(s)} style={{ cursor: 'grab' }}>
            <ShapeEl s={s} />
          </g>
        ))}
        {guides.weight ? <g aria-hidden="true"><line x1={c.x - 10} x2={c.x + 10} y1={c.y} y2={c.y} stroke="var(--kunyit)" strokeWidth={4} /><line y1={c.y - 10} y2={c.y + 10} x1={c.x} x2={c.x} stroke="var(--kunyit)" strokeWidth={4} /></g> : null}
      </svg>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn btn-primary" onClick={check}>Periksa</button>
        <button type="button" className="btn btn-secondary" onClick={() => { setShapes(startShapes(task)); setFb(null); }}>Atur ulang bentuk</button>
      </div>
      {fb ? <div className={`notice${fb.ok ? '' : ' notice-danger'}`} role="status"><strong>{fb.ok ? 'Berhasil!' : 'Belum.'}</strong>{fb.msg}</div> : null}
      <p className="t-body-sm muted">Bobot visual: bentuk lebih besar, lebih gelap, atau berwarna aksen terasa lebih berat. Tanda + kuning adalah titik berat seluruh bidang.</p>
    </div>
  );
}

export function CompositionLab() {
  return (
    <LabFrame lab="komposisi" total={{ sd: TASKS_FOR.sd.length, smp: TASKS_FOR.smp.length, sma: TASKS_FOR.sma.length }} goal="Menerapkan prinsip keseimbangan, penekanan (titik sepertiga), dan irama dalam menyusun bidang."
      steps={['Pilih tugas di atas bidang.', 'Seret bentuk sampai menurutmu sudah tepat. Garis bantu boleh dinyalakan atau dimatikan.', 'Tekan Periksa. Kalau belum tepat, baca petunjuknya lalu perbaiki.']}
      reflection={['Mengapa bentuk besar perlu lebih dekat ke tengah agar bidang seimbang?', 'Temukan satu poster atau foto: di mana pusat perhatiannya diletakkan?']}>
      {({ level, record }) => <Tasks level={level} record={record} />}
    </LabFrame>
  );
}

function Tasks({ level, record }: { level: Level; record: (s: number) => void }) {
  const list = TASKS_FOR[level];
  const [task, setTask] = useState<Task>(list[0]!);
  const [done, setDone] = useState<Task[]>([]);
  const markDone = (t: Task) => setDone((d) => { if (d.includes(t)) return d; const n = [...d, t]; record(n.length); return n; });
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="tabs" role="tablist" aria-label="Tugas komposisi">
        {list.map((t) => <button key={t} role="tab" type="button" aria-selected={task === t} onClick={() => setTask(t)}>{TASKS[t].title}{done.includes(t) ? ' ✓' : ''}</button>)}
      </div>
      <p className="t-body-sm muted" aria-live="polite">Tugas selesai: {done.length} dari {list.length}{done.length === list.length ? '. Semua tugas jenjang ini selesai!' : ''}</p>
      <Board key={task} task={task} level={level} onDone={() => markDone(task)} />
    </div>
  );
}
