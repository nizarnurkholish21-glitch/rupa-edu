import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { getCurrentUser } from '@/lib/auth';
import { supabaseConfig } from '@/lib/config';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatDateTime, prettyCode } from '@/lib/lms/format';
import { aturAktif, putuskan } from './actions';

export const metadata: Metadata = { title: 'Guru tamu', robots: { index: false } };
export const dynamic = 'force-dynamic';

interface Permintaan { id: string; nama: string; kontak: string; sekolah: string; jenjang: string; kota: string; alasan: string; status: string; kode: string | null; dipakai_oleh: string | null; dipakai_at: string | null; catatan: string; created_at: string }

export default async function AdminGuruTamu() {
  if (!supabaseConfig()) notFound();
  const user = await getCurrentUser();
  if (!user) redirect('/masuk?lanjut=/admin/guru-tamu');
  if (!user.memberships.some((m) => m.role === 'super_admin')) notFound();
  const db = await createServerSupabase();
  const [{ data: p }, { data: g }] = await Promise.all([
    db.from('permintaan_guru_tamu').select('*').order('created_at', { ascending: false }).limit(200),
    db.from('guru_tamu').select('user_id,sekolah,jenjang,aktif,created_at,profiles(display_name)').order('created_at', { ascending: false }),
  ]);
  const rows = (p ?? []) as Permintaan[];
  const menunggu = rows.filter((r) => r.status === 'menunggu');
  const lain = rows.filter((r) => r.status !== 'menunggu');
  const tamu = (g ?? []) as unknown as { user_id: string; sekolah: string; jenjang: string; aktif: boolean; created_at: string; profiles: { display_name: string } | null }[];
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48, paddingBottom: 48 }}>
        <h1 className="t-heading-1">Guru tamu</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: '72ch' }}>Guru dari sekolah lain mengajukan lewat halaman <strong>/guru-tamu</strong>. Setujui untuk membuat kode sekali pakai, lalu kirimkan kode itu sendiri ke kontak pemohon. Guru tamu hanya memakai Bank Soal dan Pembuat LKPD.</p>

        <h2 className="t-heading-2" style={{ marginTop: 32 }}>Menunggu ({menunggu.length})</h2>
        {!menunggu.length ? <p className="muted">Tidak ada permintaan baru.</p> : (
          <table className="table" style={{ marginTop: 12 }}>
            <thead><tr><th>Pemohon</th><th>Sekolah</th><th>Kontak</th><th>Alasan</th><th>Tindakan</th></tr></thead>
            <tbody>{menunggu.map((r) => (
              <tr key={r.id}><td>{r.nama}<br /><span className="t-body-sm muted">{formatDateTime(r.created_at)}</span></td><td>{r.sekolah}<br /><span className="t-body-sm muted">{r.jenjang} · {r.kota}</span></td><td>{r.kontak}</td><td className="t-body-sm">{r.alasan || '–'}</td>
                <td><div className="row" style={{ gap: 6 }}>
                  <form action={putuskan}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="setuju" value="1" /><button className="btn btn-primary" type="submit">Setujui</button></form>
                  <form action={putuskan}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="setuju" value="0" /><button className="btn btn-secondary" type="submit">Tolak</button></form>
                </div></td></tr>))}</tbody>
          </table>
        )}

        <h2 className="t-heading-2" style={{ marginTop: 32 }}>Sudah diputuskan</h2>
        {!lain.length ? <p className="muted">Belum ada.</p> : (
          <table className="table" style={{ marginTop: 12 }}>
            <thead><tr><th>Pemohon</th><th>Sekolah</th><th>Kontak</th><th>Status</th><th>Kode</th></tr></thead>
            <tbody>{lain.map((r) => (
              <tr key={r.id}><td>{r.nama}</td><td>{r.sekolah} · {r.jenjang}</td><td>{r.kontak}</td>
                <td>{r.status === 'disetujui' ? (r.dipakai_oleh ? `Sudah dipakai ${r.dipakai_at ? formatDateTime(r.dipakai_at) : ''}` : 'Disetujui, kode belum dipakai') : 'Ditolak'}</td>
                <td>{r.kode && !r.dipakai_oleh ? <code className="code-box" style={{ fontSize: 18 }}>{prettyCode(r.kode)}</code> : '–'}</td></tr>))}</tbody>
          </table>
        )}

        <h2 className="t-heading-2" style={{ marginTop: 32 }}>Guru tamu aktif ({tamu.filter((t) => t.aktif).length})</h2>
        {!tamu.length ? <p className="muted">Belum ada guru tamu.</p> : (
          <table className="table" style={{ marginTop: 12 }}>
            <thead><tr><th>Nama</th><th>Sekolah</th><th>Sejak</th><th>Status</th></tr></thead>
            <tbody>{tamu.map((t) => (
              <tr key={t.user_id}><td>{t.profiles?.display_name ?? '–'}</td><td>{t.sekolah} · {t.jenjang}</td><td>{formatDateTime(t.created_at)}</td>
                <td><form action={aturAktif}><input type="hidden" name="user_id" value={t.user_id} /><input type="hidden" name="aktif" value={t.aktif ? '0' : '1'} />
                  <button className="btn btn-secondary" type="submit">{t.aktif ? 'Nonaktifkan' : 'Aktifkan lagi'}</button></form></td></tr>))}</tbody>
          </table>
        )}
      </main>
      <Footer />
    </>
  );
}
