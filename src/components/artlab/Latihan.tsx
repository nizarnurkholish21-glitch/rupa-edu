'use client';
// Mode permainan untuk paket latihan per jenjang. Mode lama (kuis, memori, dst.) memakai Arena dengan bank paket;
// Benar/Salah dan Tarik Tambang (dua tim di satu layar proyektor) ada di sini.
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { rng, shuffle } from '@/lib/artlab/common';
import { jawabTambang, keBankArena, soalCepat, tambangAwal, TAMBANG_MENANG, type Paket, type SoalCepat } from '@/lib/artlab/latihan/types';
import type { ModeSlug } from '@/lib/artlab/latihan';
import { Arena, type ArenaSlug } from './Arena';

const KE_ARENA: Partial<Record<ModeSlug, ArenaSlug>> = {
  kuis: 'kuis-kilat', memori: 'kartu-memori', kelompokkan: 'kelompokkan', urutkan: 'urutkan', 'teka-teki-silang': 'teka-teki-silang', 'cari-kata': 'cari-kata',
};

function useAcak() {
  const [seed, setSeed] = useState<number | null>(null);
  useEffect(() => { setSeed(1 + Math.floor(Math.random() * 1e9)); }, []);
  const ulang = useCallback(() => setSeed(1 + Math.floor(Math.random() * 1e9)), []);
  return { seed, ulang };
}
const Memuat = () => <div className="card" aria-busy="true"><p className="muted">Menyiapkan permainan…</p></div>;

/* ---------- Benar atau Salah ---------- */
/** Pernyataan tambahan dari soal rumpang ("… adalah …"): bergantian jawaban benar dan pengecoh. */
function turunanBs(p: Paket): [string, boolean, string][] {
  return p.soal.filter(([q]) => /…\s*$/.test(q) && !/BUKAN/.test(q)).slice(0, 8).map(([q, o, b], i) => {
    const isi = i % 2 === 0 ? o[0]! : o[1 + (i % (o.length - 1))]!;
    return [`${q.replace(/…\s*$/, '').trim()} ${isi}.`, i % 2 === 0, b];
  });
}

