'use client';
// Main Bersama: layar guru (Host) dan HP siswa (Pemain) terhubung lewat kanal Supabase Realtime (broadcast + presence).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { browserSupabase } from '@/lib/supabase/browser';
import { soalDariBab, type SoalBab } from '@/app/art-lab/bersama/actions';
import { rng, shuffle } from '@/lib/artlab/common';
import { JENJANG, PAKET, soalCepat } from '@/lib/artlab/latihan';
import {
  BATAS_DETIK, buatKode, kanal, kodeValid, MAKS_PEMAIN, nilaiSoal, papanSkor, rapikanNama,
  type PesanHost, type PesanPemain, type Pemain, type SoalMain,
} from '@/lib/artlab/bersama';

interface Cfg { supabaseUrl: string; anonKey: string }
const WARNA = ['var(--terakota)', 'var(--indigo)', 'var(--kunyit)', 'var(--daun)', 'var(--navy)'];
const BENTUK = ['▲', '◆', '●', '■', '★'];
const JUMLAH_SOAL = 10;

function Opsi({ i, teks, onClick, redup, besar }: { i: number; teks?: string; onClick?: () => void; redup?: boolean; besar?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick}
      style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: besar ? 120 : 72, padding: '12px 16px', borderRadius: 'var(--radius-md)', border: 0,
        background: WARNA[i % 5], color: i % 5 === 2 ? 'var(--navy)' : 'var(--surface)', fontSize: besar ? 44 : 20, fontWeight: 700, textAlign: 'left', opacity: redup ? 0.35 : 1, cursor: onClick ? 'pointer' : 'default' }}>
      <span aria-hidden style={{ fontSize: besar ? 48 : 26 }}>{BENTUK[i % 5]}</span>
      {teks ? <span>{teks}</span> : <span className="sr-only">Pilihan {String.fromCharCode(65 + i)}</span>}
    </button>
  );
}

