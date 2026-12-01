'use client';
// Slide interaktif khusus guru untuk satu pertemuan: ditayangkan di proyektor dari akun guru.
// Tombol panah / klik / remote presenter untuk berpindah, F = layar penuh, N = catatan guru, poin materi muncul satu per satu.
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { LABS } from '@/lib/artlab/labs';
import { KUNCI_LABEL, LETTER, type Doa, type PertemuanPaket, type SoalNorm } from '@/lib/modul/paket';

type Slide =
  | { kind: 'cover' } | { kind: 'doa'; doa: Doa; title: string } | { kind: 'section'; title: string; sub: string }
  | { kind: 'soal'; test: 'Pretest' | 'Posttest'; s: SoalNorm; n: number; total: number }
  | { kind: 'aktivitas' } | { kind: 'video' } | { kind: 'materi'; i: number } | { kind: 'referensi' } | { kind: 'permainan' } | { kind: 'instruksi' } | { kind: 'selesai' };

function build(m: PertemuanPaket): { slide: Slide; section: string }[] {
  const out: { slide: Slide; section: string }[] = [{ slide: { kind: 'cover' }, section: 'Pembuka' }];
  if (m.doa_pembuka.latin || m.doa_pembuka.arab) out.push({ slide: { kind: 'doa', doa: m.doa_pembuka, title: m.doa_pembuka.judul || 'Doa sebelum belajar' }, section: 'Pembuka' });
  if (m.pretest.length) {
    out.push({ slide: { kind: 'section', title: 'Pretest', sub: `${m.pretest.length} soal · untuk mengetahui pengetahuan awal` }, section: 'Pretest' });
    m.pretest.forEach((s, i) => out.push({ slide: { kind: 'soal', test: 'Pretest', s, n: i + 1, total: m.pretest.length }, section: 'Pretest' }));
  }
  if (m.aktivitas.langkah.length) out.push({ slide: { kind: 'aktivitas' }, section: 'Aktivitas' });
  if (m.video.length) out.push({ slide: { kind: 'video' }, section: 'Video' });
  m.slide_materi.forEach((_, i) => out.push({ slide: { kind: 'materi', i }, section: 'Materi' }));
  if (m.referensi_karya.length) out.push({ slide: { kind: 'referensi' }, section: 'Referensi' });
  if (m.permainan.nama) out.push({ slide: { kind: 'permainan' }, section: 'Permainan' });
  if (m.instruksi.length) out.push({ slide: { kind: 'instruksi' }, section: 'Instruksi' });
  if (m.posttest.length) {
    out.push({ slide: { kind: 'section', title: 'Posttest', sub: `${m.posttest.length} soal` }, section: 'Posttest' });
    m.posttest.forEach((s, i) => out.push({ slide: { kind: 'soal', test: 'Posttest', s, n: i + 1, total: m.posttest.length }, section: 'Posttest' }));
  }
  if (m.doa_penutup.latin || m.doa_penutup.arab) out.push({ slide: { kind: 'doa', doa: m.doa_penutup, title: m.doa_penutup.judul || 'Doa penutup' }, section: 'Penutup' });
  out.push({ slide: { kind: 'selesai' }, section: 'Penutup' });
  return out;
}

function Timer({ minutes, label }: { minutes: number; label: string }) {
  const [left, setLeft] = useState(minutes * 60);
  const [run, setRun] = useState(false);
  useEffect(() => { setLeft(minutes * 60); setRun(false); }, [minutes, label]);
  useEffect(() => {
    if (!run) return;
    const t = setInterval(() => setLeft((s) => (s <= 1 ? (setRun(false), 0) : s - 1)), 1000);
    return () => clearInterval(t);
  }, [run]);
  if (!minutes) return null;
  const mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, '0');
  return (
    <span style={{ gap: 8, alignItems: 'center', display: 'inline-flex', fontSize: 16, verticalAlign: 'middle' }}>
      <span aria-live="off" style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700, fontSize: 22, color: left === 0 ? 'var(--terakota)' : 'inherit' }}>{mm}:{ss}</span>
      <button type="button" className="btn btn-secondary" onClick={(e) => { e.stopPropagation(); setRun((r) => !r); }}>{run ? 'Jeda' : left === 0 ? 'Selesai' : 'Mulai'} <span className="sr-only">waktu {label}</span></button>
      <button type="button" className="btn btn-secondary" onClick={(e) => { e.stopPropagation(); setLeft(minutes * 60); setRun(false); }}>Ulang</button>
    </span>
  );
}

