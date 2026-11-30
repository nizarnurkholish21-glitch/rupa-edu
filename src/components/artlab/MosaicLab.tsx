'use client';
import { useEffect, useRef, useState } from 'react';
import { mirrored } from '@/lib/artlab/symmetry';
import { LabFrame } from './LabFrame';
import { along, canvasPoint, download } from './canvas';

// Warna keping/tinta (isi karya siswa, bukan nilai desain).
const PALETTE = ['rgb(200 50 45)', 'rgb(235 150 40)', 'rgb(245 210 60)', 'rgb(90 150 70)', 'rgb(40 120 130)', 'rgb(40 70 150)', 'rgb(110 60 140)', 'rgb(130 80 50)', 'rgb(30 30 32)', 'rgb(245 243 236)'];
const MW = 24, MH = 18, T = 24, NAT = 3;

function Mosaic() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [cells, setCells] = useState<(string | null)[]>(() => Array(MW * MH).fill(null));
  const [color, setColor] = useState(PALETTE[0]!);
  const [fill, setFill] = useState(false);
  useEffect(() => {
    const x = ref.current?.getContext('2d'); if (!x) return;
    x.fillStyle = 'rgb(205 200 190)'; x.fillRect(0, 0, MW * T, MH * T); // nat semen
    cells.forEach((c, i) => {
      const px = (i % MW) * T, py = Math.floor(i / MW) * T;
      x.fillStyle = c ?? 'rgb(232 228 220)';
      x.fillRect(px + NAT / 2 + (c ? ((i * 7) % 3) - 1 : 0) * 0.5, py + NAT / 2, T - NAT, T - NAT);
    });
  }, [cells]);
  const flood = (start: number) => setCells((g) => {
    const from = g[start], n = [...g]; if (from === color) return g;
    const st = [start]; while (st.length) { const i = st.pop()!; if (n[i] !== from) continue; n[i] = color; const x = i % MW, y = Math.floor(i / MW);
      if (x > 0) st.push(i - 1); if (x < MW - 1) st.push(i + 1); if (y > 0) st.push(i - MW); if (y < MH - 1) st.push(i + MW); }
    return n;
  });
  const at = (e: React.PointerEvent) => { const p = canvasPoint(ref.current!, e); const cx = Math.floor(p.x / T), cy = Math.floor(p.y / T); return cx >= 0 && cy >= 0 && cx < MW && cy < MH ? cy * MW + cx : -1; };
  const put = (i: number) => { if (i < 0) return; if (fill) flood(i); else setCells((g) => (g[i] === color ? g : g.map((v, j) => (j === i ? color : v)))); };
  return (
    <div className="stack" style={{ gap: 12 }}>
      <p>Mozaik disusun dari kepingan (batu, keramik, kertas) dengan celah <em>nat</em> di antaranya. Rencanakan dulu bentuk utama, isi latar belakangnya, lalu tambahkan garis tepi dengan warna kontras.</p>
      <div className="row" style={{ gap: 6 }} role="group" aria-label="Warna keping">
        {PALETTE.map((c, k) => <button key={c} type="button" aria-label={`Warna ${k + 1}`} aria-pressed={c === color} onClick={() => setColor(c)} style={{ width: 32, height: 32, borderRadius: 6, background: c, border: c === color ? '3px solid var(--ink)' : '1px solid var(--line-strong)', cursor: 'pointer' }} />)}
        <label style={{ display: 'flex', gap: 6, alignItems: 'center', marginLeft: 8 }}><input type="checkbox" checked={fill} onChange={(e) => setFill(e.target.checked)} /> Isi bidang</label>
      </div>
      <canvas ref={ref} width={MW * T} height={MH * T} className="lab-canvas" aria-label="Bidang mozaik" style={{ cursor: 'crosshair' }}
        onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); put(at(e)); }}
        onPointerMove={(e) => { if (e.buttons && !fill) put(at(e)); }} />
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn btn-secondary" onClick={() => ref.current && download(ref.current, 'mozaik-rupa-edu.png')}>Unduh gambar</button>
        <button type="button" className="btn btn-secondary" onClick={() => setCells(Array(MW * MH).fill(null))}>Bidang baru</button>
      </div>
    </div>
  );
}

