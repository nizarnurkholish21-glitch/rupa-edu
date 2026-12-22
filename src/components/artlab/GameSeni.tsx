'use client';
// Game khusus seni rupa: Timbang Komposisi, Tebak Gaya, Puzzle Ornamen, Label Gambar.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { rng, shuffle, type Rand } from '@/lib/artlab/common';
import { acakPuzzle, bobot, cekLabel, geser, miring, puzzleSelesai, seimbang, SOAL_TIMBANG, type Benda, type Taruh, type Titik } from '@/lib/artlab/seni';

const N = 'var(--navy)', I = 'var(--indigo)', K = 'var(--kunyit)', T = 'var(--terakota)', D = 'var(--daun)', L = 'var(--langit)', S = 'var(--surface)';
function useSeed() { const [s, set] = useState<number | null>(null); useEffect(() => set(1 + Math.floor(Math.random() * 1e9)), []); return [s, () => set(1 + Math.floor(Math.random() * 1e9))] as const; }
const Kartu = ({ children }: { children: ReactNode }) => <div className="card stack" style={{ gap: 16 }}>{children}</div>;
const Selesai = ({ teks, ulang }: { teks: string; ulang: () => void }) => <Kartu><p className="t-heading-2" style={{ textAlign: 'center' }}>{teks}</p><button type="button" className="btn btn-primary" onClick={ulang}>Main lagi</button></Kartu>;

/* ================= Timbang Komposisi ================= */
const sisi = (b: Benda) => 14 + b.ukuran * 12;
export function TimbangKomposisi() {
  const [n, setN] = useState(0);
  const [kanan, setKanan] = useState<Taruh[]>([]);
  const [pilih, setPilih] = useState<string | null>(null);
  const soal = SOAL_TIMBANG[n];
  if (!soal) return <Selesai teks="Semua komposisi seimbang! ⚖️" ulang={() => { setN(0); setKanan([]); }} />;
  const semua = [...soal.kiri, ...kanan];
  const sudut = miring(semua);
  const ok = kanan.length > 0 && seimbang(semua);
  const taruh = (x: number) => {
    const b = soal.tersedia.find((t) => t.id === pilih);
    if (!b) return;
    setKanan((k) => [...k.filter((p) => p.x !== x && p.benda.id !== b.id), { benda: b, x }]);
  };
  const Bentuk = ({ b, x }: { b: Benda; x: number }) => <rect x={300 + x * 60 - sisi(b) / 2} y={140 - sisi(b)} width={sisi(b)} height={sisi(b)} rx="4" fill={b.gelap ? N : K} stroke={N} strokeWidth="2" />;
  return (
    <Kartu>
      <p className="muted">Komposisi {n + 1} / {SOAL_TIMBANG.length}. Pilih bentuk, lalu ketuk titik di sisi kanan sampai papan seimbang.</p>
      <svg viewBox="0 0 600 220" style={{ width: '100%', height: 'auto', background: 'var(--surface-sunken)', borderRadius: 'var(--radius-md)' }} aria-label={`Kemiringan ${Math.round(sudut)} derajat`}>
        <path d="M300 150 l-22 50 h44z" fill={T} stroke={N} strokeWidth="2" />
        <g style={{ transition: 'transform .5s' }} transform={`rotate(${sudut} 300 146)`}>
          <rect x="50" y="140" width="500" height="8" rx="4" fill={N} />
          {soal.kiri.map((p) => <Bentuk key={p.benda.id} b={p.benda} x={p.x} />)}
          {kanan.map((p) => <Bentuk key={p.benda.id} b={p.benda} x={p.x} />)}
          {[1, 2, 3, 4].map((x) => (
            <g key={x} onClick={() => taruh(x)} style={{ cursor: pilih ? 'pointer' : 'default' }} role="button" aria-label={`Taruh di titik ${x}`}>
              <circle cx={300 + x * 60} cy="160" r="12" fill={pilih ? I : 'var(--line-strong)'} opacity=".8" /><text x={300 + x * 60} y="165" textAnchor="middle" fontSize="12" fill={S}>{x}</text>
            </g>))}
        </g>
      </svg>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {soal.tersedia.map((b) => (
          <button key={b.id} type="button" className={pilih === b.id ? 'chip chip-active' : 'chip'} onClick={() => setPilih(b.id)}>
            {['', 'Kecil', 'Sedang', 'Besar'][b.ukuran]} {b.gelap ? 'gelap' : 'terang'} (bobot {bobot(b)})
          </button>))}
        <button type="button" className="btn btn-secondary" onClick={() => setKanan([])}>Kosongkan</button>
      </div>
      {ok ? (
        <div className="notice" role="status"><strong>Seimbang!</strong>{soal.petunjuk}
          <div style={{ marginTop: 8 }}><button type="button" className="btn btn-primary" onClick={() => { setN(n + 1); setKanan([]); setPilih(null); }}>Lanjut</button></div></div>
      ) : <p className="t-body-sm muted">Keseimbangan asimetris: bentuk berbeda bisa seimbang bila bobot × jarak dari tengah sama.</p>}
    </Kartu>
  );
}

