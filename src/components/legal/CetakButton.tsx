'use client';
export function CetakButton({ label = 'Cetak formulir' }: { label?: string }) {
  return <button type="button" className="btn btn-secondary" style={{ marginTop: 8 }} onClick={() => window.print()}>{label}</button>;
}