const DETIK_BS = 8;
function BenarSalah({ paket }: { paket: Paket }) {
  const { seed, ulang } = useAcak();
  const soal = useMemo(() => (seed ? shuffle(rng(seed), [...paket.bs, ...turunanBs(paket)]) : []), [seed, paket]);
  const [i, setI] = useState(0);
  const [skor, setSkor] = useState(0);
  const [sisa, setSisa] = useState(DETIK_BS);
  const [hasil, setHasil] = useState<null | { benar: boolean; bahas: string }>(null);
  useEffect(() => { setI(0); setSkor(0); setHasil(null); setSisa(DETIK_BS); }, [seed]);
  useEffect(() => {
    if (!seed || hasil || i >= soal.length) return;
    if (sisa <= 0) { setHasil({ benar: false, bahas: `Waktu habis. ${soal[i]![2]}` }); return; }
    const t = setTimeout(() => setSisa((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [sisa, hasil, i, soal, seed]);
  if (!seed) return <Memuat />;
  if (i >= soal.length) return (
    <div className="card stack" style={{ gap: 12, textAlign: 'center' }}>
      <p className="t-heading-2">Skor: {skor} / {soal.length}</p>
      <p className="muted">{skor === soal.length ? 'Sempurna! Coba mode lain.' : skor >= soal.length * 0.7 ? 'Bagus sekali!' : 'Ayo coba lagi, pernyataannya diacak ulang.'}</p>
      <button type="button" className="btn btn-primary" onClick={ulang}>Main lagi</button>
    </div>
  );
  const [q, kunci] = soal[i]!;
  const pilih = (v: boolean) => { if (hasil) return; const ok = v === kunci; if (ok) setSkor((s) => s + 1); setHasil({ benar: ok, bahas: soal[i]![2] }); };
  return (
    <div className="card stack" style={{ gap: 16 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}><span className="t-body-sm muted">Pernyataan {i + 1} dari {soal.length}</span><span className="t-body-sm">Skor {skor}</span></div>
      <div aria-hidden style={{ height: 6, background: 'var(--surface-sunken)', borderRadius: 3 }}><div style={{ height: 6, width: `${(sisa / DETIK_BS) * 100}%`, background: 'var(--indigo)', borderRadius: 3, transition: 'width 1s linear' }} /></div>
      <p style={{ minHeight: 64, fontSize: 24, lineHeight: 1.35, fontWeight: 600 }}>{q}</p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        {([true, false] as const).map((v) => (
          <button key={String(v)} type="button" className="btn" disabled={Boolean(hasil)} onClick={() => pilih(v)}
            style={{ minHeight: 72, fontSize: 22, background: v ? 'var(--daun)' : 'var(--terakota)', color: 'var(--surface)', opacity: hasil && kunci !== v ? 0.45 : 1 }}>
            {v ? '✔ Benar' : '✖ Salah'}
          </button>))}
      </div>
      {hasil ? (
        <div className={hasil.benar ? 'notice' : 'notice notice-danger'} role="status">
          <strong>{hasil.benar ? 'Tepat!' : 'Belum tepat.'}</strong>{hasil.bahas}
          <div style={{ marginTop: 8 }}><button type="button" className="btn btn-primary" autoFocus onClick={() => { setHasil(null); setSisa(DETIK_BS); setI(i + 1); }}>Lanjut</button></div>
        </div>) : null}
    </div>
  );
}

/* ---------- Tarik Tambang ---------- */
function Tim({ nama, warna, soal, kunci, terkunci, onJawab }: { nama: string; warna: string; soal: SoalCepat; kunci: boolean; terkunci: boolean; onJawab: (i: number) => void }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 12, borderRadius: 'var(--radius-md)', border: `3px solid ${warna}`, opacity: terkunci ? 0.4 : 1 }}>
      <strong style={{ color: warna, fontSize: 20 }}>{nama}{terkunci ? ' · terkunci' : ''}</strong>
      {soal.opsi.map((o, k) => (
        <button key={k} type="button" className="btn btn-secondary" disabled={kunci || terkunci} onClick={() => onJawab(k)} style={{ minHeight: 56, fontSize: 18, justifyContent: 'flex-start', textAlign: 'left' }}>
          <span style={{ fontWeight: 700, marginRight: 8 }}>{String.fromCharCode(65 + k)}.</span>{o}
        </button>))}
    </div>
  );
}

function TarikTambang({ paket }: { paket: Paket }) {
  const { seed, ulang } = useAcak();
  const daftar = useMemo(() => (seed ? soalCepat(paket, (xs) => shuffle(rng(seed), xs)) : []), [seed, paket]);
  const [i, setI] = useState(0);
  const [st, setSt] = useState(tambangAwal);
  const [jeda, setJeda] = useState<string | null>(null);
  useEffect(() => { setI(0); setSt(tambangAwal()); setJeda(null); }, [seed]);
  if (!seed) return <Memuat />;
  const soal = daftar[i % daftar.length]!;
  const jawab = (tim: 'a' | 'b', k: number) => {
    const r = jawabTambang(st, tim, k === soal.jawab);
    setSt(r.s);
    if (r.soalSelesai) setJeda(`${k === soal.jawab ? `${tim === 'a' ? 'Tim Merah' : 'Tim Biru'} menarik! ` : 'Kedua tim belum tepat. '}Jawaban: ${soal.opsi[soal.jawab]}. ${soal.bahas}`);
  };
  const pos = (st.posisi / TAMBANG_MENANG) * 40; // persen geser dari tengah
  const tali: CSSProperties = { position: 'absolute', top: '50%', left: 0, right: 0, height: 8, marginTop: -4, background: 'var(--kunyit)', borderRadius: 4 };
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="card" style={{ padding: 16 }}>
        <div style={{ position: 'relative', height: 64 }} aria-label={`Posisi tali ${st.posisi}`}>
          <div style={{ position: 'absolute', left: '10%', top: 0, bottom: 0, width: 3, background: 'var(--terakota)' }} />
          <div style={{ position: 'absolute', right: '10%', top: 0, bottom: 0, width: 3, background: 'var(--indigo)' }} />
          <div style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 1, background: 'var(--line-strong)' }} />
          <div style={tali} />
          <div style={{ position: 'absolute', top: 8, left: `calc(50% + ${pos}% - 24px)`, width: 48, height: 48, borderRadius: 24, background: 'var(--navy)', color: 'var(--on-navy)', display: 'grid', placeItems: 'center', fontSize: 22, transition: 'left .5s ease' }}>🎀</div>
        </div>
        <div className="row" style={{ justifyContent: 'space-between' }}><strong style={{ color: 'var(--terakota)' }}>Tim Merah</strong><span className="t-body-sm muted">Capai garis tim untuk menang</span><strong style={{ color: 'var(--indigo)' }}>Tim Biru</strong></div>
      </div>
      {st.selesai ? (
        <div className="card stack" style={{ textAlign: 'center', gap: 12 }}>
          <p className="t-heading-1">{st.pemenang === 'a' ? 'Tim Merah' : 'Tim Biru'} menang! 🎉</p>
          <button type="button" className="btn btn-primary" onClick={ulang}>Main lagi</button>
        </div>
      ) : (
        <>
          <p className="t-heading-2" style={{ textAlign: 'center' }}>{soal.q}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
            <Tim nama="Tim Merah" warna="var(--terakota)" soal={soal} kunci={Boolean(jeda)} terkunci={st.terkunci.includes('a')} onJawab={(k) => jawab('a', k)} />
            <Tim nama="Tim Biru" warna="var(--indigo)" soal={soal} kunci={Boolean(jeda)} terkunci={st.terkunci.includes('b')} onJawab={(k) => jawab('b', k)} />
          </div>
          {jeda ? (
            <div className="notice" role="status"><strong>Pembahasan</strong>{jeda}
              <div style={{ marginTop: 8 }}><button type="button" className="btn btn-primary" autoFocus onClick={() => { setJeda(null); setI(i + 1); }}>Soal berikutnya</button></div>
            </div>) : null}
        </>
      )}
      <p className="t-body-sm muted">Tayangkan di proyektor atau papan interaktif. Wakil tiap tim maju bergantian; tim yang lebih dulu benar menarik tali. Jawaban salah mengunci tim itu sampai soal berikutnya.</p>
    </div>
  );
}

export function MainLatihan({ paket, mode }: { paket: Paket; mode: ModeSlug }) {
  if (mode === 'benar-salah') return <BenarSalah paket={paket} />;
  if (mode === 'tarik-tambang') return <TarikTambang paket={paket} />;
  const game = KE_ARENA[mode];
  return game ? <Arena game={game} bank={keBankArena(paket)} judul={paket.judul} lab={`latihan-${paket.slug}-${mode}`} /> : null;
}