/* ================= Tebak Gaya ================= */
const GAYA = [
  { id: 'pointilisme', nama: 'Pointilisme', ciri: 'Gambar tersusun dari titik-titik warna kecil yang dicampur oleh mata.' },
  { id: 'kubisme', nama: 'Kubisme', ciri: 'Benda dipecah menjadi bidang bersudut seolah dilihat dari banyak arah.' },
  { id: 'geometris', nama: 'Abstrak geometris', ciri: 'Bidang persegi, garis tegas, dan warna rata tanpa meniru benda nyata.' },
  { id: 'ekspresionisme', nama: 'Ekspresionisme', ciri: 'Sapuan kuat bergelombang dan warna tajam untuk mengungkapkan perasaan.' },
  { id: 'dekoratif', nama: 'Dekoratif (ragam hias)', ciri: 'Motif diulang teratur untuk menghias bidang, seperti pada batik.' },
] as const;
function lukisGaya(id: string, r: Rand) {
  const W = [T, K, I, D, L];
  const acakW = () => W[Math.floor(r() * W.length)]!;
  if (id === 'pointilisme') return Array.from({ length: 420 }, (_, k) => { const x = r() * 200, y = r() * 140; const langit = y < 70 - Math.sin(x / 30) * 10; return <circle key={k} cx={x} cy={y} r={2.2} fill={langit ? (r() < .7 ? L : S) : (r() < .6 ? D : K)} />; });
  if (id === 'kubisme') return Array.from({ length: 14 }, (_, k) => { const x = 20 + r() * 160, y = 10 + r() * 120; return <polygon key={k} points={`${x},${y} ${x + 20 + r() * 40},${y + r() * 30 - 15} ${x + r() * 30},${y + 20 + r() * 30}`} fill={['var(--terakota)', 'var(--kunyit)', 'var(--line-strong)', 'var(--indigo)'][k % 4]} opacity={0.75} stroke={N} strokeWidth="1.5" />; });
  if (id === 'geometris') { const cx = 40 + r() * 60, cy = 40 + r() * 40; return [<rect key="b" width="200" height="140" fill={S} />, <rect key="r" x="0" y="0" width={cx} height={cy} fill={T} />, <rect key="y" x={cx} y={cy} width={200 - cx} height="30" fill={K} />, <rect key="i" x="0" y={cy + 30} width={cx - 20} height="140" fill={I} />, <path key="l" d={`M${cx} 0V140M0 ${cy}H200M0 ${cy + 30}H200M${cx - 20} ${cy + 30}V140`} stroke={N} strokeWidth="5" />]; }
  if (id === 'ekspresionisme') return Array.from({ length: 9 }, (_, k) => <path key={k} d={`M-10 ${12 + k * 15} Q50 ${k * 15 + r() * 40 - 10} 100 ${15 + k * 15} T210 ${10 + k * 15}`} fill="none" stroke={acakW()} strokeWidth={10 + r() * 6} strokeLinecap="round" />);
  return Array.from({ length: 24 }, (_, k) => { const x = 20 + (k % 6) * 32, y = 22 + Math.floor(k / 6) * 32; return <g key={k}><ellipse cx={x} cy={y - 8} rx="5" ry="8" fill={k % 2 ? K : T} /><ellipse cx={x} cy={y + 8} rx="5" ry="8" fill={k % 2 ? K : T} /><ellipse cx={x - 8} cy={y} rx="8" ry="5" fill={D} /><ellipse cx={x + 8} cy={y} rx="8" ry="5" fill={D} /></g>; });
}
export function TebakGaya() {
  const [seed, ulang] = useSeed();
  const ronde = useMemo(() => (seed ? Array.from({ length: 8 }, (_, k) => GAYA[(Math.floor(rng(seed + k)() * 5))]!) : []), [seed]);
  const [i, setI] = useState(0); const [skor, setSkor] = useState(0); const [jawab, setJawab] = useState<string | null>(null);
  useEffect(() => { setI(0); setSkor(0); setJawab(null); }, [seed]);
  if (!seed) return null;
  if (i >= ronde.length) return <Selesai teks={`Skor ${skor} / ${ronde.length}`} ulang={ulang} />;
  const g = ronde[i]!;
  const opsi = shuffle(rng(seed * 7 + i), [g, ...shuffle(rng(seed + i * 3), GAYA.filter((x) => x.id !== g.id)).slice(0, 3)]);
  return (
    <Kartu>
      <p className="muted">Lukisan {i + 1} / {ronde.length} · Skor {skor}</p>
      <svg viewBox="0 0 200 140" style={{ width: '100%', maxWidth: 560, margin: '0 auto', height: 'auto', background: S, border: `8px solid ${N}`, borderRadius: 6 }} role="img" aria-label="Contoh lukisan">{lukisGaya(g.id, rng(seed + i * 101))}</svg>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
        {opsi.map((o) => <button key={o.id} type="button" className="btn btn-secondary" disabled={Boolean(jawab)} onClick={() => { setJawab(o.id); if (o.id === g.id) setSkor(skor + 1); }} style={{ minHeight: 52, opacity: jawab && o.id !== g.id ? 0.5 : 1 }}>{o.nama}</button>)}
      </div>
      {jawab ? <div className={jawab === g.id ? 'notice' : 'notice notice-danger'} role="status"><strong>{jawab === g.id ? 'Tepat!' : `Ini ${g.nama}.`}</strong>{g.ciri}
        <div style={{ marginTop: 8 }}><button type="button" className="btn btn-primary" onClick={() => { setJawab(null); setI(i + 1); }}>Lanjut</button></div></div> : null}
    </Kartu>
  );
}

