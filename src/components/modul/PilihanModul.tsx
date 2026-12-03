'use client';
import { useState } from 'react';
import { FASE, KARYA, KATEGORI_KARYA, cocokFase, karyaById, labelFaseKarya } from '@/lib/modul/karya';

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

/** Pilihan kelas (fase mengikuti kelas) dan karya akhir yang disaring menurut fase. */
export function PilihanModul() {
  const [kelas, setKelas] = useState('');
  const [semua, setSemua] = useState(false);
  const [karya, setKarya] = useState('gambar');
  const g = Number(kelas) || 0;
  const fase = FASE.find((f) => f.kelas.includes(g));
  const daftar = KARYA.filter((k) => semua || cocokFase(k, fase?.f));
  const terpilih = daftar.some((k) => k.id === karya) ? karya : daftar[0]?.id ?? 'gambar';
  const k = karyaById(terpilih);
  return (
    <>
      <div className="row">
        <div className="field"><label htmlFor="kelas">Kelas yang akan diajar</label>
          <select id="kelas" name="kelas_angka" value={kelas} onChange={(e) => setKelas(e.target.value)}>
            <option value="">Ikuti buku (otomatis)</option>
            {FASE.map((f) => <optgroup key={f.f} label={`Fase ${f.f} · ${f.jenjang}`}>{f.kelas.map((n) => <option key={n} value={n}>Kelas {ROMAN[n]} (Fase {f.f})</option>)}</optgroup>)}
          </select>
          <span className="hint">Fase ditentukan otomatis dari kelas.</span></div>
        <div className="field"><label htmlFor="semester">Semester</label>
          <select id="semester" name="semester" defaultValue=""><option value="">Ikuti buku</option><option value="1">1 (Ganjil)</option><option value="2">2 (Genap)</option></select></div>
      </div>
      <input type="hidden" name="fase" value={fase?.f ?? ''} />
      <input type="hidden" name="kelas" value={g ? ROMAN[g] : ''} />
      <div className="notice" aria-live="polite">
        {fase ? <><strong>Fase {fase.f}: kelas {fase.kelas.map((n) => ROMAN[n]).join('–')} {fase.jenjang}.</strong> CP yang dipakai adalah CP Fase {fase.f}; pilihan karya di bawah disaring yang sesuai fase ini.</>
          : <><strong>Mengikuti buku.</strong> Fase dan kelas diambil dari data buku yang dipilih. Pilih kelas bila buku dipakai di kelas lain.</>}
        <details style={{ marginTop: 8 }}><summary>Keterangan fase dan kelas</summary>
          <ul className="t-body-sm" style={{ margin: '8px 0 0' }}>{FASE.map((f) => <li key={f.f}><strong>Fase {f.f}</strong>: kelas {f.kelas.map((n) => ROMAN[n]).join(', ')} ({f.jenjang})</li>)}</ul>
        </details>
      </div>
      <div className="field"><label htmlFor="karya">Karya akhir bab ({daftar.length} pilihan)</label>
        <select id="karya" name="karya" value={terpilih} onChange={(e) => setKarya(e.target.value)}>
          {KATEGORI_KARYA.map((kat) => { const isi = daftar.filter((x) => x.kategori === kat); return isi.length ? <optgroup key={kat} label={kat}>{isi.map((x) => <option key={x.id} value={x.id}>{x.label} · {labelFaseKarya(x)}</option>)}</optgroup> : null; })}
        </select>
        <label className="t-body-sm" style={{ marginTop: 6 }}><input type="checkbox" checked={semua} onChange={(e) => setSemua(e.target.checked)} /> Tampilkan semua karya, termasuk yang di luar fase ini</label>
        <span className="hint"><strong>Alat & bahan:</strong> {k.alat}</span>
        <span className="hint"><strong>Langkah inti:</strong> {k.langkah.join(' → ')}</span>
      </div>
    </>
  );
}
