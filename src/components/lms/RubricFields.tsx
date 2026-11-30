'use client';
import { useState } from 'react';

/** Baris rubrik dinamis (maks. 10). Jumlah skor ditampilkan agar guru bisa mencocokkan dengan skor maksimal tugas. */
export function RubricFields({ initial }: { initial?: { kriteria: string; skor: string; deskripsi: string }[] }) {
  const [rows, setRows] = useState(initial?.length ? initial : [
    { kriteria: 'Gagasan dan kreativitas', skor: '30', deskripsi: '' },
    { kriteria: 'Teknik dan kerapian', skor: '40', deskripsi: '' },
    { kriteria: 'Komposisi', skor: '30', deskripsi: '' },
  ]);
  const total = rows.reduce((s, r) => s + (Number(r.skor.replace(',', '.')) || 0), 0);
  const set = (i: number, k: 'kriteria' | 'skor' | 'deskripsi', v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className="t-title">Rubrik penilaian</legend>
      <p className="t-body-sm muted">Kosongkan semua kriteria bila tugas dinilai dengan satu angka saja. Jumlah skor kriteria: <strong>{total}</strong> (harus sama dengan skor maksimal).</p>
      {rows.map((r, i) => (
        <div key={i} className="row">
          <div className="field"><label htmlFor={`kriteria_${i}`}>Kriteria {i + 1}</label><input id={`kriteria_${i}`} name={`kriteria_${i}`} value={r.kriteria} onChange={(e) => set(i, 'kriteria', e.target.value)} maxLength={120} /></div>
          <div className="field" style={{ flex: '0 0 110px' }}><label htmlFor={`skor_${i}`}>Skor maks</label><input id={`skor_${i}`} name={`skor_${i}`} inputMode="decimal" value={r.skor} onChange={(e) => set(i, 'skor', e.target.value)} /></div>
          <div className="field" style={{ flex: '2 1 240px' }}><label htmlFor={`deskripsi_${i}`}>Deskripsi (opsional)</label><input id={`deskripsi_${i}`} name={`deskripsi_${i}`} value={r.deskripsi} onChange={(e) => set(i, 'deskripsi', e.target.value)} maxLength={400} /></div>
        </div>
      ))}
      {rows.length < 10 ? <div><button type="button" className="btn btn-secondary" onClick={() => setRows([...rows, { kriteria: '', skor: '', deskripsi: '' }])}>Tambah kriteria</button></div> : null}
    </fieldset>
  );
}