/* ================= Puzzle Ornamen ================= */
const ORNAMEN = [
  { nama: 'Kawung', info: 'Motif empat bulatan lonjong yang tersusun simetris, terinspirasi buah aren (kolang-kaling). Salah satu motif batik tertua di Jawa.',
    gambar: () => Array.from({ length: 9 }, (_, k) => { const x = 50 + (k % 3) * 100, y = 50 + Math.floor(k / 3) * 100; return <g key={k}><rect x={x - 50} y={y - 50} width="100" height="100" fill={K} /><ellipse cx={x} cy={y - 24} rx="16" ry="24" fill={N} /><ellipse cx={x} cy={y + 24} rx="16" ry="24" fill={N} /><ellipse cx={x - 24} cy={y} rx="24" ry="16" fill={T} /><ellipse cx={x + 24} cy={y} rx="24" ry="16" fill={T} /><circle cx={x} cy={y} r="6" fill={S} /></g>; }) },
  { nama: 'Parang', info: 'Motif berbentuk huruf S yang berulang miring dan sambung-menyambung, melambangkan semangat yang tidak pernah putus.',
    gambar: () => [<rect key="b" width="300" height="300" fill={S} />, ...Array.from({ length: 8 }, (_, k) => <g key={k} transform={`translate(${k * 60 - 180} 0) skewX(-35)`}><rect x="0" width="28" height="300" fill={k % 2 ? T : N} />{Array.from({ length: 6 }, (_, j) => <path key={j} d={`M34 ${j * 50 + 10} q16 12 0 24 q-16 12 0 24`} fill="none" stroke={K} strokeWidth="6" />)}</g>)] },
  { nama: 'Tumpal', info: 'Deretan segitiga sama kaki, sering menghias tepi kain songket dan batik pesisir. Dikenal sejak masa prasejarah.',
    gambar: () => [<rect key="b" width="300" height="300" fill={L} />, ...Array.from({ length: 3 }, (_, r) => Array.from({ length: 6 }, (_, c) => <g key={`${r}${c}`}><path d={`M${c * 50} ${r * 100 + 100} l25 -90 l25 90z`} fill={r % 2 ? T : D} stroke={N} strokeWidth="3" /><path d={`M${c * 50 + 25} ${r * 100 + 30} v60`} stroke={K} strokeWidth="4" /></g>)).flat()] },
];
export function PuzzleOrnamen() {
  const [seed, ulang] = useSeed();
  const [o, setO] = useState(0);
  const [p, setP] = useState<number[] | null>(null);
  const [langkah, setLangkah] = useState(0);
  useEffect(() => { if (seed) { setP(acakPuzzle(rng(seed + o))); setLangkah(0); } }, [seed, o]);
  if (!p) return null;
  const orn = ORNAMEN[o % ORNAMEN.length]!;
  const beres = puzzleSelesai(p);
  return (
    <Kartu>
      <div className="row" style={{ gap: 16, alignItems: 'center' }}>
        <svg viewBox="0 0 300 300" style={{ width: 72, height: 72, borderRadius: 6, flex: 'none' }} aria-label={`Gambar utuh ${orn.nama}`}>{orn.gambar()}</svg>
        <p className="muted">Ornamen: <strong>{orn.nama}</strong> · {langkah} langkah. Susun nomor 1–8 berurutan. Ketuk kotak di sebelah kotak kosong untuk menggeser.</p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, width: 'min(100%, 420px)', margin: '0 auto', background: N, padding: 4, borderRadius: 8 }}>
        {p.map((v, idx) => (
          <button key={idx} type="button" aria-label={v === 8 ? 'Kosong' : `Potongan ${v + 1}`} disabled={beres || v === 8} onClick={() => { const q = geser(p, idx); if (q !== p) { setP(q); setLangkah(langkah + 1); } }}
            style={{ aspectRatio: '1', padding: 0, border: 0, background: v === 8 && !beres ? 'var(--surface-sunken)' : 'transparent', cursor: 'pointer' }}>
            {v !== 8 || beres ? <svg viewBox={`${(v % 3) * 100} ${Math.floor(v / 3) * 100} 100 100`} style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden>{orn.gambar()}
              {!beres ? <g><circle cx={(v % 3) * 100 + 16} cy={Math.floor(v / 3) * 100 + 16} r="11" fill={N} opacity=".85" /><text x={(v % 3) * 100 + 16} y={Math.floor(v / 3) * 100 + 21} textAnchor="middle" fontSize="13" fontWeight="800" fill={S}>{v + 1}</text></g> : null}</svg> : null}
          </button>))}
      </div>
      {beres ? <div className="notice" role="status"><strong>Selesai dalam {langkah} langkah! {orn.nama}</strong>{orn.info}
        <div style={{ marginTop: 8 }}><button type="button" className="btn btn-primary" onClick={() => setO(o + 1)}>Ornamen berikutnya</button></div></div>
        : <button type="button" className="btn btn-secondary" onClick={ulang}>Acak ulang</button>}
    </Kartu>
  );
}

