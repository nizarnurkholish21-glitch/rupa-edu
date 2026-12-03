'use client';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { rng, shuffle, type Level } from '@/lib/artlab/common';
import {
  KATA_TTS, MOTIF, MOTIF_CIRI, MOTIF_LABEL, SET_KELOMPOK, SET_URUT, cekUrut, kartuMemori, kataDariPilihan, nilaiJawaban, paketSoal, susunCariKata, susunTts, type Motif,
} from '@/lib/artlab/arena';
import { LabFrame } from './LabFrame';
import type { KataTts, SetKelompok, SetUrut, Soal } from '@/lib/artlab/arena';

/** Bank soal pengganti (set buatan guru untuk kelasnya). Kosong = memakai isi bawaan. */
export interface BankArena { soal?: Soal[]; pasangan?: { a: string; b: string; level: Level[] }[]; kelompok?: SetKelompok[]; urut?: SetUrut[]; kata?: KataTts[] }
const BankCtx = createContext<BankArena>({});

const seedBaru = () => 1 + Math.floor(Math.random() * 1e9);
/** Benih acak dibuat setelah halaman tampil di peramban, agar HTML server dan klien sama (tanpa galat hidrasi). */
function useSeed() { return useState(seedBaru); }
const Memuat = () => <div className="card" aria-busy="true"><p className="muted">Menyiapkan permainan…</p></div>;
type P = { level: Level; record: (s: number) => void };
const kotakHuruf: CSSProperties = { width: 34, height: 34, display: 'grid', placeItems: 'center', fontWeight: 700, borderRadius: 6 };