/* ================================================================ Host (layar guru) */
export interface BabPilihan { id: string; label: string }
export function Host({ supabaseUrl, anonKey, bab = [] }: Cfg & { bab?: BabPilihan[] }) {
  const [jenjang, setJenjang] = useState(JENJANG[0]!.id);
  const [slug, setSlug] = useState('');
  const [kode, setKode] = useState<string | null>(null);
  const [fase, setFase] = useState<'pilih' | 'lobi' | 'soal' | 'hasil' | 'selesai'>('pilih');
  const [pemain, setPemain] = useState<Pemain[]>([]);
  const [i, setI] = useState(0);
  const [sisa, setSisa] = useState(BATAS_DETIK);
  const ch = useRef<RealtimeChannel | null>(null);
  const jawaban = useRef<PesanPemain[]>([]);
  const [nJawab, setNJawab] = useState(0);
  const keluarkan = useRef(new Set<string>());
  const paketList = PAKET.filter((p) => p.jenjang === jenjang);
  const paket = PAKET.find((p) => p.slug === slug) ?? paketList[0];
  const [sumber, setSumber] = useState<'paket' | 'bab'>('paket');
  const [babId, setBabId] = useState(bab[0]?.id ?? '');
  const [dariBab, setDariBab] = useState<SoalBab[] | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const soal = useMemo<(SoalMain & Partial<SoalBab>)[]>(() => {
    if (!kode) return [];
    if (dariBab) return shuffle(rng(Number(kode)), dariBab).slice(0, JUMLAH_SOAL);
    return paket ? soalCepat(paket, (xs) => shuffle(rng(Number(kode)), xs)).slice(0, JUMLAH_SOAL) : [];
  }, [kode, paket, dariBab]);
  const judulMain = dariBab ? bab.find((b) => b.id === babId)?.label : paket?.judul;

  const kirim = useCallback((p: PesanHost) => { void ch.current?.send({ type: 'broadcast', event: 'host', payload: p }); }, []);

  const buka = async () => {
    setGalat(null);
    if (sumber === 'bab') {
      setSibuk(true);
      const r = await soalDariBab(babId);
      setSibuk(false);
      if (!r.soal) { setGalat(r.error ?? 'Gagal memuat soal.'); return; }
      setDariBab(r.soal);
    } else setDariBab(null);
    const k = buatKode();
    const c = browserSupabase(supabaseUrl, anonKey).channel(kanal(k), { config: { broadcast: { self: false } } });
    c.on('presence', { event: 'sync' }, () => {
      const st = c.presenceState() as Record<string, { nama?: string }[]>;
      setPemain((lama) => {
        const ada = Object.entries(st).filter(([id]) => !keluarkan.current.has(id)).slice(0, MAKS_PEMAIN);
        return ada.map(([id, m]) => lama.find((p) => p.id === id) ?? { id, nama: m[0]?.nama ?? '?', skor: 0, beruntun: 0 });
      });
    });
    c.on('broadcast', { event: 'pemain' }, ({ payload }: { payload: unknown }) => {
      const p = payload as PesanPemain;
      if (p?.t === 'jawab' && !keluarkan.current.has(p.id)) { jawaban.current.push(p); setNJawab(new Set(jawaban.current.filter((j) => j.i === p.i).map((j) => j.id)).size); }
    });
    c.subscribe();
    ch.current = c; setKode(k); setFase('lobi');
  };
  useEffect(() => () => { void ch.current?.unsubscribe(); }, []);

  const mulaiSoal = useCallback((n: number) => {
    const s = soal[n]!;
    jawaban.current = []; setNJawab(0); setI(n); setSisa(BATAS_DETIK); setFase('soal');
    kirim({ t: 'soal', i: n, total: soal.length, q: s.q, opsi: s.opsi, batas: BATAS_DETIK });
  }, [kirim, soal]);

  const tutupSoal = useCallback(() => {
    const s = soal[i]!;
    const baru = nilaiSoal(pemain, jawaban.current.filter((j) => j.i === i), s.jawab, BATAS_DETIK);
    setPemain(baru);
    kirim({ t: 'hasil', i, jawab: s.jawab, bahas: s.bahas, skor: Object.fromEntries(baru.map((x) => [x.id, x.skor])) });
    setFase('hasil');
  }, [i, kirim, soal, pemain]);

  useEffect(() => {
    if (fase !== 'soal') return;
    if (sisa <= 0 || (pemain.length > 0 && nJawab >= pemain.length)) { tutupSoal(); return; }
    const t = setTimeout(() => setSisa((x) => x - 1), 1000);
    return () => clearTimeout(t);
  }, [fase, sisa, nJawab, pemain.length, tutupSoal]);

  const selesai = () => { const papan = papanSkor(pemain).map(({ id, nama, skor }) => ({ id, nama, skor })); kirim({ t: 'selesai', papan }); setFase('selesai'); };
  const keluar = (id: string) => { keluarkan.current.add(id); kirim({ t: 'keluar', id }); setPemain((p) => p.filter((x) => x.id !== id)); };

  if (fase === 'pilih') return (
    <div className="card stack" style={{ gap: 16, maxWidth: 720 }}>
      {bab.length ? (
        <div className="row" role="radiogroup" aria-label="Sumber soal" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button type="button" role="radio" aria-checked={sumber === 'paket'} className={sumber === 'paket' ? 'chip chip-active' : 'chip'} onClick={() => setSumber('paket')}>Latihan Art Lab</button>
          <button type="button" role="radio" aria-checked={sumber === 'bab'} className={sumber === 'bab' ? 'chip chip-active' : 'chip'} onClick={() => setSumber('bab')}>Bab dari Bank Soal</button>
        </div>) : null}
      {sumber === 'bab' ? (
        <>
          <div className="field"><label htmlFor="b-bab">Bab yang sedang dibahas</label>
            <select id="b-bab" value={babId} onChange={(e) => setBabId(e.target.value)}>
              {bab.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
            </select></div>
          <p className="notice t-body-sm"><strong>Perhatian</strong>Kunci dan pembahasan tampil setelah tiap soal. Soal yang sudah dimainkan sebaiknya tidak dipakai lagi untuk ulangan.</p>
        </>
      ) : (
        <>
          <div className="field"><label htmlFor="b-jenjang">Jenjang</label>
            <select id="b-jenjang" value={jenjang} onChange={(e) => { setJenjang(e.target.value as typeof jenjang); setSlug(''); }}>
              {JENJANG.map((j) => <option key={j.id} value={j.id}>{j.label}</option>)}
            </select></div>
          <div className="field"><label htmlFor="b-topik">Topik</label>
            <select id="b-topik" value={paket?.slug} onChange={(e) => setSlug(e.target.value)}>
              {paketList.map((p) => <option key={p.slug} value={p.slug}>{p.judul}</option>)}
            </select></div>
        </>
      )}
      <p className="t-body-sm muted">{JUMLAH_SOAL} soal, {BATAS_DETIK} detik per soal. Nama siswa hanya nama panggilan dan tidak disimpan.</p>
      {galat ? <p className="notice notice-danger" role="alert">{galat}</p> : null}
      <button type="button" className="btn btn-primary" disabled={sibuk} onClick={() => void buka()}>{sibuk ? 'Memuat soal…' : 'Buka ruang permainan'}</button>
    </div>
  );

  const papan = papanSkor(pemain);
  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="card row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        <div><span className="t-body-sm muted">Buka di HP:</span> <strong style={{ fontSize: 22 }}>{typeof window !== 'undefined' ? window.location.host : ''}/ikut</strong></div>
        <div style={{ fontSize: 40, fontWeight: 800, letterSpacing: '.12em' }} aria-label={`Kode ${kode}`}>{kode}</div>
        <span className="badge">{pemain.length} pemain</span>
      </div>

      {fase === 'lobi' ? (
        <div className="card stack" style={{ gap: 16 }}>
          <p className="t-heading-2">{judulMain}</p>
          {pemain.length ? (
            <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {pemain.map((p) => <li key={p.id}><button type="button" className="chip" title="Klik untuk mengeluarkan" onClick={() => keluar(p.id)}>{p.nama} ✕</button></li>)}
            </ul>) : <p className="muted">Menunggu siswa bergabung…</p>}
          <p className="t-body-sm muted">Klik nama untuk mengeluarkan pemain yang namanya tidak pantas.</p>
          <button type="button" className="btn btn-primary" disabled={!pemain.length} onClick={() => mulaiSoal(0)}>Mulai</button>
        </div>
      ) : null}

      {fase === 'soal' || fase === 'hasil' ? (() => { const s = soal[i]!; return (
        <div className="stack" style={{ gap: 16 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="muted">Soal {i + 1} / {soal.length}</span>
            {fase === 'soal' ? <span style={{ fontSize: 28, fontWeight: 800 }}>{sisa}s · {nJawab}/{pemain.length} menjawab</span> : null}
          </div>
          {s.stimulus || s.gambar?.length ? (
            <div className="card" style={{ display: 'grid', gap: 12, gridTemplateColumns: s.gambar?.length ? 'repeat(auto-fit, minmax(240px, 1fr))' : '1fr' }}>
              {s.stimulus ? <p style={{ fontSize: 18, lineHeight: 1.5, whiteSpace: 'pre-line' }}>{s.stimulus}</p> : null}
              {s.gambar?.map((g, k) => <div key={k} style={{ maxHeight: 320, overflow: 'hidden' }} dangerouslySetInnerHTML={{ __html: g }} />)}
            </div>) : null}
          <p style={{ fontSize: 'clamp(22px, 3vw, 36px)', fontWeight: 700, lineHeight: 1.25 }}>{s.q}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
            {s.opsi.map((o, k) => <Opsi key={k} i={k} teks={o} redup={fase === 'hasil' && k !== s.jawab} />)}
          </div>
          {fase === 'hasil' ? (
            <div className="card stack" style={{ gap: 12 }}>
              <p><strong>Jawaban: {s.opsi[s.jawab]}.</strong> {s.bahas}</p>
              <ol style={{ paddingLeft: 20 }}>{papan.slice(0, 5).map((p) => <li key={p.id} style={{ fontSize: 20 }}><strong>{p.nama}</strong> · {p.skor}</li>)}</ol>
              {i + 1 < soal.length ? <button type="button" className="btn btn-primary" onClick={() => mulaiSoal(i + 1)}>Soal berikutnya</button>
                : <button type="button" className="btn btn-primary" onClick={selesai}>Lihat juara</button>}
            </div>) : <button type="button" className="btn btn-secondary" onClick={tutupSoal}>Tutup soal sekarang</button>}
        </div>); })() : null}

      {fase === 'selesai' ? (
        <div className="card stack" style={{ gap: 12, textAlign: 'center' }}>
          <p className="t-heading-1">Juara 🏆</p>
          {papan.slice(0, 3).map((p, k) => <p key={p.id} style={{ fontSize: [40, 30, 24][k], fontWeight: 800 }}>{['🥇', '🥈', '🥉'][k]} {p.nama} · {p.skor}</p>)}
          <button type="button" className="btn btn-secondary" onClick={() => window.location.reload()}>Permainan baru</button>
        </div>) : null}
    </div>
  );
}

/* ================================================================ Pemain (HP siswa) */
export function PemainHP({ supabaseUrl, anonKey, kodeAwal }: Cfg & { kodeAwal?: string }) {
  const [kode, setKode] = useState(kodeAwal ?? '');
  const [nama, setNama] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const [status, setStatus] = useState<'masuk' | 'tunggu' | 'soal' | 'dijawab' | 'hasil' | 'selesai' | 'keluar'>('masuk');
  const [soal, setSoal] = useState<Extract<PesanHost, { t: 'soal' }> | null>(null);
  const [pilihan, setPilihan] = useState<number | null>(null);
  const [hasil, setHasil] = useState<{ benar: boolean; skor: number; bahas: string } | null>(null);
  const [papan, setPapan] = useState<{ id: string; nama: string; skor: number }[]>([]);
  const id = useRef('');
  const ch = useRef<RealtimeChannel | null>(null);
  const t0 = useRef(0);
  const pilihRef = useRef<number | null>(null);
  useEffect(() => () => { void ch.current?.unsubscribe(); }, []);

  const gabung = (e: React.FormEvent) => {
    e.preventDefault();
    const n = rapikanNama(nama);
    if (!kodeValid(kode.trim())) return setGalat('Kode berisi 6 angka dari layar guru.');
    if (!n) return setGalat('Nama panggilan 2–16 huruf.');
    id.current = crypto.randomUUID();
    const c = browserSupabase(supabaseUrl, anonKey).channel(kanal(kode.trim()), { config: { broadcast: { self: false }, presence: { key: id.current } } });
    c.on('broadcast', { event: 'host' }, ({ payload }: { payload: unknown }) => {
      const p = payload as PesanHost;
      if (p.t === 'soal') { setSoal(p); setPilihan(null); pilihRef.current = null; setHasil(null); t0.current = performance.now(); setStatus('soal'); }
      if (p.t === 'hasil') {
        const benar = pilihRef.current === p.jawab;
        setHasil({ benar, skor: p.skor[id.current] ?? 0, bahas: p.bahas }); setStatus('hasil');
      }
      if (p.t === 'selesai') { setPapan(p.papan); setStatus('selesai'); }
      if (p.t === 'keluar' && p.id === id.current) { void c.unsubscribe(); setStatus('keluar'); }
    });
    c.subscribe((s: string) => { if (s === 'SUBSCRIBED') { void c.track({ nama: n }); setGalat(null); setStatus('tunggu'); } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') setGalat('Tidak bisa terhubung. Periksa internet lalu coba lagi.'); });
    ch.current = c;
  };

  const jawab = (k: number) => {
    if (!soal || pilihRef.current !== null) return;
    pilihRef.current = k; setPilihan(k); setStatus('dijawab');
    const msg: PesanPemain = { t: 'jawab', id: id.current, i: soal.i, k, ms: Math.round(performance.now() - t0.current) };
    void ch.current?.send({ type: 'broadcast', event: 'pemain', payload: msg });
  };

  const kotak = { minHeight: '60vh', display: 'grid', placeItems: 'center', textAlign: 'center' as const };
  if (status === 'masuk') return (
    <form className="card stack" onSubmit={gabung} style={{ gap: 14, maxWidth: 420, margin: '0 auto' }}>
      <div className="field"><label htmlFor="p-kode">Kode permainan</label>
        <input id="p-kode" inputMode="numeric" autoComplete="off" maxLength={6} value={kode} onChange={(e) => setKode(e.target.value.replace(/\D/g, ''))} style={{ fontSize: 28, letterSpacing: '.2em', textAlign: 'center' }} /></div>
      <div className="field"><label htmlFor="p-nama">Nama panggilanmu</label>
        <input id="p-nama" autoComplete="off" maxLength={16} value={nama} onChange={(e) => setNama(e.target.value)} />
        <span className="hint">Cukup nama panggilan. Tidak disimpan.</span></div>
      {galat ? <p className="notice notice-danger" role="alert">{galat}</p> : null}
      <button className="btn btn-primary" type="submit" style={{ minHeight: 52, fontSize: 18 }}>Gabung</button>
    </form>
  );
  if (status === 'tunggu') return <div style={kotak}><div><p className="t-heading-2">Kamu sudah masuk! 🎉</p><p className="muted">Lihat namamu di layar. Tunggu guru memulai…</p></div></div>;
  if (status === 'keluar') return <div style={kotak}><p className="t-heading-3">Kamu dikeluarkan dari permainan oleh guru.</p></div>;
  if ((status === 'soal' || status === 'dijawab') && soal) return (
    <div className="stack" style={{ gap: 12 }}>
      <p className="muted t-body-sm">Soal {soal.i + 1} / {soal.total}</p>
      <p style={{ fontSize: 18, fontWeight: 600 }}>{soal.q}</p>
      <div style={{ display: 'grid', gridTemplateColumns: soal.opsi.length > 2 ? '1fr 1fr' : '1fr', gap: 10 }}>
        {soal.opsi.map((o, k) => <Opsi key={k} i={k} teks={o} redup={pilihan !== null && pilihan !== k} onClick={status === 'soal' ? () => jawab(k) : undefined} />)}
      </div>
      {status === 'dijawab' ? <p className="muted" style={{ textAlign: 'center' }}>Jawaban terkirim. Tunggu hasilnya…</p> : null}
    </div>
  );
  if (status === 'hasil' && hasil) return (
    <div style={{ ...kotak, background: hasil.benar ? 'color-mix(in srgb, var(--daun) 18%, transparent)' : 'color-mix(in srgb, var(--terakota) 16%, transparent)', borderRadius: 'var(--radius-lg)', padding: 20 }}>
      <div className="stack" style={{ gap: 8 }}>
        <p className="t-heading-1">{hasil.benar ? 'Benar! ✔' : pilihan === null ? 'Waktu habis' : 'Belum tepat ✖'}</p>
        <p style={{ fontSize: 22, fontWeight: 700 }}>Skor: {hasil.skor}</p>
        <p className="muted">{hasil.bahas}</p>
      </div>
    </div>
  );
  if (status === 'selesai') {
    const r = papan.findIndex((p) => p.id === id.current);
    return <div style={kotak}><div className="stack" style={{ gap: 8 }}><p className="t-heading-1">{r === 0 ? 'Juara 1! 🏆' : r >= 0 ? `Peringkat ${r + 1}` : 'Selesai'}</p>{r >= 0 ? <p style={{ fontSize: 22 }}>Skor {papan[r]!.skor}</p> : null}<p className="muted">Terima kasih sudah bermain!</p></div></div>;
  }
  return null;
}