function Symmetry() {
  const ref = useRef<HTMLCanvasElement>(null);
  const S = 520;
  const [n, setN] = useState<1 | 2 | 4 | 8>(8);
  const [color, setColor] = useState(PALETTE[5]!);
  const [size, setSize] = useState(4);
  const [guides, setGuides] = useState(true);
  const last = useRef<{ x: number; y: number } | null>(null);
  const clear = () => { const x = ref.current?.getContext('2d'); if (x) { x.fillStyle = 'rgb(250 249 245)'; x.fillRect(0, 0, S, S); } };
  useEffect(clear, []);
  const stroke = (p: { x: number; y: number }) => {
    const x = ref.current!.getContext('2d')!; x.fillStyle = color;
    along(last.current ?? p, p, Math.max(1, size / 2), (px, py) => { for (const q of mirrored(px, py, S, S, n)) { x.beginPath(); x.arc(q.x, q.y, size, 0, Math.PI * 2); x.fill(); } });
    last.current = p;
  };
  return (
    <div className="stack" style={{ gap: 12 }}>
      <p>Gambar di satu bagian, cermin menyalin ke bagian lain. Simetri dipakai pada ragam hias, mandala, dan desain logo.</p>
      <div className="row" style={{ gap: 8, alignItems: 'center' }}>
        {([1, 2, 4, 8] as const).map((k) => <button key={k} type="button" className={`btn ${k === n ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={k === n} onClick={() => setN(k)}>{k === 1 ? 'Tanpa cermin' : k === 2 ? 'Cermin kiri-kanan' : `Memancar ${k}`}</button>)}
      </div>
      <div className="row" style={{ gap: 6, alignItems: 'center' }}>
        {PALETTE.map((c, k) => <button key={c} type="button" aria-label={`Tinta ${k + 1}`} aria-pressed={c === color} onClick={() => setColor(c)} style={{ width: 28, height: 28, borderRadius: 14, background: c, border: c === color ? '3px solid var(--ink)' : '1px solid var(--line-strong)', cursor: 'pointer' }} />)}
        <label className="t-body-sm" style={{ marginLeft: 8 }}>Tebal <input type="range" min={1} max={14} value={size} onChange={(e) => setSize(Number(e.target.value))} /></label>
        <label className="t-body-sm"><input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} /> Garis bantu</label>
      </div>
      <div style={{ position: 'relative', maxWidth: S }}>
        <canvas ref={ref} width={S} height={S} className="lab-canvas" style={{ cursor: 'crosshair', display: 'block' }} aria-label="Bidang gambar simetri"
          onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); last.current = null; stroke(canvasPoint(ref.current!, e)); }}
          onPointerMove={(e) => { if (e.buttons) stroke(canvasPoint(ref.current!, e)); }} onPointerUp={() => { last.current = null; }} />
        {guides && n > 1 ? <svg viewBox={`0 0 ${S} ${S}`} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} aria-hidden="true">
          {Array.from({ length: n === 2 ? 1 : n / 2 }, (_, i) => { const a = n === 2 ? Math.PI / 2 : (Math.PI * 2 * i) / n + Math.PI / 2; return <line key={i} x1={S / 2 - Math.cos(a) * S} y1={S / 2 - Math.sin(a) * S} x2={S / 2 + Math.cos(a) * S} y2={S / 2 + Math.sin(a) * S} stroke="var(--indigo)" strokeOpacity={0.3} strokeDasharray="4 6" />; })}
        </svg> : null}
      </div>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn btn-secondary" onClick={() => ref.current && download(ref.current, 'simetri-rupa-edu.png')}>Unduh gambar</button>
        <button type="button" className="btn btn-secondary" onClick={clear}>Bersihkan</button>
      </div>
    </div>
  );
}

export function MosaicLab() {
  const [tab, setTab] = useState<'mozaik' | 'simetri'>('mozaik');
  return (
    <LabFrame lab="mozaik" total={0} goal="Berlatih menyusun karya dari kepingan (mozaik) dan menggambar ragam hias simetris."
      steps={['Mozaik: pilih warna lalu klik/seret pada kotak. Centang "Isi bidang" untuk mengisi area sekaligus.', 'Simetri: pilih jumlah cermin, lalu gambar. Garis bantu menunjukkan sumbu simetri.', 'Unduh hasilnya dan simpan di Jejak Karya, atau jadikan rancangan sebelum membuat mozaik sungguhan dari kertas/kulit telur.']}
      reflection={['Bagaimana kamu memilih warna agar bentuk utama mozaik terlihat jelas dari jauh?', 'Ragam hias atau benda apa di sekitarmu yang memakai simetri memancar?']}>
      {() => (
        <div className="stack" style={{ gap: 16 }}>
          <div className="tabs" role="tablist">{(['mozaik', 'simetri'] as const).map((t) => <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)}>{t === 'mozaik' ? 'Mozaik' : 'Gambar simetri'}</button>)}</div>
          {tab === 'mozaik' ? <Mosaic /> : <Symmetry />}
        </div>
      )}
    </LabFrame>
  );
}
