'use client';
// Penyunting modul ajar: semua bagian bisa diubah langsung sebelum diunduh atau dikirim ke kelas.
import { useId, useState } from 'react';
import { savePlan } from '@/app/guru/modul/actions';
import { meetingMinutes } from '@/lib/modul/generate';
import { planPrompt } from '@/lib/modul/prompt';
import { DPL, type Meeting, type Plan } from '@/lib/modul/types';

type Path = (string | number)[];
function setIn<T>(obj: T, path: Path, value: unknown): T {
  if (!path.length) return value as T;
  const [k, ...rest] = path;
  const copy: Record<string | number, unknown> = Array.isArray(obj) ? [...(obj as unknown[])] as unknown as Record<number, unknown> : { ...(obj as Record<string, unknown>) };
  copy[k!] = setIn((obj as Record<string | number, unknown>)[k!], rest, value);
  return copy as T;
}

function Area({ label, value, onChange, rows = 3, hint }: { label: string; value: string; onChange: (v: string) => void; rows?: number; hint?: string }) {
  const id = useId();
  return <div className="field"><label htmlFor={id}>{label}</label><textarea id={id} value={value} rows={rows} onChange={(e) => onChange(e.target.value)} style={{ minHeight: rows * 24 }} />{hint ? <span className="hint">{hint}</span> : null}</div>;
}
function Line({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return <div className="field" style={{ flex: '1 1 160px' }}><label htmlFor={id}>{label}</label><input id={id} value={value} onChange={(e) => onChange(e.target.value)} /></div>;
}

const blankMeeting = (n: number, menit: number): Meeting => ({ judul: `Pertemuan ${n}`, tujuan: '', halaman: '', pengalaman: ['mengaplikasi'], pembukaan: { menit: 5, isi: '' }, inti: { menit: menit - 10, isi: '' }, penutup: { menit: 5, isi: '' }, asesmen: '', lkpd: '', perangkat: { pretest: '', slide_aktivitas: '', video_pemantik: '', slide_materi: '', referensi_karya: '', games: '', posttest: '', instruksi: '' } });

export function PlanEditor({ id, initialTitle, initial }: { id: string; initialTitle: string; initial: Plan }) {
  const [p, setP] = useState<Plan>(initial);
  const [title, setTitle] = useState(initialTitle);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const up = (path: Path) => (v: unknown) => { setP((x) => setIn(x, path, v)); setDirty(true); };
  const target = p.identitas.jp_per_pertemuan * p.identitas.menit_per_jp;
  const rubricTotal = p.rubrik.reduce((a, r) => a + r.skor_maks, 0);
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (text: string, label: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(label); setMsg({ ok: `${label} tersalin. Tempel di Claude (claude.ai) untuk disempurnakan dan dibuatkan halaman Canvas.` }); }
    catch { setCopied(null); setMsg({ error: 'Peramban menolak menyalin. Gunakan kotak teks di bawah.' }); setFallback(text); }
  };
  const [fallback, setFallback] = useState<string | null>(null);
  const save = async () => { setBusy(true); const r = await savePlan(id, title, p); setMsg(r); setBusy(false); if (r.ok) setDirty(false); };

  return (
    <div className="stack" style={{ gap: 24 }}>
      <div className="card" style={{ position: 'sticky', top: 8, zIndex: 5, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="button" className="btn btn-primary" onClick={save} disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</button>
        <button type="button" className="btn btn-secondary" onClick={() => copy(planPrompt(p, title), 'Seluruh modul')}>Salin untuk Claude</button>
        <a className="btn btn-secondary" href={`/guru/modul/${id}/docx`} aria-disabled={dirty} onClick={(e) => { if (dirty) { e.preventDefault(); setMsg({ error: 'Simpan dulu sebelum mengunduh.' }); } }}>Unduh Word (.docx)</a>
        <span className="t-body-sm muted" role="status">{msg.error ? <span style={{ color: 'var(--danger)' }}>{msg.error}</span> : msg.ok ?? (dirty ? 'Ada perubahan belum disimpan.' : '')}</span>
      </div>

      {fallback ? <div className="field"><label htmlFor="salin-manual">Salin manual (Ctrl+A lalu Ctrl+C)</label><textarea id="salin-manual" readOnly value={fallback} rows={8} onFocus={(e) => e.currentTarget.select()} /></div> : null}
      <p className="t-body-sm muted">{copied ? null : 'Tombol "Salin untuk Claude" menyalin rancangan beserta instruksi agar Claude menyempurnakannya dan membuat halaman per pertemuan (doa, pretest, slide, video, referensi karya, permainan, posttest) yang siap disematkan ke Canvas.'}</p>
      <div className="field"><label htmlFor="judul-modul">Judul modul</label><input id="judul-modul" value={title} maxLength={200} onChange={(e) => { setTitle(e.target.value); setDirty(true); }} /></div>

      <details className="panel" open><summary className="t-title">A. Identitas</summary>
        <div className="row" style={{ marginTop: 12 }}>
          {([['penyusun', 'Penyusun'], ['sekolah', 'Satuan pendidikan'], ['mapel', 'Mata pelajaran'], ['fase', 'Fase'], ['kelas', 'Kelas'], ['semester', 'Semester'], ['tahun', 'Tahun ajaran']] as const).map(([k, l]) => <Line key={k} label={l} value={p.identitas[k]} onChange={up(['identitas', k])} />)}
          <div className="field" style={{ flex: '0 0 140px' }}><label htmlFor="jp-p">JP per pertemuan</label><input id="jp-p" type="number" min={1} max={6} value={p.identitas.jp_per_pertemuan} onChange={(e) => up(['identitas', 'jp_per_pertemuan'])(Math.max(1, Math.min(6, Number(e.target.value) || 1)))} /></div>
          <div className="field" style={{ flex: '0 0 140px' }}><label htmlFor="mnt-p">Menit per JP</label><input id="mnt-p" type="number" min={20} max={60} value={p.identitas.menit_per_jp} onChange={(e) => up(['identitas', 'menit_per_jp'])(Math.max(20, Math.min(60, Number(e.target.value) || 40)))} /></div>
        </div>
        <div className="row">{([['buku', 'Buku'], ['bab', 'Bab'], ['halaman', 'Halaman'], ['penerbit', 'Penerbit'], ['tahun', 'Tahun terbit']] as const).map(([k, l]) => <Line key={k} label={l} value={p.sumber[k]} onChange={up(['sumber', k])} />)}</div>
      </details>

      <details className="panel"><summary className="t-title">B. Identifikasi (murid, materi, profil lulusan)</summary>
        <div className="stack" style={{ marginTop: 12 }}>
          <Area label="Kesiapan murid (hasil asesmen awal)" value={p.identifikasi.kesiapan} onChange={up(['identifikasi', 'kesiapan'])} />
          <Area label="Karakteristik materi" value={p.identifikasi.karakteristik_materi} onChange={up(['identifikasi', 'karakteristik_materi'])} />
          <fieldset><legend className="t-body-sm">Dimensi profil lulusan</legend>
            <div className="row" style={{ gap: 12 }}>{DPL.map((d) => <label key={d} className="t-body-sm"><input type="checkbox" checked={p.identifikasi.dpl.includes(d)} onChange={(e) => up(['identifikasi', 'dpl'])(e.target.checked ? [...p.identifikasi.dpl, d] : p.identifikasi.dpl.filter((x) => x !== d))} /> {d}</label>)}</div></fieldset>
        </div>
      </details>

      <details className="panel"><summary className="t-title">C. Desain pembelajaran</summary>
        <div className="stack" style={{ marginTop: 12 }}>
          <Area label="Capaian pembelajaran (CP)" value={p.desain.cp} onChange={up(['desain', 'cp'])} rows={4} hint="Salin CP resmi sesuai fase dari keputusan kurikulum yang berlaku." />
          <Area label="Tujuan pembelajaran" value={p.desain.tujuan} onChange={up(['desain', 'tujuan'])} rows={5} />
          {([['topik_kontekstual', 'Topik kontekstual'], ['lintas_disiplin', 'Lintas disiplin'], ['praktik_pedagogis', 'Praktik pedagogis (model/metode)'], ['kemitraan', 'Kemitraan pembelajaran'], ['lingkungan', 'Lingkungan pembelajaran'], ['digital', 'Pemanfaatan digital'], ['pemahaman_bermakna', 'Pemahaman bermakna'], ['pemantik', 'Pertanyaan pemantik']] as const).map(([k, l]) => <Area key={k} label={l} value={p.desain[k]} onChange={up(['desain', k])} />)}
        </div>
      </details>

      <details className="panel" open><summary className="t-title">D. Karya akhir bab</summary>
        <div className="stack" style={{ marginTop: 12 }}>
          <Line label="Judul/jenis karya" value={p.karya.judul} onChange={up(['karya', 'judul'])} />
          <Area label="Deskripsi dan langkah" value={p.karya.deskripsi} onChange={up(['karya', 'deskripsi'])} rows={4} />
          <Area label="Alat dan bahan" value={p.karya.alat_bahan} onChange={up(['karya', 'alat_bahan'])} />
        </div>
      </details>

      <section aria-labelledby="judul-pertemuan">
        <h2 id="judul-pertemuan" className="t-heading-2">E. Alur pertemuan ({p.pertemuan.length} × {target} menit)</h2>
        <div className="stack" style={{ gap: 16, marginTop: 12 }}>
          {p.pertemuan.map((m, i) => {
            const sum = meetingMinutes(m);
            return (
              <details key={i} className="panel" open={i === 0}>
                <summary className="t-title">{m.judul} <span className={`badge ${sum === target ? 'badge-ok' : 'badge-off'}`}>{sum} / {target} menit</span></summary>
                <div className="stack" style={{ marginTop: 12 }}>
                  <div className="row"><Line label="Judul pertemuan" value={m.judul} onChange={up(['pertemuan', i, 'judul'])} /><Line label="Halaman buku" value={m.halaman} onChange={up(['pertemuan', i, 'halaman'])} /></div>
                  <Area label="Tujuan pertemuan" value={m.tujuan} onChange={up(['pertemuan', i, 'tujuan'])} rows={2} />
                  <div className="row" style={{ gap: 12 }}>{(['memahami', 'mengaplikasi', 'merefleksi'] as const).map((e) => <label key={e} className="t-body-sm"><input type="checkbox" checked={m.pengalaman.includes(e)} onChange={(ev) => up(['pertemuan', i, 'pengalaman'])(ev.target.checked ? [...m.pengalaman, e] : m.pengalaman.filter((x) => x !== e))} /> {e}</label>)}</div>
                  {(['pembukaan', 'inti', 'penutup'] as const).map((part) => (
                    <div key={part} className="card stack" style={{ gap: 6 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <strong>{part === 'pembukaan' ? 'Pembukaan' : part === 'inti' ? 'Kegiatan inti' : 'Penutup'}</strong>
                        <label className="t-body-sm">Menit <input type="number" min={0} max={240} value={m[part].menit} style={{ width: 72, font: 'inherit' }} onChange={(e) => up(['pertemuan', i, part, 'menit'])(Math.max(0, Math.min(240, Number(e.target.value) || 0)))} /></label>
                      </div>
                      <div className="field"><textarea aria-label={`${part} pertemuan ${i + 1}`} value={m[part].isi} rows={part === 'inti' ? 7 : 5} style={{ minHeight: part === 'inti' ? 170 : 120 }} onChange={(e) => up(['pertemuan', i, part, 'isi'])(e.target.value)} /></div>
                    </div>
                  ))}
                  {sum !== target ? <p className="t-body-sm" style={{ color: 'var(--danger)' }}>Jumlah menit {sum}, seharusnya {target} ({p.identitas.jp_per_pertemuan} JP × {p.identitas.menit_per_jp} menit).</p> : null}
                  <fieldset className="card stack" style={{ gap: 6 }}><legend className="t-body-sm"><strong>Perangkat ajar pertemuan (slide, video, kuis, permainan)</strong></legend>
                    {([['pretest', 'Kuis pretest'], ['slide_aktivitas', 'Slide aktivitas hari ini'], ['video_pemantik', 'Video pemantik (judul, kanal, tautan asli)'], ['slide_materi', 'Slide materi'], ['referensi_karya', 'Contoh/referensi karya'], ['games', 'Permainan pembelajaran'], ['posttest', 'Kuis posttest (5–10 soal)'], ['instruksi', 'Instruksi lain']] as const).map(([k, l]) => <Area key={k} label={l} value={m.perangkat[k]} onChange={up(['pertemuan', i, 'perangkat', k])} rows={2} />)}
                  </fieldset>
                  <Area label="Asesmen pertemuan" value={m.asesmen} onChange={up(['pertemuan', i, 'asesmen'])} rows={2} />
                  <Area label="LKPD / lembar kerja" value={m.lkpd} onChange={up(['pertemuan', i, 'lkpd'])} rows={4} />
                  <div className="row" style={{ gap: 8 }}>
                    <button type="button" className="btn btn-secondary" onClick={() => copy(planPrompt(p, title, i), `Pertemuan ${i + 1}`)}>Salin pertemuan ini untuk Claude</button>
                    <button type="button" className="btn btn-secondary" disabled={i === 0} onClick={() => { const a = [...p.pertemuan]; [a[i - 1], a[i]] = [a[i]!, a[i - 1]!]; up(['pertemuan'])(a); }}>Naikkan</button>
                    <button type="button" className="btn btn-secondary" disabled={p.pertemuan.length <= 1} onClick={() => up(['pertemuan'])(p.pertemuan.filter((_, j) => j !== i))}>Hapus pertemuan</button>
                  </div>
                </div>
              </details>
            );
          })}
          {p.pertemuan.length < 8 ? <div><button type="button" className="btn btn-secondary" onClick={() => up(['pertemuan'])([...p.pertemuan.slice(0, -2), blankMeeting(p.pertemuan.length - 1, target), ...p.pertemuan.slice(-2)])}>Tambah pertemuan materi</button></div> : null}
        </div>
      </section>

      <details className="panel"><summary className="t-title">F. Asesmen dan rubrik karya <span className={`badge ${rubricTotal === 100 ? 'badge-ok' : 'badge-off'}`}>total {rubricTotal}</span></summary>
        <div className="stack" style={{ marginTop: 12 }}>
          {([['awal', 'Asesmen awal'], ['proses', 'Asesmen proses (formatif)'], ['akhir', 'Asesmen akhir (sumatif)']] as const).map(([k, l]) => <Area key={k} label={l} value={p.asesmen[k]} onChange={up(['asesmen', k])} rows={2} />)}
          {p.rubrik.map((r, i) => (
            <div key={i} className="card stack" style={{ gap: 6 }}>
              <div className="row"><Line label="Kriteria" value={r.kriteria} onChange={up(['rubrik', i, 'kriteria'])} />
                <div className="field" style={{ flex: '0 0 120px' }}><label htmlFor={`skor-${i}`}>Skor maks</label><input id={`skor-${i}`} type="number" min={1} max={100} value={r.skor_maks} onChange={(e) => up(['rubrik', i, 'skor_maks'])(Math.max(1, Math.min(100, Number(e.target.value) || 1)))} /></div></div>
              <div className="row">{([['sangat_baik', 'Sangat baik'], ['baik', 'Baik'], ['cukup', 'Cukup'], ['perlu_bimbingan', 'Perlu bimbingan']] as const).map(([k, l]) => <Line key={k} label={l} value={r[k]} onChange={up(['rubrik', i, k])} />)}</div>
              <div><button type="button" className="btn btn-secondary" disabled={p.rubrik.length <= 1} onClick={() => up(['rubrik'])(p.rubrik.filter((_, j) => j !== i))}>Hapus kriteria</button></div>
            </div>
          ))}
          {rubricTotal !== 100 ? <p className="t-body-sm" style={{ color: 'var(--danger)' }}>Jumlah skor maks kriteria sebaiknya 100.</p> : null}
          {p.rubrik.length < 8 ? <div><button type="button" className="btn btn-secondary" onClick={() => up(['rubrik'])([...p.rubrik, { kriteria: 'Kriteria baru', skor_maks: 10, sangat_baik: '', baik: '', cukup: '', perlu_bimbingan: '' }])}>Tambah kriteria</button></div> : null}
        </div>
      </details>

      <details className="panel"><summary className="t-title">G. Diferensiasi, remedial, pengayaan</summary>
        <div className="stack" style={{ marginTop: 12 }}>
          {([['konten', 'Diferensiasi konten'], ['proses', 'Diferensiasi proses'], ['produk', 'Diferensiasi produk'], ['bantuan', 'Bantuan untuk murid yang memerlukan'], ['pengayaan', 'Pengayaan']] as const).map(([k, l]) => <Area key={k} label={l} value={p.diferensiasi[k]} onChange={up(['diferensiasi', k])} rows={2} />)}
          <Area label="Remedial" value={p.remedial} onChange={up(['remedial'])} rows={2} />
        </div>
      </details>

      <details className="panel"><summary className="t-title">H. Refleksi dan I. Lampiran</summary>
        <div className="stack" style={{ marginTop: 12 }}>
          <Area label="Refleksi murid" value={p.refleksi.murid} onChange={up(['refleksi', 'murid'])} />
          <Area label="Refleksi guru" value={p.refleksi.guru} onChange={up(['refleksi', 'guru'])} />
          <Area label="Bahan bacaan guru & murid" value={p.lampiran.bahan_bacaan} onChange={up(['lampiran', 'bahan_bacaan'])} rows={2} />
          <Area label="Glosarium" value={p.lampiran.glosarium} onChange={up(['lampiran', 'glosarium'])} />
          <Area label="Daftar pustaka" value={p.lampiran.pustaka} onChange={up(['lampiran', 'pustaka'])} rows={2} />
        </div>
      </details>
    </div>
  );
}
