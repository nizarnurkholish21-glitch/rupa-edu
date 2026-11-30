'use client';
import { useRef, useState } from 'react';
import { rgb } from '@/lib/artlab/paint';
import { FONTS, POSTER_COLORS, gradePoster, type Poster } from '@/lib/artlab/poster';
import { LabFrame } from './LabFrame';

const PW = 420, PH = 594; // perbandingan A
const START: Poster = { title: 'Pameran Seni Rupa', sub: 'Karya siswa kelas 7–9', body: 'Sabtu, 14 Desember · Aula sekolah · Gratis', titleSize: 30, subSize: 20, bodySize: 16, titleFont: 'sans', bodyFont: 'sans', bg: 7, fg: 0, accent: 3, align: 'tengah', margin: 12 };

function wrap(text: string, size: number, width: number): string[] {
  const per = Math.max(4, Math.floor(width / (size * 0.55)));
  const out: string[] = []; let line = '';
  for (const w of text.split(/\s+/)) { if ((line + ' ' + w).trim().length > per && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); }
  if (line) out.push(line);
  return out;
}

function PosterSvg({ p, grid, svgRef }: { p: Poster; grid: boolean; svgRef: React.RefObject<SVGSVGElement | null> }) {
  const font = (id: string) => FONTS.find((f) => f.id === id)!.css;
  const x = p.align === 'tengah' ? PW / 2 : p.margin, anchor = p.align === 'tengah' ? 'middle' : 'start', w = PW - p.margin * 2;
  let y = p.margin + p.titleSize;
  const lines = (t: string, size: number, fam: string, fill: string, weight: number) => {
    const ls = wrap(t, size, w); const els = ls.map((l, i) => <text key={i} x={x} y={y + i * size * 1.15} fontSize={size} fontFamily={fam} fill={fill} fontWeight={weight} textAnchor={anchor}>{l}</text>);
    y += ls.length * size * 1.15 + size * 0.6; return els;
  };
  const T = lines(p.title, p.titleSize, font(p.titleFont), rgb(POSTER_COLORS[p.accent]!.c), 800);
  const S = lines(p.sub, p.subSize, font(p.bodyFont), rgb(POSTER_COLORS[p.fg]!.c), 600);
  y = Math.max(y, PH - p.margin - p.bodySize * 3.5);
  const B = lines(p.body, p.bodySize, font(p.bodyFont), rgb(POSTER_COLORS[p.fg]!.c), 400);
  return (
    <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${PW} ${PH}`} width="100%" style={{ maxWidth: PW, border: '1px solid var(--line)', borderRadius: 4 }} role="img" aria-label={`Poster: ${p.title}`}>
      <rect width={PW} height={PH} fill={rgb(POSTER_COLORS[p.bg]!.c)} />
      <circle cx={PW * 0.72} cy={PH * 0.55} r={PW * 0.28} fill={rgb(POSTER_COLORS[p.accent]!.c)} opacity={0.85} />
      {grid ? <g stroke="var(--indigo)" strokeDasharray="4 4" fill="none" opacity={0.6}><rect x={p.margin} y={p.margin} width={PW - 2 * p.margin} height={PH - 2 * p.margin} />
        {[1, 2].map((k) => <line key={k} x1={p.margin + (w * k) / 3} x2={p.margin + (w * k) / 3} y1={p.margin} y2={PH - p.margin} />)}</g> : null}
      {T}{S}{B}
    </svg>
  );
}

function Editor() {
  const [p, setP] = useState<Poster>(START);
  const [grid, setGrid] = useState(true);
  const ref = useRef<SVGSVGElement>(null);
  const set = <K extends keyof Poster>(k: K, v: Poster[K]) => setP({ ...p, [k]: v });
  const checks = gradePoster(p);
  const save = () => {
    const svg = ref.current; if (!svg) return;
    const data = new XMLSerializer().serializeToString(svg).replace(/var\(--[a-z-]+\),?\s*/g, '');
    const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = PW * 2; c.height = PH * 2; const x = c.getContext('2d')!; x.drawImage(img, 0, 0, c.width, c.height); const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'poster-rupa-edu.png'; a.click(); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(data);
  };
  const num = (k: 'titleSize' | 'subSize' | 'bodySize' | 'margin', label: string, min: number, max: number) => (
    <div className="field" style={{ flex: '1 1 140px' }}><label htmlFor={k}>{label}: {p[k]} px</label><input id={k} type="range" min={min} max={max} value={p[k]} onChange={(e) => set(k, Number(e.target.value))} /></div>);
  const color = (k: 'bg' | 'fg' | 'accent', label: string) => (
    <div className="field" style={{ flex: '1 1 140px' }}><label htmlFor={k}>{label}</label><select id={k} value={p[k]} onChange={(e) => set(k, Number(e.target.value))}>{POSTER_COLORS.map((c, i) => <option key={c.name} value={i}>{c.name}</option>)}</select></div>);
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
      <div className="stack" style={{ gap: 8 }}><PosterSvg p={p} grid={grid} svgRef={ref} />
        <div className="row" style={{ gap: 8 }}><label className="t-body-sm"><input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} /> Grid & margin</label>
          <button type="button" className="btn btn-secondary" onClick={save}>Unduh PNG</button></div></div>
      <div className="stack" style={{ gap: 12, flex: '1 1 320px' }}>
        <div className="field"><label htmlFor="pt">Judul</label><input id="pt" value={p.title} maxLength={80} onChange={(e) => set('title', e.target.value)} /></div>
        <div className="field"><label htmlFor="ps">Subjudul</label><input id="ps" value={p.sub} maxLength={80} onChange={(e) => set('sub', e.target.value)} /></div>
        <div className="field"><label htmlFor="pb">Isi (waktu, tempat, info)</label><input id="pb" value={p.body} maxLength={140} onChange={(e) => set('body', e.target.value)} /></div>
        <div className="row">{num('titleSize', 'Judul', 14, 90)}{num('subSize', 'Subjudul', 10, 40)}{num('bodySize', 'Isi', 10, 28)}{num('margin', 'Margin', 0, 60)}</div>
        <div className="row">
          <div className="field" style={{ flex: '1 1 140px' }}><label htmlFor="tf">Huruf judul</label><select id="tf" value={p.titleFont} onChange={(e) => set('titleFont', e.target.value as Poster['titleFont'])}>{FONTS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></div>
          <div className="field" style={{ flex: '1 1 140px' }}><label htmlFor="bf">Huruf isi</label><select id="bf" value={p.bodyFont} onChange={(e) => set('bodyFont', e.target.value as Poster['bodyFont'])}>{FONTS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></div>
          <div className="field" style={{ flex: '1 1 120px' }}><label htmlFor="al">Rata</label><select id="al" value={p.align} onChange={(e) => set('align', e.target.value as Poster['align'])}><option value="kiri">Kiri</option><option value="tengah">Tengah</option></select></div>
        </div>
        <div className="row">{color('bg', 'Latar')}{color('fg', 'Teks')}{color('accent', 'Aksen & judul')}</div>
        <section className="card" aria-label="Pemeriksaan desain">
          <p className="t-title">Pemeriksaan ({checks.filter((c) => c.ok).length}/{checks.length})</p>
          <ul className="steps" style={{ marginTop: 8 }}>{checks.map((c) => <li key={c.label} className={c.ok ? 'done' : ''}>{c.label}{c.ok ? null : <><br /><span className="t-body-sm muted">{c.tip}</span></>}</li>)}</ul>
          <p className="t-body-sm muted" style={{ marginTop: 8 }}>Pemeriksaan ini hanya aturan dasar. Gagasan, gambar, dan keberanian tetap penilaian guru dan teman.</p>
        </section>
      </div>
    </div>
  );
}

export function PosterLab() {
  return (
    <LabFrame lab="poster" total={0} goal="Menerapkan tipografi dan tata letak poster: hierarki visual, kontras, pasangan huruf, margin, dan grid."
      steps={['Poster awal sengaja belum rapi. Perbaiki sampai semua pemeriksaan lulus.', 'Atur ukuran judul, subjudul, dan isi agar ada tiga tingkat yang jelas.', 'Pilih paling banyak dua jenis huruf dan warna yang kontras.', 'Unduh PNG lalu tempel di Jejak Karya.']}
      reflection={['Dari jarak 3 meter, apa yang pertama terbaca dari postermu?', 'Mengapa memakai terlalu banyak jenis huruf membuat poster sulit dibaca?']}>
      {() => <Editor />}
    </LabFrame>
  );
}
