import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { getCurrentUser } from '@/lib/auth';
import { supabaseConfig } from '@/lib/config';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatDateTime } from '@/lib/lms/format';
import { aturTerbit, hapusBab, imporBab } from './actions';

export const metadata: Metadata = { title: 'Kelola Bank Soal', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function AdminBankSoal() {
  if (!supabaseConfig()) notFound();
  const user = await getCurrentUser();
  if (!user) redirect('/masuk?lanjut=/admin/bank-soal');
  if (!user.memberships.some((m) => m.role === 'super_admin')) notFound();
  const db = await createServerSupabase();
  const { data } = await db.from('bank_soal_bab').select('id,kelas,fase,bab_nomor,bab_judul,jumlah,terbit,diperbarui,buku_slug').order('kelas').order('bab_nomor');
  const rows = (data ?? []) as { id: string; kelas: number; fase: string; bab_nomor: string; bab_judul: string; jumlah: number; terbit: boolean; diperbarui: string; buku_slug: string }[];
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48, paddingBottom: 48 }}>
        <h1 className="t-heading-1">Kelola Bank Soal</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: '72ch' }}>Impor satu bab dalam berkas JSON (format <code>rupa_banksoal</code>). RUPA memeriksa ketentuan: 30–50 soal, PG lima opsi A–E, 30/50/20 kesukaran, 70/30 literasi–numerasi, level dan C sesuai, halaman sumber di dalam bab. Bab baru berstatus draf sampai Anda menerbitkannya. <Link href="/guru/bank-soal">Lihat sebagai guru</Link></p>
        <div className="card" style={{ marginTop: 16, maxWidth: 560 }}>
          <ActionForm action={imporBab} submit="Periksa dan simpan" pendingLabel="Memeriksa…">
            <div className="field"><label htmlFor="berkas">Berkas bab (.json)</label><input id="berkas" name="berkas" type="file" accept="application/json,.json" required /></div>
          </ActionForm>
        </div>
        <table className="table" style={{ marginTop: 24 }}>
          <thead><tr><th>Kelas · Bab</th><th>Soal</th><th>Diperbarui</th><th>Status</th><th>Hapus</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}><td>Kelas {r.kelas} (Fase {r.fase}) · Bab {r.bab_nomor} {r.bab_judul}<br /><span className="t-body-sm muted">{r.buku_slug}</span></td><td>{r.jumlah}</td><td>{formatDateTime(r.diperbarui)}</td>
              <td><form action={aturTerbit}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="terbit" value={r.terbit ? '0' : '1'} /><button className="btn btn-secondary" type="submit">{r.terbit ? 'Terbit · tarik' : 'Draf · terbitkan'}</button></form></td>
              <td><form action={hapusBab} className="row" style={{ gap: 6 }}><input type="hidden" name="id" value={r.id} /><input name="konfirmasi" placeholder="ketik HAPUS" aria-label={`Ketik HAPUS untuk menghapus bab ${r.bab_nomor}`} style={{ width: 110 }} /><button className="btn btn-secondary" type="submit">Hapus</button></form></td></tr>))}
            {!rows.length ? <tr><td colSpan={5} className="muted">Belum ada bab.</td></tr> : null}</tbody>
        </table>
      </main>
      <Footer />
    </>
  );
}