function Soal({ s, test, n, total }: { s: SoalNorm; test: string; n: number; total: number }) {
  const [pick, setPick] = useState<number | null>(null);
  const [show, setShow] = useState(false);
  useEffect(() => { setPick(null); setShow(false); }, [s]);
  const opts = s.jenis === 'pilihan_ganda' ? s.pilihan : s.jenis === 'benar_salah' ? ['Benar', 'Salah'] : [];
  const correct = s.jenis === 'pilihan_ganda' ? (s.kunci as number) : s.jenis === 'benar_salah' ? (s.kunci === 'benar' ? 0 : 1) : -1;
  return (
    <div className="stack" style={{ gap: 24 }}>
      <p className="t-body muted">{test} · soal {n} dari {total}</p>
      <p style={{ fontSize: 'clamp(22px, 3vw, 40px)', lineHeight: 1.3, fontWeight: 600 }}>{s.soal}</p>
      {opts.length ? (
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
          {opts.map((o, i) => {
            const state = show ? (i === correct ? 'benar' : pick === i ? 'salah' : '') : pick === i ? 'pilih' : '';
            return (
              <button key={i} type="button" onClick={(e) => { e.stopPropagation(); setPick(i); }} aria-pressed={pick === i}
                style={{ textAlign: 'left', padding: '16px 20px', borderRadius: 12, font: 'inherit', fontSize: 'clamp(18px, 2.2vw, 28px)', cursor: 'pointer', color: 'var(--ink)',
                  background: state === 'benar' ? 'var(--surface-sunken)' : 'var(--surface-raised)',
                  border: `3px solid ${state === 'benar' ? 'var(--daun)' : state === 'salah' ? 'var(--terakota)' : state === 'pilih' ? 'var(--indigo)' : 'var(--line-strong)'}` }}>
                <strong>{s.jenis === 'pilihan_ganda' ? `${LETTER(i)}. ` : ''}</strong>{o}{state === 'benar' ? ' ✓' : state === 'salah' ? ' ✗' : ''}
              </button>
            );
          })}
        </div>
      ) : <p className="t-body muted">Isian: murid menjawab di kertas atau secara lisan.</p>}
      <div className="row" style={{ gap: 12, alignItems: 'center' }}>
        <button type="button" className="btn btn-primary" onClick={(e) => { e.stopPropagation(); setShow((v) => !v); }}>{show ? 'Sembunyikan jawaban' : 'Tampilkan jawaban'}</button>
      </div>
      {show ? <div className="notice" role="status"><strong>Jawaban: {KUNCI_LABEL(s)}</strong>{s.pembahasan ? <span style={{ display: 'block', marginTop: 4 }}>{s.pembahasan}</span> : null}</div> : null}
    </div>
  );
}

function DoaView({ doa, title }: { doa: Doa; title: string }) {
  return (
    <div className="stack" style={{ gap: 20, textAlign: 'center', alignItems: 'center' }}>
      <h2 style={{ fontSize: 'clamp(28px, 4vw, 52px)' }}>{title}</h2>
      {doa.arab ? <p lang="ar" dir="rtl" style={{ fontSize: 'clamp(28px, 4vw, 56px)', lineHeight: 1.8 }}>{doa.arab}</p> : null}
      {doa.latin ? <p style={{ fontSize: 'clamp(20px, 2.4vw, 32px)', fontStyle: 'italic' }}>{doa.latin}</p> : null}
      {doa.arti ? <p style={{ fontSize: 'clamp(18px, 2vw, 26px)', maxWidth: '50ch' }}>Artinya: {doa.arti}</p> : null}
      {doa.sumber ? <p className="t-body-sm muted">Sumber: {doa.sumber}</p> : null}
    </div>
  );
}

const H = ({ children }: { children: ReactNode }) => <h2 style={{ fontSize: 'clamp(28px, 4vw, 56px)', lineHeight: 1.15, marginBottom: 24 }}>{children}</h2>;
const big = { fontSize: 'clamp(20px, 2.4vw, 32px)', lineHeight: 1.4 } as const;

