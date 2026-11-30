'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LEVEL_LABEL, rng, shuffle, type Level } from '@/lib/artlab/common';
import { PRINT_LETTERS, printOf, printScore, type Grid } from '@/lib/artlab/print';
import { Feedback, LabFrame } from './LabFrame';
import { canvasPoint } from './canvas';

const GW = 40, GH = 30, CELL = 12;
const PASS: Record<Level, number> = { sd: 0.45, smp: 0.55, sma: 0.65 };

function letterGrid(ch: string): Grid {
  const c = document.createElement('canvas'); c.width = GW; c.height = GH;
  const x = c.getContext('2d')!; x.fillStyle = 'black'; x.font = `bold ${GH - 4}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(ch, GW / 2, GH / 2 + 1);
  const d = x.getImageData(0, 0, GW, GH).data;
  return Array.from({ length: GW * GH }, (_, i) => d[i * 4 + 3]! > 100);
}

function GridView({ cells, ink, label, onPaint }: { cells: Grid; ink: (v: boolean) => string; label: string; onPaint?: (i: number, erase: boolean) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<number | null>(null);
  // Isi sel di antara dua titik gerak agar goresan tidak putus-putus.
  const line = (from: number, to: number, rub: boolean) => {
    const x0 = from % GW, y0 = Math.floor(from / GW), x1 = to % GW, y1 = Math.floor(to / GW), n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let k = 1; k <= n; k++) onPaint!(Math.round(y0 + ((y1 - y0) * k) / n) * GW + Math.round(x0 + ((x1 - x0) * k) / n), rub);
  };
  useEffect(() => {
    const x = ref.current?.getContext('2d'); if (!x) return;
    cells.forEach((v, i) => { x.fillStyle = ink(v); x.fillRect((i % GW) * CELL, Math.floor(i / GW) * CELL, CELL, CELL); });
  }, [cells, ink]);
  const at = (e: React.PointerEvent) => { const p = canvasPoint(ref.current!, e); const cx = Math.floor(p.x / CELL), cy = Math.floor(p.y / CELL); return cx >= 0 && cy >= 0 && cx < GW && cy < GH ? cy * GW + cx : -1; };
  return <canvas ref={ref} width={GW * CELL} height={GH * CELL} className="lab-canvas" style={{ maxWidth: 480, cursor: onPaint ? 'crosshair' : 'default' }} aria-label={label}
    onPointerDown={(e) => { if (!onPaint) return; (e.target as Element).setPointerCapture(e.pointerId); const i = at(e); last.current = i >= 0 ? i : null; if (i >= 0) onPaint(i, e.button === 2 || e.shiftKey); }}
    onPointerMove={(e) => { if (onPaint && e.buttons) { const i = at(e); if (i >= 0 && i !== last.current) { if (last.current !== null) line(last.current, i, e.shiftKey); else onPaint(i, e.shiftKey); last.current = i; } } }}
    onPointerUp={() => { last.current = null; }}
    onContextMenu={(e) => e.preventDefault()} />;
}

function Block({ level, record }: { level: Level; record: (s: number) => void }) {
  const [mode, setMode] = useState<'bebas' | 'tantangan'>('tantangan');
  const [carved, setCarved] = useState<Grid>(() => Array(GW * GH).fill(false));
  const [brush, setBrush] = useState(1);
  const [erase, setErase] = useState(false);
  const [printed, setPrinted] = useState(false);
  const [letters, setLetters] = useState<string[]>(['F', 'R', 'J']);
  useEffect(() => { setLetters(shuffle(rng(Math.floor(Math.random() * 1e9)), PRINT_LETTERS).slice(0, 3)); }, []);
  const [li, setLi] = useState(0);
  const [score, setScore] = useState(0);
  const [res, setRes] = useState<{ ok: boolean; pct: number } | null>(null);
  const target = useMemo(() => (typeof document === 'undefined' ? [] : letterGrid(letters[li] ?? 'F')), [letters, li]);
  const paint = (i: number, rub: boolean) => {
    const x0 = i % GW, y0 = Math.floor(i / GW), r = brush - 1;
    setCarved((g) => { const n = [...g]; for (let y = y0 - r; y <= y0 + r; y++) for (let x = x0 - r; x <= x0 + r; x++) if (x >= 0 && y >= 0 && x < GW && y < GH) n[y * GW + x] = !(rub || erase); return n; });
    setPrinted(false); setRes(null);
  };
  const ink = useMemo(() => (v: boolean) => (v ? 'rgb(222 196 150)' : 'rgb(70 45 30)'), []);
  const paper = useMemo(() => (v: boolean) => (v ? 'rgb(25 25 28)' : 'rgb(248 246 240)'), []);
  const done = li >= letters.length;
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="tabs" role="tablist">{(['tantangan', 'bebas'] as const).map((m) => <button key={m} role="tab" type="button" aria-selected={mode === m} onClick={() => setMode(m)}>{m === 'tantangan' ? 'Tantangan huruf' : 'Cukil bebas'}</button>)}</div>
      {mode === 'tantangan' ? (done ? <div className="notice" role="status"><strong>Skor: {score} / {letters.length}</strong>Kamu sudah merasakan kenapa pencukil harus berpikir terbalik.
          <div style={{ marginTop: 8 }}><button className="btn btn-primary" type="button" onClick={() => { setLi(0); setScore(0); setCarved(Array(GW * GH).fill(false)); }}>Main lagi</button></div></div>
        : <p className="t-title">Cukil papan sehingga <strong>hasil cetaknya</strong> menampilkan huruf <span style={{ fontSize: 28 }}>{letters[li]}</span> putih yang terbaca benar (huruf {li + 1} dari {letters.length}).</p>) : <p>Cukil bebas: buat gambar, lalu cetak. Ingat: bagian yang dicukil menjadi putih, dan hasilnya terbalik kiri-kanan.</p>}
      <div className="row" style={{ gap: 8, alignItems: 'center' }}>
        <button type="button" className={`btn ${!erase ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={!erase} onClick={() => setErase(false)}>Pisau cukil</button>
        <button type="button" className={`btn ${erase ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={erase} onClick={() => setErase(true)}>Tambal</button>
        <label className="t-body-sm">Ukuran mata pisau <select value={brush} onChange={(e) => setBrush(Number(e.target.value))}><option value={1}>Halus</option><option value={2}>Sedang</option><option value={3}>Lebar</option></select></label>
        <button type="button" className="btn btn-secondary" onClick={() => { setCarved(Array(GW * GH).fill(false)); setPrinted(false); setRes(null); }}>Papan baru</button>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24 }}>
        <figure style={{ margin: 0 }}><GridView cells={carved} ink={ink} label="Papan cukil" onPaint={paint} /><figcaption className="t-body-sm muted">Papan (tampak dari atas)</figcaption></figure>
        {printed ? <figure style={{ margin: 0 }}><GridView cells={printOf(carved, GW)} ink={paper} label="Hasil cetak" /><figcaption className="t-body-sm muted">Hasil cetak di kertas</figcaption></figure> : null}
      </div>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn btn-primary" onClick={() => {
          setPrinted(true);
          if (mode === 'tantangan' && !done) { const sc = printScore(carved, target, GW); const ok = sc >= PASS[level]; setRes({ ok, pct: Math.round(sc * 100) }); }
        }}>Tinta dan cetak</button>
        {res && mode === 'tantangan' && !done ? <button type="button" className="btn btn-secondary" onClick={() => { const n = score + (res.ok ? 1 : 0); setScore(n); if (li === letters.length - 1) record(n); setLi(li + 1); setCarved(Array(GW * GH).fill(false)); setPrinted(false); setRes(null); }}>{li === letters.length - 1 ? 'Lihat skor' : 'Huruf berikutnya'}</button> : null}
      </div>
      {res && mode === 'tantangan' && !done ? <Feedback ok={res.ok}>Kecocokan dengan huruf {letters[li]}: {res.pct}% (batas {LEVEL_LABEL[level]}: {Math.round(PASS[level] * 100)}%). {res.ok ? 'Hasil cetaknya terbaca benar.' : 'Bandingkan hasil cetak dengan hurufnya: apakah terbalik? Cukil huruf dalam keadaan tercermin.'}</Feedback> : null}
    </div>
  );
}

export function PrintLab() {
  return (
    <LabFrame lab="cetak" total={3} goal="Memahami cetak tinggi (cukil): bagian yang dicukil tidak terkena tinta, dan hasil cetak selalu terbalik kiri-kanan."
      steps={['Pisau cukil membuang permukaan papan. Bagian yang dibuang akan putih di hasil cetak.', 'Tekan "Tinta dan cetak" untuk melihat hasilnya di kertas.', 'Tantangan: cukil huruf sehingga di hasil cetak terbaca benar. Petunjuk: gambar hurufnya terbalik (seperti di cermin).', 'Shift + seret (atau tombol Tambal) untuk menambal bagian yang salah cukil.']}
      reflection={['Mengapa tulisan pada stempel atau papan cukil harus dibuat terbalik?', 'Sebutkan karya cetak lain di sekitarmu (sablon, stempel, cap batik). Termasuk cetak tinggi, datar, atau saring?']}>
      {({ level, record }) => <Block level={level} record={record} />}
    </LabFrame>
  );
}
