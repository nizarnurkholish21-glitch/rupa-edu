import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { getCurrentUser } from '@/lib/auth';
import { supabaseConfig } from '@/lib/config';
import { createServerSupabase } from '@/lib/supabase/server';
import { LABEL_BAGIAN } from '@/lib/kunjungan/bagian';

export const metadata: Metadata = { title: 'Rekap pengunjung', robots: { index: false } };
export const dynamic = 'force-dynamic';

const URUT = ['semua', 'pengetahuan', 'perpustakaan', 'artlab', 'nusantara', 'galeri', 'cari', 'beranda', 'lain'] as const;

/** Rekap pengunjung umum (tidak masuk), hanya super admin. Anonim: jumlah per hari per bagian situs. */
export default async function RekapKunjungan() {
  const user = await getCurrentUser();
  if (!supabaseConfig() || !user?.memberships.some((m) => m.role === 'super_admin')) notFound();
  const db = await createServerSupabase();
  const { data } = await db.from('kunjungan_harian').select('tanggal,bagian,jumlah').order('tanggal', { ascending: false }).limit(3000);
  const rows = (data ?? []) as { tanggal: string; bagian: string; jumlah: number }[];
  const perHari = new Map<string, Record<string, number>>();
  const perBulan = new Map<string, Record<string, number>>();
  const total: Record<string, number> = {};
  for (const r of rows) {
    const h = perHari.get(r.tanggal) ?? {}; h[r.bagian] = r.jumlah; perHari.set(r.tanggal, h);
    const b = perBulan.get(r.tanggal.slice(0, 7)) ?? {}; b[r.bagian] = (b[r.bagian] ?? 0) + r.jumlah; perBulan.set(r.tanggal.slice(0, 7), b);
    total[r.bagian] = (total[r.bagian] ?? 0) + r.jumlah;
  }
  const hari = [...perHari.entries()].slice(0, 31);
  const bulan = [...perBulan.entries()];
  const sel = (o: Record<string, number>, k: string) => (o[k] ?? 0).toLocaleString('id-ID');
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48, paddingBottom: 48 }}>
        <h1 className="t-heading-1">Rekap pengunjung umum</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: '72ch' }}>Pengunjung yang tidak masuk akun, dihitung sekali per hari per bagian di setiap peramban. Tidak ada nama, alamat IP, atau cookie pelacak yang disimpan, jadi angka ini perkiraan (satu orang dengan dua perangkat dihitung dua).</p>
        <p style={{ marginTop: 16 }}><strong>Total sejak dicatat: {sel(total, 'semua')} kunjungan harian</strong> · Art Lab {sel(total, 'artlab')} · Perpustakaan {sel(total, 'perpustakaan')} · Pengetahuan {sel(total, 'pengetahuan')}</p>
        {!rows.length ? <p className="muted" style={{ marginTop: 24 }}>Belum ada kunjungan tercatat.</p> : (
          <>
            <h2 className="t-heading-2" style={{ marginTop: 32 }}>Per bulan</h2>
            <div style={{ overflowX: 'auto' }}><table className="table" style={{ marginTop: 12 }}>
              <thead><tr><th>Bulan</th>{URUT.map((k) => <th key={k}>{LABEL_BAGIAN[k]}</th>)}</tr></thead>
              <tbody>{bulan.map(([b, o]) => <tr key={b}><td>{b}</td>{URUT.map((k) => <td key={k}>{sel(o, k)}</td>)}</tr>)}</tbody>
            </table></div>
            <h2 className="t-heading-2" style={{ marginTop: 32 }}>31 hari terakhir</h2>
            <div style={{ overflowX: 'auto' }}><table className="table" style={{ marginTop: 12 }}>
              <thead><tr><th>Tanggal</th>{URUT.map((k) => <th key={k}>{LABEL_BAGIAN[k]}</th>)}</tr></thead>
              <tbody>{hari.map(([t, o]) => <tr key={t}><td>{t}</td>{URUT.map((k) => <td key={k}>{sel(o, k)}</td>)}</tr>)}</tbody>
            </table></div>
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
