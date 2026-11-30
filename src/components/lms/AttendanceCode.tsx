'use client';
// Layar kelas: kode 6 angka + QR yang berganti tiap 30 detik. QR digambar sebagai SVG dengan warna dari token.
import QRCode from 'qrcode';
import { useEffect, useMemo, useState } from 'react';
import { currentAttendanceCode } from '@/app/kelas/actions';

function Qr({ text }: { text: string }) {
  const m = useMemo(() => QRCode.create(text, { errorCorrectionLevel: 'M' }).modules, [text]);
  const n = m.size, q = 4;
  const cells: string[] = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m.data[y * n + x]) cells.push(`M${x + q} ${y + q}h1v1h-1z`);
  return (
    <svg viewBox={`0 0 ${n + 2 * q} ${n + 2 * q}`} width="100%" style={{ maxWidth: 320, background: 'var(--surface)', borderRadius: 8 }} role="img" aria-label="Kode QR absensi" shapeRendering="crispEdges">
      <path d={cells.join('')} fill="var(--ink)" />
    </svg>
  );
}

export function AttendanceCode({ classId, sessionId }: { classId: string; sessionId: string }) {
  const [code, setCode] = useState<string | null>(null);
  const [left, setLeft] = useState(30);
  const [err, setErr] = useState<string | null>(null);
  const [origin, setOrigin] = useState('');
  useEffect(() => { setOrigin(window.location.origin); }, []);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const r = await currentAttendanceCode(sessionId);
      if (!alive) return;
      if (r.error) setErr(r.error); else { setErr(null); setCode(r.code ?? null); setLeft(r.seconds ?? 30); }
    };
    void load();
    const t = setInterval(() => setLeft((s) => { if (s <= 1) { void load(); return 30; } return s - 1; }), 1000);
    return () => { alive = false; clearInterval(t); };
  }, [sessionId]);
  if (err) return <div className="notice notice-danger" role="alert"><strong>Kode tidak tersedia</strong>{err}</div>;
  if (!code) return <p className="muted">Memuat kode…</p>;
  const url = `${origin}/kelas/${classId}/absensi/${sessionId}?k=${code}`;
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 32, alignItems: 'center' }}>
      {origin ? <Qr text={url} /> : null}
      <div>
        <p className="t-body-sm muted">Kode hadir</p>
        <p className="t-display" style={{ letterSpacing: 8, fontVariantNumeric: 'tabular-nums' }} aria-live="polite">{code.slice(0, 3)} {code.slice(3)}</p>
        <p className="t-body-sm muted">Berganti dalam {left} detik. Siswa: pindai QR, atau buka kelas → Absensi lalu ketik kodenya.</p>
      </div>
    </div>
  );
}
