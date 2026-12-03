'use client';
export function CetakButton() {
  return <button type="button" className="btn btn-secondary" style={{ marginTop: 8 }} onClick={() => window.print()}>Cetak formulir</button>;
}
