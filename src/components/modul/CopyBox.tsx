'use client';
// Kotak teks hanya-baca dengan tombol salin. Teksnya sudah ada di halaman, jadi penyalinan tetap berjalan di HP
// (tidak menunggu data setelah tombol ditekan) dan tetap bisa disalin manual bila peramban menolak.
import { useId, useRef, useState } from 'react';

export function CopyBox({ text, label, button = 'Salin', rows = 6 }: { text: string; label: string; button?: string; rows?: number }) {
  const id = useId();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [msg, setMsg] = useState('');
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setMsg(`Tersalin (${text.length.toLocaleString('id-ID')} karakter). Tempel di Claude.`); }
    catch { ref.current?.focus(); ref.current?.select(); setMsg('Peramban menolak menyalin otomatis. Teks sudah ditandai: tekan Ctrl+C (atau Salin di HP).'); }
  };
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="field"><label htmlFor={id}>{label}</label>
        <textarea id={id} ref={ref} readOnly value={text} rows={rows} onFocus={(e) => e.currentTarget.select()} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13 }} /></div>
      <div className="row" style={{ gap: 12, alignItems: 'center' }}>
        <button type="button" className="btn btn-primary" onClick={copy}>{button}</button>
        <span className="t-body-sm muted" role="status">{msg}</span>
      </div>
    </div>
  );
}