/* ---------- 1. Kuis kilat ---------- */
const BATAS = 15;
function KuisKilat({ level, record }: P) {
  const [seed] = useSeed();
  const bank = useContext(BankCtx);
  const soal = useMemo(() => paketSoal(rng(seed), level, bank.soal ? Math.min(30, bank.soal.length) : 8, bank.soal), [seed, level, bank.soal]);
  const [i, setI] = useState(0);
  const [skor, setSkor] = useState(0);
  const [beruntun, setBeruntun] = useState(0);
  const [benar, setBenar] = useState(0);
  const [pilih, setPilih] = useState<number | null>(null);
  const [tanpaWaktu, setTanpaWaktu] = useState(false);
  const [sisa, setSisa] = useState(BATAS);
  const [bonus, setBonus] = useState<number | null>(null);
  const selesai = i >= soal.length;
  useEffect(() => {
    if (selesai || pilih !== null || tanpaWaktu) return;
    if (sisa <= 0) { setPilih(-1); setBeruntun(0); return; }
    const t = setTimeout(() => setSisa((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [sisa, pilih, selesai, tanpaWaktu]);
  useEffect(() => { if (selesai) record(benar); }, [selesai, benar, record]);
  if (selesai) return (
    <div className="card stack" style={{ gap: 8 }} role="status">
      <h2 className="t-heading-2">Selesai!</h2>
      <p>Skor <strong>{skor}</strong> poin · benar {benar} dari {soal.length}.</p>
      <p className="t-body-sm muted">Poin: 100 per jawaban benar, bonus sampai 50 untuk kecepatan, dan +25 untuk setiap jawaban beruntun.</p>
    </div>
  );
  const s = soal[i]!;
  const jawab = (k: number) => {
    if (pilih !== null) return;
    setPilih(k);
    const r = nilaiJawaban(k === s.jawab, tanpaWaktu ? 0 : sisa, tanpaWaktu ? 0 : BATAS, beruntun);
    setSkor((x) => x + r.poin); setBeruntun(r.beruntun); setBonus(r.poin || null);
    if (k === s.jawab) setBenar((x) => x + 1);
  };
  return (
    <div className="card stack" style={{ gap: 12 }}>
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <span className="badge badge-kind">Soal {i + 1} / {soal.length}</span>
        <span aria-live="polite"><strong>{skor}</strong> poin{beruntun > 1 ? ` · beruntun ×${beruntun}` : ''}</span>
        <label className="t-body-sm"><input type="checkbox" checked={tanpaWaktu} onChange={(e) => setTanpaWaktu(e.target.checked)} /> Tanpa batas waktu</label>
      </div>
      {!tanpaWaktu ? <div aria-hidden="true" style={{ height: 8, borderRadius: 999, background: 'var(--surface-sunken)' }}><div style={{ height: 8, borderRadius: 999, width: `${(sisa / BATAS) * 100}%`, background: sisa > 5 ? 'var(--indigo)' : 'var(--danger)', transition: 'width 1s linear' }} /></div> : null}
      {!tanpaWaktu ? <span className="sr-only" aria-live="off">Sisa {sisa} detik</span> : null}
      <h2 className="t-title">{s.q}</h2>
      <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
        {s.opsi.map((o, k) => {
          const st = pilih === null ? 'btn-secondary' : k === s.jawab ? 'btn-primary' : k === pilih ? 'btn-danger' : 'btn-secondary';
          return <button key={o} type="button" className={`btn ${st}`} style={{ justifyContent: 'flex-start', minHeight: 56, textAlign: 'left' }} onClick={() => jawab(k)} disabled={pilih !== null && k !== s.jawab && k !== pilih}>{String.fromCharCode(65 + k)}. {o}</button>;
        })}
      </div>
      {pilih !== null ? (
        <div className={`notice ${pilih === s.jawab ? '' : 'notice-danger'}`} role="status">
          <strong>{pilih === s.jawab ? `Benar! +${bonus}` : pilih === -1 ? 'Waktu habis.' : 'Belum tepat.'}</strong> {s.bahas}
          <div style={{ marginTop: 8 }}><button type="button" className="btn btn-primary" autoFocus onClick={() => { setI((x) => x + 1); setPilih(null); setSisa(BATAS); setBonus(null); }}>{i + 1 < soal.length ? 'Soal berikutnya' : 'Lihat skor'}</button></div>
        </div>
      ) : null}
    </div>
  );
}

/* ---------- 2. Kartu memori ---------- */
function Memori({ level, record }: P) {
  const bank = useContext(BankCtx);
  const pasang = bank.pasangan ? Math.min(bank.pasangan.length, 8) : level === 'sd' ? 4 : 6;
  const [seed] = useSeed();
  const kartu = useMemo(() => kartuMemori(rng(seed), level, pasang, bank.pasangan), [seed, level, pasang, bank.pasangan]);
  const [buka, setBuka] = useState<number[]>([]);
  const [cocok, setCocok] = useState<number[]>([]);
  const [langkah, setLangkah] = useState(0);
  const [pesan, setPesan] = useState('');
  useEffect(() => { if (cocok.length === pasang) record(Math.max(0, pasang * 2 - Math.max(0, langkah - pasang))); }, [cocok, pasang, langkah, record]);
  const klik = (id: number) => {
    const c = kartu.find((x) => x.id === id)!;
    if (buka.length === 2 || buka.includes(id) || cocok.includes(c.pair)) return;
    const nb = [...buka, id];
    setBuka(nb);
    if (nb.length === 2) {
      setLangkah((x) => x + 1);
      const [a, b] = nb.map((n) => kartu.find((x) => x.id === n)!);
      if (a!.pair === b!.pair) { setCocok((x) => [...x, a!.pair]); setBuka([]); setPesan(`Cocok: ${a!.sisi === 'istilah' ? a!.teks : b!.teks}`); }
      else { setPesan('Belum cocok. Ingat letaknya.'); setTimeout(() => setBuka([]), 1100); }
    }
  };
  return (
    <div className="card stack" style={{ gap: 12 }}>
      <p className="t-body-sm">Pasangkan istilah dengan artinya. Langkah: {langkah} · pasangan: {cocok.length}/{pasang}</p>
      <p className="sr-only" aria-live="polite">{pesan}</p>
      <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
        {kartu.map((c) => {
          const terbuka = buka.includes(c.id) || cocok.includes(c.pair);
          return <button key={c.id} type="button" className={`btn ${cocok.includes(c.pair) ? 'btn-primary' : 'btn-secondary'}`} style={{ minHeight: 88, whiteSpace: 'normal' }}
            aria-label={terbuka ? c.teks : `Kartu tertutup ${c.id + 1}`} onClick={() => klik(c.id)}>{terbuka ? c.teks : '?'}</button>;
        })}
      </div>
      {cocok.length === pasang ? <p className="notice" role="status"><strong>Semua pasangan ditemukan dalam {langkah} langkah.</strong></p> : null}
    </div>
  );
}

/* ---------- 3. Kelompokkan ---------- */
function Kelompokkan({ level, record }: P) {
  const sets = (useContext(BankCtx).kelompok ?? SET_KELOMPOK).filter((s) => s.level.includes(level));
  const [si, setSi] = useState(0);
  const s = sets[si % sets.length]!;
  const [seed] = useSeed();
  const item = useMemo(() => shuffle(rng(seed + si), s.item), [seed, si, s]);
  const [taruh, setTaruh] = useState<Record<string, number>>({});
  const [cek, setCek] = useState(false);
  const [total, setTotal] = useState(0);
  const benar = item.filter((x) => taruh[x.t] === x.k).length;
  return (
    <div className="card stack" style={{ gap: 12 }}>
      <h2 className="t-title">{s.judul}</h2>
      <p className="t-body-sm muted">Pilih kelompok untuk setiap kartu, lalu periksa.</p>
      <ul className="list-plain" style={{ display: 'grid', gap: 8 }}>
        {item.map((x) => (
          <li key={x.t} className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <strong style={{ minWidth: 160 }}>{x.t}</strong>
            <span role="group" aria-label={`Kelompok untuk ${x.t}`} className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {s.kelompok.map((g, k) => <button key={g} type="button" aria-pressed={taruh[x.t] === k} disabled={cek} className={`chip${taruh[x.t] === k ? ' chip-active' : ''}`} onClick={() => setTaruh((t) => ({ ...t, [x.t]: k }))}>{g}</button>)}
            </span>
            {cek ? <span aria-label={taruh[x.t] === x.k ? 'benar' : 'salah'}>{taruh[x.t] === x.k ? '✓' : `✗ (${s.kelompok[x.k]})`}</span> : null}
          </li>
        ))}
      </ul>
      {!cek ? <button type="button" className="btn btn-primary" disabled={Object.keys(taruh).length < item.length} onClick={() => { setCek(true); const t = total + benar; setTotal(t); record(t); }}>Periksa</button> : (
        <div className="notice" role="status"><strong>{benar} dari {item.length} tepat.</strong>
          <div style={{ marginTop: 8 }}><button type="button" className="btn btn-primary" onClick={() => { setSi((x) => x + 1); setTaruh({}); setCek(false); }}>Set berikutnya</button></div></div>
      )}
    </div>
  );
}

/* ---------- 4. Urutkan ---------- */
function Urutkan({ level, record }: P) {
  const sets = (useContext(BankCtx).urut ?? SET_URUT).filter((s) => s.level.includes(level));
  const [si, setSi] = useState(0);
  const s = sets[si % sets.length]!;
  const [seed] = useSeed();
  const [urut, setUrut] = useState<string[]>(() => shuffle(rng(seed), s.urutan));
  const [cek, setCek] = useState(false);
  const [total, setTotal] = useState(0);
  useEffect(() => { setUrut(shuffle(rng(seed + si), s.urutan)); setCek(false); }, [si, s, seed]);
  const geser = (i: number, d: -1 | 1) => setUrut((u) => { const a = [...u]; const j = i + d; if (j < 0 || j >= a.length) return a; [a[i], a[j]] = [a[j]!, a[i]!]; return a; });
  const n = cekUrut(urut, s.urutan);
  return (
    <div className="card stack" style={{ gap: 12 }}>
      <h2 className="t-title">{s.judul}</h2>
      <ol style={{ paddingLeft: 0, listStyle: 'none', display: 'grid', gap: 6 }}>
        {urut.map((x, i) => (
          <li key={x} className="row" style={{ gap: 8, alignItems: 'center', padding: 8, borderRadius: 10, border: '1px solid var(--line)', background: cek ? (x === s.urutan[i] ? 'color-mix(in srgb, var(--daun) 18%, var(--surface-raised))' : 'color-mix(in srgb, var(--danger) 14%, var(--surface-raised))') : 'var(--surface-raised)' }}>
            <span className="badge badge-kind">{i + 1}</span><span style={{ flex: 1 }}>{x}</span>
            <button type="button" className="btn btn-secondary" aria-label={`Naikkan ${x}`} disabled={cek || i === 0} onClick={() => geser(i, -1)}>↑</button>
            <button type="button" className="btn btn-secondary" aria-label={`Turunkan ${x}`} disabled={cek || i === urut.length - 1} onClick={() => geser(i, 1)}>↓</button>
          </li>
        ))}
      </ol>
      {!cek ? <button type="button" className="btn btn-primary" onClick={() => { setCek(true); const t = total + n; setTotal(t); record(t); }}>Periksa urutan</button> : (
        <div className="notice" role="status"><strong>{n} dari {s.urutan.length} posisi tepat.</strong> {s.bahas}
          <div style={{ marginTop: 8 }}><button type="button" className="btn btn-primary" onClick={() => setSi((x) => x + 1)}>Set berikutnya</button></div></div>
      )}
    </div>
  );
}

/* ---------- 5. Teka-teki silang ---------- */
function Tts({ level, record }: P) {
  const [seed, setSeed] = useSeed();
  const bankKata = useContext(BankCtx).kata;
  const t = useMemo(() => susunTts(rng(seed), (bankKata ?? KATA_TTS).filter((k) => k.level.includes(level)), bankKata ? 8 : level === 'sd' ? 5 : 7), [seed, level, bankKata]);
  const sel = useMemo(() => {
    const m = new Map<string, { h: string; no?: number }>();
    for (const p of t.kotak) for (let i = 0; i < p.kata.length; i++) {
      const k = `${p.x + (p.arah === 'mendatar' ? i : 0)},${p.y + (p.arah === 'menurun' ? i : 0)}`;
      m.set(k, { h: p.kata[i]!, no: i === 0 ? p.no : m.get(k)?.no });
    }
    return m;
  }, [t]);
  const [isi, setIsi] = useState<Record<string, string>>({});
  const [cek, setCek] = useState(false);
  const refs = useRef<Record<string, HTMLInputElement | null>>({});
  const arahAktif = useRef<'mendatar' | 'menurun'>('mendatar');
  const benarKata = t.kotak.filter((p) => [...p.kata].every((h, i) => (isi[`${p.x + (p.arah === 'mendatar' ? i : 0)},${p.y + (p.arah === 'menurun' ? i : 0)}`] ?? '') === h)).length;
  const ketik = (x: number, y: number, v: string) => {
    const h = v.slice(-1).toUpperCase().replace(/[^A-Z]/g, '');
    setIsi((s) => ({ ...s, [`${x},${y}`]: h }));
    if (h) { const nx = arahAktif.current === 'mendatar' ? `${x + 1},${y}` : `${x},${y + 1}`; refs.current[nx]?.focus(); }
  };
  return (
    <div className="card stack" style={{ gap: 12 }}>
      <div style={{ overflowX: 'auto' }}>
        <div role="group" aria-label="Teka-teki silang" style={{ display: 'grid', gridTemplateColumns: `repeat(${t.lebar}, 36px)`, gap: 2 }}>
          {Array.from({ length: t.tinggi }, (_, y) => Array.from({ length: t.lebar }, (__, x) => {
            const c = sel.get(`${x},${y}`);
            if (!c) return <div key={`${x},${y}`} aria-hidden="true" />;
            const salah = cek && (isi[`${x},${y}`] ?? '') !== c.h;
            return (
              <div key={`${x},${y}`} style={{ position: 'relative' }}>
                {c.no ? <span aria-hidden="true" style={{ position: 'absolute', top: 1, left: 3, fontSize: 9 }}>{c.no}</span> : null}
                <input ref={(el) => { refs.current[`${x},${y}`] = el; }} aria-label={`Kotak kolom ${x + 1} baris ${y + 1}${c.no ? `, nomor ${c.no}` : ''}`} value={isi[`${x},${y}`] ?? ''} maxLength={2}
                  onChange={(e) => ketik(x, y, e.target.value)} onKeyDown={(e) => {
                    if (e.key === 'ArrowRight') { arahAktif.current = 'mendatar'; refs.current[`${x + 1},${y}`]?.focus(); }
                    if (e.key === 'ArrowLeft') refs.current[`${x - 1},${y}`]?.focus();
                    if (e.key === 'ArrowDown') { arahAktif.current = 'menurun'; refs.current[`${x},${y + 1}`]?.focus(); }
                    if (e.key === 'ArrowUp') refs.current[`${x},${y - 1}`]?.focus();
                  }}
                  style={{ ...kotakHuruf, width: 36, height: 36, textAlign: 'center', textTransform: 'uppercase', font: 'inherit', fontWeight: 700, border: `2px solid ${salah ? 'var(--danger)' : 'var(--line-strong)'}`, background: 'var(--surface-raised)', color: 'var(--ink)' }} />
              </div>
            );
          }))}
        </div>
      </div>
      <p className="t-body-sm muted">Tekan panah kanan atau bawah untuk memilih arah mengetik.</p>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
        {(['mendatar', 'menurun'] as const).map((a) => (
          <div key={a}><h3 className="t-title" style={{ textTransform: 'capitalize' }}>{a}</h3>
            <ul className="list-plain t-body-sm">{t.kotak.filter((p) => p.arah === a).sort((p, q) => p.no - q.no).map((p) => <li key={p.kata}><strong>{p.no}.</strong> {p.petunjuk} ({p.kata.length} huruf)</li>)}</ul></div>
        ))}
      </div>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn btn-primary" onClick={() => { setCek(true); record(benarKata); }}>Periksa</button>
        <button type="button" className="btn btn-secondary" onClick={() => { setSeed(seedBaru()); setIsi({}); setCek(false); }}>Teka-teki baru</button>
      </div>
      {cek ? <p className="notice" role="status"><strong>{benarKata} dari {t.kotak.length} kata benar.</strong> Kotak bergaris merah masih keliru.</p> : null}
    </div>
  );
}

/* ---------- 6. Cari kata ---------- */
function CariKata({ level, record }: P) {
  const ukuran = level === 'sd' ? 8 : 10;
  const [seed, setSeed] = useSeed();
  const bankKata = useContext(BankCtx).kata;
  const daftar = useMemo(() => shuffle(rng(seed), (bankKata ?? KATA_TTS).filter((k) => k.level.includes(level) && k.kata.length <= ukuran)).slice(0, bankKata ? 8 : level === 'sd' ? 5 : 7).map((k) => k.kata), [seed, level, ukuran, bankKata]);
  const s = useMemo(() => susunCariKata(rng(seed + 1), daftar, ukuran), [seed, daftar, ukuran]);
  const [awal, setAwal] = useState<[number, number] | null>(null);
  const [temu, setTemu] = useState<string[]>([]);
  const [pesan, setPesan] = useState('Pilih huruf pertama, lalu huruf terakhir dari sebuah kata.');
  const ditemukan = useMemo(() => {
    const set = new Set<string>();
    for (const l of s.letak) if (temu.includes(l.kata)) for (let i = 0; i < l.kata.length; i++) set.add(`${l.x + l.dx * i},${l.y + l.dy * i}`);
    return set;
  }, [s, temu]);
  const klik = (x: number, y: number) => {
    if (!awal) { setAwal([x, y]); setPesan(`Huruf awal ${s.grid[y]![x]} dipilih. Sekarang pilih huruf terakhir.`); return; }
    const w = kataDariPilihan(s.grid, awal, [x, y]);
    const rev = w ? [...w].reverse().join('') : null;
    const k = daftar.find((d) => (d === w || d === rev) && !temu.includes(d));
    setAwal(null);
    if (k) { const nt = [...temu, k]; setTemu(nt); setPesan(`Ditemukan: ${k}.`); record(nt.length); } else setPesan('Belum ada kata di garis itu. Coba lagi.');
  };
  return (
    <div className="card stack" style={{ gap: 12 }}>
      <p className="t-body-sm" aria-live="polite">{pesan}</p>
      <div style={{ overflowX: 'auto' }}>
        <div role="group" aria-label="Kotak cari kata" style={{ display: 'grid', gridTemplateColumns: `repeat(${ukuran}, 36px)`, gap: 2 }}>
          {s.grid.map((row, y) => row.map((h, x) => {
            const on = ditemukan.has(`${x},${y}`), pilih = awal?.[0] === x && awal?.[1] === y;
            return <button key={`${x},${y}`} type="button" aria-label={`${h}, kolom ${x + 1} baris ${y + 1}`} aria-pressed={pilih} onClick={() => klik(x, y)}
              style={{ ...kotakHuruf, width: 36, height: 36, border: '1px solid var(--line)', background: pilih ? 'var(--indigo)' : on ? 'var(--langit)' : 'var(--surface-raised)', color: pilih ? 'var(--surface)' : 'var(--ink)', cursor: 'pointer', font: 'inherit', fontWeight: 700 }}>{h}</button>;
          }))}
        </div>
      </div>
      <ul className="row list-plain" style={{ gap: 8, flexWrap: 'wrap' }}>{daftar.map((d) => <li key={d} className={`badge ${temu.includes(d) ? 'badge-ok' : 'badge-off'}`}>{temu.includes(d) ? '✓ ' : ''}{d}</li>)}</ul>
      {temu.length === daftar.length ? <p className="notice" role="status"><strong>Semua kata ditemukan!</strong></p> : null}
      <button type="button" className="btn btn-secondary" style={{ alignSelf: 'flex-start' }} onClick={() => { setSeed(seedBaru()); setTemu([]); setAwal(null); }}>Kotak baru</button>
    </div>
  );
}

/* ---------- 7. Tebak motif ---------- */
export function GambarMotif({ m, size = 220 }: { m: Motif; size?: number }) {
  const ink = 'var(--navy)', bg = 'var(--langit)';
  const cells = [0, 1, 2, 3];
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label="Motif yang harus ditebak" style={{ borderRadius: 12, background: bg }}>
      {m === 'kawung' ? cells.flatMap((i) => cells.map((j) => { const cx = 15 + i * 30, cy = 15 + j * 30; return <g key={`${i}${j}`} fill={ink}>{[0, 90, 180, 270].map((r) => <ellipse key={r} cx={cx} cy={cy - 7} rx={4.5} ry={7} transform={`rotate(${r} ${cx} ${cy})`} />)}<circle cx={cx} cy={cy} r={1.6} fill={bg} /></g>; })) : null}
      {m === 'parang' ? [-60, -30, 0, 30, 60, 90].map((o) => <path key={o} d={`M ${o} 120 ${Array(6).fill(`q 10 -6 12 -14 q 2 -8 8 -6`).join(' ')}`} fill="none" stroke={ink} strokeWidth={5} strokeLinecap="round" />) : null}
      {m === 'tumpal' ? [0, 1, 2, 3, 4].map((i) => <g key={i}><path d={`M ${i * 24} 112 L ${i * 24 + 12} 20 L ${i * 24 + 24} 112 Z`} fill={ink} /><path d={`M ${i * 24 + 6} 100 L ${i * 24 + 12} 56 L ${i * 24 + 18} 100 Z`} fill={bg} /></g>) : null}
      {m === 'mega-mendung' ? [0, 1].map((r) => <g key={r} transform={`translate(${r * 40 - 10} ${r * 46 + 10})`}>{[0, 6, 12, 18].map((d) => <path key={d} d={`M ${10 + d} 50 q 0 -${22 - d} ${20 - d / 2} -${22 - d} q 8 -${16 - d / 2} ${24 - d} -4 q ${18 - d} -6 ${22 - d} ${16 - d / 2} q ${12 - d / 2} 4 ${10 - d / 2} ${12 - d / 2} Z`} fill="none" stroke={ink} strokeWidth={3} />)}</g>) : null}
      {m === 'pilin' ? [0, 1].flatMap((i) => [0, 1].map((j) => <path key={`${i}${j}`} transform={`translate(${30 + i * 60} ${30 + j * 60})`} d="M0 0 m -2 0 a 2 2 0 1 1 4 0 a 6 6 0 1 1 -12 0 a 10 10 0 1 1 20 0 a 14 14 0 1 1 -28 0 a 18 18 0 1 1 36 0" fill="none" stroke={ink} strokeWidth={3} />)) : null}
    </svg>
  );
}
function TebakMotif({ record }: P) {
  const [seed] = useSeed();
  const urut = useMemo(() => shuffle(rng(seed), MOTIF), [seed]);
  const [i, setI] = useState(0);
  const [pilih, setPilih] = useState<Motif | null>(null);
  const [benar, setBenar] = useState(0);
  if (i >= urut.length) return <div className="card" role="status"><h2 className="t-heading-2">Selesai</h2><p>Benar {benar} dari {urut.length}. Lihat juga entri motif di <a href="/nusantara?k=motif">Warna Nusantara</a>.</p></div>;
  const m = urut[i]!;
  return (
    <div className="card stack" style={{ gap: 12 }}>
      <p className="t-body-sm">Motif {i + 1} dari {urut.length}. Gambar ini versi sederhana buatan RUPA EDU.</p>
      <GambarMotif m={m} />
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }} role="group" aria-label="Pilih nama motif">
        {MOTIF.map((x) => <button key={x} type="button" disabled={pilih !== null} className={`btn ${pilih && x === m ? 'btn-primary' : x === pilih ? 'btn-danger' : 'btn-secondary'}`}
          onClick={() => { setPilih(x); if (x === m) { setBenar((b) => b + 1); record(benar + 1); } }}>{MOTIF_LABEL[x]}</button>)}
      </div>
      {pilih ? <div className={`notice ${pilih === m ? '' : 'notice-danger'}`} role="status"><strong>{pilih === m ? 'Tepat!' : `Ini motif ${MOTIF_LABEL[m]}.`}</strong> {MOTIF_CIRI[m]}
        <div style={{ marginTop: 8 }}><button type="button" className="btn btn-primary" autoFocus onClick={() => { setI((x) => x + 1); setPilih(null); }}>Berikutnya</button></div></div> : null}
    </div>
  );
}

/* ---------- Pembungkus per permainan ---------- */
export const ARENA = {
  'kuis-kilat': { goal: 'Jawab kuis seni rupa secepat dan setepat mungkin. Jawaban beruntun menambah poin.', steps: ['Baca soal, pilih satu jawaban.', 'Makin cepat menjawab, makin besar bonusnya.', 'Centang "Tanpa batas waktu" bila ingin bermain santai.'], reflection: ['Soal mana yang paling sulit? Apa yang baru kamu pelajari dari pembahasannya?'], total: 8, C: KuisKilat },
  'kartu-memori': { goal: 'Pasangkan istilah seni rupa dengan artinya.', steps: ['Buka dua kartu.', 'Bila istilah dan artinya cocok, kartu tetap terbuka.', 'Selesaikan dengan langkah sesedikit mungkin.'], reflection: ['Istilah mana yang paling mudah kamu ingat? Mengapa?'], total: { sd: 8, smp: 12, sma: 12 }, C: Memori },
  kelompokkan: { goal: 'Masukkan setiap kartu ke kelompok yang tepat.', steps: ['Pilih kelompok untuk setiap kartu.', 'Tekan Periksa.', 'Lanjut ke set berikutnya.'], reflection: ['Apa ciri yang kamu pakai untuk memutuskan kelompoknya?'], total: 0, C: Kelompokkan },
  urutkan: { goal: 'Susun langkah atau tahap dalam urutan yang benar.', steps: ['Pakai tombol ↑ dan ↓ untuk memindahkan.', 'Tekan Periksa urutan.'], reflection: ['Mengapa urutan itu penting pada proses berkarya?'], total: 0, C: Urutkan },
  'teka-teki-silang': { goal: 'Isi teka-teki silang istilah seni rupa dan budaya Nusantara.', steps: ['Klik kotak, ketik huruf.', 'Panah kanan/bawah memilih arah mengetik.', 'Tekan Periksa.'], reflection: ['Petunjuk mana yang membuatmu berpikir paling lama?'], total: 0, C: Tts },
  'cari-kata': { goal: 'Temukan kata-kata seni rupa yang tersembunyi.', steps: ['Pilih huruf pertama sebuah kata.', 'Pilih huruf terakhirnya (mendatar, menurun, atau diagonal).', 'Kata yang benar akan berwarna.'], reflection: ['Strategi apa yang kamu pakai untuk menemukan kata?'], total: 0, C: CariKata },
  'tebak-motif': { goal: 'Kenali motif ragam hias Nusantara dari bentuknya.', steps: ['Amati gambar motif.', 'Pilih namanya.', 'Baca ciri motif setelah menjawab.'], reflection: ['Ciri apa yang paling membantu membedakan motif?'], total: 5, C: TebakMotif },
} as const;
export type ArenaSlug = keyof typeof ARENA;

export function Arena({ game, bank, judul, lab }: { game: ArenaSlug; bank?: BankArena; judul?: string; lab?: string }) {
  const g = ARENA[game];
  const C = g.C;
  const [siap, setSiap] = useState(false);
  useEffect(() => { setSiap(true); }, []);
  const total = bank ? 0 : g.total;
  return <BankCtx.Provider value={bank ?? {}}><LabFrame lab={lab ?? game} goal={judul ? `${judul}. ${g.goal}` : g.goal} steps={[...g.steps]} reflection={[...g.reflection]} total={total} tanpaJenjang={Boolean(bank)}>{(p) => (siap ? <C {...p} /> : <Memuat />)}</LabFrame></BankCtx.Provider>;
}
