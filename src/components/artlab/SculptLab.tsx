'use client';
import { useState } from 'react';
import { block, drawOrder, key, rotate, silhouette, type Vox } from '@/lib/artlab/sculpt';
import { Feedback, LabFrame } from './LabFrame';

const N = 6, A = 26;
const TARGETS: { name: string; rows: string[] }[] = [
  { name: 'Tangga', rows: ['X.....', 'XX....', 'XXX...', 'XXXX..', 'XXXXX.', 'XXXXXX'] },
  { name: 'Huruf T', rows: ['XXXXXX', 'XXXXXX', '..XX..', '..XX..', '..XX..', '..XX..'] },
  { name: 'Gapura', rows: ['XXXXXX', 'XXXXXX', 'XX..XX', 'XX..XX', 'XX..XX', 'XX..XX'] },
];
const targetGrid = (rows: string[]) => rows.flatMap((r) => r.split('').map((c) => c === 'X'));

function Iso({ v, mode, onChange }: { v: Vox; mode: 'pahat' | 'butsir'; onChange: (v: Vox) => void }) {
  const P = (x: number, y: number, z: number) => [200 + (x - z) * A * 0.87, 250 + (x + z) * A * 0.5 - y * A] as const;
  const poly = (pts: (readonly [number, number])[]) => pts.map((p) => p.join(',')).join(' ');
  const act = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    const n = new Set(v);
    if (mode === 'pahat') { if (n.size > 1) n.delete(key(x, y, z)); }
    else { const [a, b, c] = [x + nx, y + ny, z + nz]; if (a >= 0 && b >= 0 && c >= 0 && a < N && b < N + 2 && c < N) n.add(key(a, b, c)); }
    onChange(n);
  };
  return (
    <svg viewBox="0 0 400 420" className="lab-canvas" style={{ maxWidth: 460 }} aria-label="Patung dari kubus, tampak isometrik">
      <polygon points={poly([P(0, 0, 0), P(N, 0, 0), P(N, 0, N), P(0, 0, N)])} fill="var(--surface-sunken)" />
      {drawOrder(v).map(([x, y, z]) => {
        const top = [P(x, y + 1, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)];
        const right = [P(x + 1, y, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z + 1), P(x + 1, y, z + 1)];
        const left = [P(x, y, z + 1), P(x + 1, y, z + 1), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)];
        return <g key={key(x, y, z)} style={{ cursor: 'pointer' }} stroke="var(--ink)" strokeOpacity={0.4} strokeWidth={0.8}>
          <polygon points={poly(top)} fill="rgb(222 200 160)" onClick={() => act(x, y, z, 0, 1, 0)} />
          <polygon points={poly(right)} fill="rgb(185 155 110)" onClick={() => act(x, y, z, 1, 0, 0)} />
          <polygon points={poly(left)} fill="rgb(160 130 90)" onClick={() => act(x, y, z, 0, 0, 1)} />
        </g>;
      })}
    </svg>
  );
}

function Studio({ record }: { record: (s: number) => void }) {
  const [v, setV] = useState<Vox>(() => block(N));
  const [mode, setMode] = useState<'pahat' | 'butsir'>('pahat');
  const [t, setT] = useState(0);
  const [done, setDone] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const target = TARGETS[t]!;
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className={`btn ${mode === 'pahat' ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={mode === 'pahat'} onClick={() => setMode('pahat')}>Pahat (buang, subtraktif)</button>
        <button type="button" className={`btn ${mode === 'butsir' ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={mode === 'butsir'} onClick={() => setMode('butsir')}>Butsir (tambah, aditif)</button>
        <button type="button" className="btn btn-secondary" onClick={() => setV(rotate(v, N))}>Putar 90° ↻</button>
        <button type="button" className="btn btn-secondary" onClick={() => { setV(block(N)); setMsg(null); }}>Balok baru</button>
        <button type="button" className="btn btn-secondary" onClick={() => { setV(new Set([key(2, 0, 2)])); setMsg(null); }}>Mulai dari satu kubus</button>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
        <Iso v={v} mode={mode} onChange={(n) => { setV(n); setMsg(null); }} />
        <div className="stack card" style={{ gap: 8, flex: '1 1 240px' }}>
          <p className="t-title">Tantangan: siluet tampak depan</p>
          <div className="row" style={{ gap: 6 }}>{TARGETS.map((x, k) => <button key={x.name} type="button" className={`btn ${k === t ? 'btn-primary' : 'btn-secondary'}`} onClick={() => { setT(k); setMsg(null); }}>{x.name}{done.includes(x.name) ? ' ✓' : ''}</button>)}</div>
          <svg viewBox={`0 0 ${N * 12} ${N * 12}`} width={120} aria-label={`Siluet ${target.name}`} style={{ background: 'var(--surface-sunken)' }}>
            {targetGrid(target.rows).map((on, i) => (on ? <rect key={i} x={(i % N) * 12} y={Math.floor(i / N) * 12} width={12} height={12} fill="var(--ink)" /> : null))}
          </svg>
          <p className="t-body-sm muted">Pahat balok sampai, bila dilihat lurus dari depan (sisi kiri gambar), bentuknya seperti siluet di atas. Putar patung untuk memeriksa dari sisi lain.</p>
          <button type="button" className="btn btn-primary" onClick={() => {
            const sil = silhouette(v, N), tg = targetGrid(target.rows).map((_, i) => targetGrid(target.rows)[(N - 1 - Math.floor(i / N)) * N + (i % N)]!); // y=0 di bawah
            const ok = sil.every((s, i) => s === tg[i]);
            setMsg({ ok, text: ok ? `Siluet depan sudah berbentuk ${target.name}.` : 'Siluet depan belum sama. Ingat: satu kubus saja di baris itu sudah membuat bagian itu tampak terisi.' });
            if (ok && !done.includes(target.name)) { const n = [...done, target.name]; setDone(n); record(n.length); }
          }}>Periksa tampak depan</button>
          {msg ? <Feedback ok={msg.ok}>{msg.text}</Feedback> : null}
        </div>
      </div>
    </div>
  );
}

export function SculptLab() {
  return (
    <LabFrame lab="patung" total={3} goal="Memahami patung sebagai karya tiga dimensi yang dilihat dari segala arah, serta beda teknik pahat (subtraktif) dan butsir/modeling (aditif)."
      steps={['Mode Pahat: klik kubus untuk membuangnya (seperti memahat kayu atau batu).', 'Mode Butsir: klik sisi kubus untuk menambah kubus baru (seperti menempel tanah liat).', 'Putar patung untuk melihatnya dari sisi lain. Patung yang baik menarik dari semua sisi.', 'Tantangan: pahat balok sampai siluet tampak depannya sesuai contoh.']}
      reflection={['Mengapa pematung kayu harus merencanakan bentuk sebelum memahat, sedangkan pematung tanah liat bisa menambah lagi?', 'Patung apa di daerahmu? Dari bahan apa dan dengan teknik apa?']}>
      {({ record }) => <Studio record={record} />}
    </LabFrame>
  );
}