export function SlideDeck({ m, bab, kelas, backHref, total }: { m: PertemuanPaket; bab: string; kelas: string; backHref: string; total: number }) {
  const slides = useMemo(() => build(m), [m]);
  const [i, setI] = useState(0);
  const [step, setStep] = useState(0); // poin materi yang sudah ditampilkan
  const [notes, setNotes] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const cur = slides[i]!.slide;
  const points = cur.kind === 'materi' ? m.slide_materi[cur.i]!.poin.length : 0;

  const go = useCallback((d: number) => {
    if (d > 0 && cur.kind === 'materi' && step < points) { setStep((s) => s + 1); return; }
    setI((x) => { const n = Math.min(slides.length - 1, Math.max(0, x + d)); return n; });
    setStep(d < 0 ? 99 : 0);
  }, [cur.kind, step, points, slides.length]);
  const full = useCallback(() => { if (document.fullscreenElement) void document.exitFullscreen(); else void ref.current?.requestFullscreen?.(); }, []);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input,textarea,select')) return;
      if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); go(1); }
      else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); go(-1); }
      else if (e.key === 'f' || e.key === 'F') full();
      else if (e.key === 'n' || e.key === 'N') setNotes((v) => !v);
      else if (e.key === 'Home') { setI(0); setStep(0); } else if (e.key === 'End') { setI(slides.length - 1); setStep(0); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [go, full, slides.length]);

  const sections = [...new Set(slides.map((s) => s.section))];
  const lab = m.permainan.art_lab ? LABS.find((l) => l.slug === m.permainan.art_lab) : undefined;
  let body: ReactNode = null, note = '';
  switch (cur.kind) {
    case 'cover': body = (
      <div className="stack" style={{ gap: 16 }}>
        <p className="t-body muted">{bab}{kelas ? ` · Kelas ${kelas}` : ''} · Pertemuan {m.ke} dari {total}</p>
        <h1 style={{ fontSize: 'clamp(36px, 6vw, 80px)', lineHeight: 1.05 }}>{m.judul}</h1>
        {m.tujuan.length ? <><p className="t-body muted" style={{ marginTop: 16 }}>Tujuan hari ini</p><ul style={{ ...big, paddingLeft: 28 }}>{m.tujuan.map((t, j) => <li key={j}>{t}</li>)}</ul></> : null}
      </div>); break;
    case 'doa': body = <DoaView doa={cur.doa} title={cur.title} />; break;
    case 'section': body = <div className="stack" style={{ gap: 12, textAlign: 'center' }}><h2 style={{ fontSize: 'clamp(40px, 7vw, 96px)' }}>{cur.title}</h2><p style={big} className="muted">{cur.sub}</p></div>; break;
    case 'soal': body = <Soal s={cur.s} test={cur.test} n={cur.n} total={cur.total} />; break;
    case 'aktivitas': body = (
      <div><H>Aktivitas hari ini</H>
        <ol style={{ ...big, paddingLeft: 32, display: 'grid', gap: 12 }}>{m.aktivitas.langkah.map((l, j) => <li key={j}><span>{l.nama}</span>{l.menit ? <span className="muted"> · {l.menit} menit </span> : null}{l.menit ? <Timer minutes={l.menit} label={l.nama} /> : null}</li>)}</ol>
        {m.aktivitas.alat.length ? <p style={{ ...big, marginTop: 24 }}><strong>Siapkan:</strong> {m.aktivitas.alat.join(', ')}</p> : null}
      </div>); break;
    case 'video': body = (
      <div><H>Video pemantik</H>
        <ul className="list-plain">{m.video.map((v, j) => (
          <li key={j} className="card" style={big}>
            <strong>{v.judul}</strong>{v.kanal ? <span className="muted"> · {v.kanal}</span> : null}{v.durasi ? <span className="muted"> ({v.durasi})</span> : null}
            <div style={{ marginTop: 12 }}>{v.url ? <a className="btn btn-primary" href={v.url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>Putar di tab baru</a> : <span className="t-body muted">Tautan belum ada. Kata kunci pencarian: {v.kata_kunci || v.judul}</span>}</div>
          </li>))}</ul>
        <p className="t-body-sm muted" style={{ marginTop: 16 }}>Setelah menonton: tanyakan &quot;Apa yang kalian perhatikan? Apa yang membuat kalian penasaran?&quot;</p>
      </div>); break;
    case 'materi': {
      const s = m.slide_materi[cur.i]!; note = s.catatan_guru;
      body = (
        <div><p className="t-body muted">Materi {cur.i + 1} dari {m.slide_materi.length}</p><H>{s.judul}</H>
          <ul style={{ ...big, paddingLeft: 32, display: 'grid', gap: 14 }}>{s.poin.map((t, j) => <li key={j} style={{ opacity: j < step ? 1 : 0, transition: 'opacity .3s' }} aria-hidden={j >= step}>{t}</li>)}</ul>
          {step >= s.poin.length && s.pertanyaan ? <div className="notice" style={{ ...big, marginTop: 28 }}><strong>Coba pikirkan</strong>{s.pertanyaan}</div> : null}
          {step < s.poin.length ? <p className="t-body-sm muted" style={{ marginTop: 16 }}>Tekan → untuk poin berikutnya ({step}/{s.poin.length}).</p> : null}
          {s.saran_gambar ? <p className="t-body-sm muted" style={{ marginTop: 12 }}>Gambar yang disarankan: {s.saran_gambar}</p> : null}
        </div>);
      break;
    }
    case 'referensi': body = (
      <div><H>Contoh dan referensi karya</H>
        <ul className="list-plain" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>{m.referensi_karya.map((r, j) => (
          <li key={j} className="card" style={{ fontSize: 'clamp(18px, 2vw, 24px)' }}><strong>{r.judul}</strong><br />{r.pembuat}{r.tahun ? ` (${r.tahun})` : ''}<br />
            <span className="t-body-sm muted">Sumber: {r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>{r.sumber}</a> : r.sumber}</span></li>))}</ul>
      </div>); break;
    case 'permainan': body = (
      <div><H>Permainan: {m.permainan.nama}</H>
        <ol style={{ ...big, paddingLeft: 32, display: 'grid', gap: 10 }}>{m.permainan.cara.map((c, j) => <li key={j}>{c}</li>)}</ol>
        <div className="row" style={{ gap: 16, marginTop: 24, alignItems: 'center' }}>
          {m.permainan.menit ? <Timer minutes={m.permainan.menit} label="permainan" /> : null}
          {lab ? <a className="btn btn-primary" href={`/art-lab/${lab.slug}`} target="_blank" rel="noopener" onClick={(e) => e.stopPropagation()}>Buka {lab.title}</a> : null}
        </div>
      </div>); break;
    case 'instruksi': body = <div><H>Instruksi</H><ol style={{ ...big, paddingLeft: 32, display: 'grid', gap: 12 }}>{m.instruksi.map((t, j) => <li key={j}>{t}</li>)}</ol></div>; break;
    case 'selesai': body = <div className="stack" style={{ gap: 16, textAlign: 'center' }}><h2 style={{ fontSize: 'clamp(36px, 6vw, 80px)' }}>Terima kasih</h2><p style={big} className="muted">Jazakumullahu khairan. Sampai jumpa di pertemuan berikutnya.</p></div>; break;
  }

  return (
    <div ref={ref} style={{ background: 'var(--surface)', color: 'var(--ink)', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div className="row" style={{ gap: 8, padding: '8px 16px', alignItems: 'center', borderBottom: '1px solid var(--line)' }}>
        <Link href={backHref} className="t-body-sm">← Keluar</Link>
        <label className="sr-only" htmlFor="bagian">Lompat ke bagian</label>
        <select id="bagian" value={slides[i]!.section} onChange={(e) => { const j = slides.findIndex((s) => s.section === e.target.value); if (j >= 0) { setI(j); setStep(0); } }} style={{ minHeight: 36 }}>
          {sections.map((s) => <option key={s}>{s}</option>)}
        </select>
        <span className="t-body-sm muted" aria-live="polite">{i + 1}/{slides.length}</span>
        <span style={{ flex: 1 }} />
        {note ? <button type="button" className="btn btn-secondary" onClick={() => setNotes((v) => !v)} aria-pressed={notes}>Catatan guru (N)</button> : null}
        <button type="button" className="btn btn-secondary" onClick={full}>Layar penuh (F)</button>
      </div>
      <div style={{ height: 4, background: 'var(--surface-sunken)' }}><div style={{ height: 4, width: `${((i + 1) / slides.length) * 100}%`, background: 'var(--kunyit)' }} /></div>
      <section aria-roledescription="slide" aria-label={`Slide ${i + 1} dari ${slides.length}`} style={{ flex: 1, display: 'flex', alignItems: 'center', padding: 'clamp(16px, 5vw, 72px)' }}>
        <div style={{ width: '100%', maxWidth: 1280, margin: '0 auto' }}>{body}</div>
      </section>
      {notes && note ? <aside className="notice" style={{ margin: '0 16px 8px' }}><strong>Catatan guru (tidak untuk murid)</strong>{note}</aside> : null}
      <div className="row" style={{ gap: 8, padding: '8px 16px 16px', justifyContent: 'space-between' }}>
        <button type="button" className="btn btn-secondary" onClick={() => go(-1)} disabled={i === 0 && step === 0}>← Sebelumnya</button>
        <button type="button" className="btn btn-primary" onClick={() => go(1)} disabled={i === slides.length - 1}>Berikutnya →</button>
      </div>
    </div>
  );
}