/* ================= Label Gambar ================= */
const DIAGRAM: { judul: string; titik: Titik[]; gambar: () => ReactNode }[] = [
  { judul: 'Lingkaran warna', titik: [{ id: 'a', x: 200, y: 50, label: 'Merah' }, { id: 'b', x: 330, y: 125, label: 'Oranye' }, { id: 'c', x: 330, y: 255, label: 'Kuning' }, { id: 'd', x: 200, y: 330, label: 'Hijau' }, { id: 'e', x: 70, y: 255, label: 'Biru' }, { id: 'f', x: 70, y: 125, label: 'Ungu' }],
    gambar: () => ['var(--terakota)', 'color-mix(in srgb, var(--terakota) 50%, var(--kunyit))', 'var(--kunyit)', 'var(--daun)', 'var(--indigo)', 'color-mix(in srgb, var(--terakota) 50%, var(--indigo))'].map((f, k) => { const a0 = (k * 60 - 120) * Math.PI / 180, a1 = ((k + 1) * 60 - 120) * Math.PI / 180; return <path key={k} d={`M200 190 L${200 + 140 * Math.cos(a0)} ${190 + 140 * Math.sin(a0)} A140 140 0 0 1 ${200 + 140 * Math.cos(a1)} ${190 + 140 * Math.sin(a1)}Z`} fill={f} stroke={S} strokeWidth="4" />; }) },
  { judul: 'Perspektif satu titik hilang', titik: [{ id: 'a', x: 60, y: 120, label: 'Garis cakrawala' }, { id: 'b', x: 200, y: 120, label: 'Titik hilang' }, { id: 'c', x: 290, y: 260, label: 'Garis bantu' }, { id: 'd', x: 120, y: 300, label: 'Bidang depan' }],
    gambar: () => [<line key="h" x1="10" y1="120" x2="390" y2="120" stroke={N} strokeWidth="3" strokeDasharray="8 6" />, <circle key="v" cx="200" cy="120" r="7" fill={T} />,
      <path key="g" d="M60 250 L200 120 M340 250 L200 120 M60 350 L200 120 M340 350 L200 120" stroke={N} strokeWidth="1.5" opacity=".5" />, <rect key="d" x="60" y="250" width="280" height="100" fill={I} opacity=".85" stroke={N} strokeWidth="3" />] },
];
export function LabelGambar() {
  const [d, setD] = useState(0);
  const [isi, setIsi] = useState<Record<string, string>>({});
  const [pilih, setPilih] = useState<string | null>(null);
  const [cek, setCek] = useState(false);
  const dg = DIAGRAM[d % DIAGRAM.length]!;
  const label = useMemo(() => shuffle(rng(d + 11), dg.titik.map((t) => t.label)), [d, dg]);
  const hasil = cekLabel(dg.titik, isi);
  const lengkap = dg.titik.every((t) => isi[t.id]);
  return (
    <Kartu>
      <p className="muted"><strong>{dg.judul}.</strong> Pilih label, lalu ketuk titik bernomor yang tepat.</p>
      <svg viewBox="0 0 400 380" style={{ width: 'min(100%, 520px)', margin: '0 auto', height: 'auto', background: 'var(--surface-sunken)', borderRadius: 'var(--radius-md)' }}>
        {dg.gambar()}
        {dg.titik.map((t, k) => (
          <g key={t.id} onClick={() => { if (pilih && !cek) { setIsi({ ...Object.fromEntries(Object.entries(isi).filter(([, v]) => v !== pilih)), [t.id]: pilih }); setPilih(null); } }} style={{ cursor: 'pointer' }} role="button" aria-label={`Titik ${k + 1}${isi[t.id] ? `: ${isi[t.id]}` : ''}`}>
            <circle cx={t.x} cy={t.y} r="15" fill={cek ? (hasil[k] ? D : T) : N} stroke={S} strokeWidth="3" />
            <text x={t.x} y={t.y + 5} textAnchor="middle" fontSize="14" fontWeight="800" fill={S}>{k + 1}</text>
            {isi[t.id] ? <text x={t.x} y={t.y + 34} textAnchor="middle" fontSize="13" fontWeight="700" fill={N} stroke={S} strokeWidth="4" paintOrder="stroke">{isi[t.id]}</text> : null}
          </g>))}
      </svg>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {label.map((l) => <button key={l} type="button" disabled={cek} className={pilih === l ? 'chip chip-active' : 'chip'} style={{ opacity: Object.values(isi).includes(l) ? 0.5 : 1 }} onClick={() => setPilih(l)}>{l}</button>)}
      </div>
      {cek ? (
        <div className={hasil.every(Boolean) ? 'notice' : 'notice notice-danger'} role="status"><strong>{hasil.filter(Boolean).length} / {hasil.length} tepat</strong>
          {hasil.every(Boolean) ? 'Hebat!' : 'Titik merah belum tepat. Coba lagi.'}
          <div className="row" style={{ gap: 8, marginTop: 8 }}>
            {!hasil.every(Boolean) ? <button type="button" className="btn btn-secondary" onClick={() => setCek(false)}>Perbaiki</button> : null}
            <button type="button" className="btn btn-primary" onClick={() => { setD(d + 1); setIsi({}); setCek(false); }}>Gambar berikutnya</button>
          </div></div>
      ) : <button type="button" className="btn btn-primary" disabled={!lengkap} onClick={() => setCek(true)}>Periksa</button>}
    </Kartu>
  );
}

const KOMPONEN: Record<string, () => ReactNode> = {
  'timbang-komposisi': TimbangKomposisi, 'tebak-gaya': TebakGaya, 'puzzle-ornamen': PuzzleOrnamen, 'label-gambar': LabelGambar,
};
export function MainSeni({ slug }: { slug: string }) { const C = KOMPONEN[slug]; return C ? <C /> : null; }
