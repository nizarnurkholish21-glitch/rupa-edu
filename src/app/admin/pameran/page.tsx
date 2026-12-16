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
import { keadaanTayang, STATUS_LABEL, type Pameran } from '@/lib/pameran/types';
import { hapusKurator, tambahKurator } from './actions';

export const metadata: Metadata = { title: 'Kurasi pameran', robots: { index: false } };
export const dynamic = 'force-dynamic';

type Baris = Pameran & { pameran_3d_karya: { count: number }[] };
const TAYANG = { terjadwal: 'Terjadwal', berjalan: 'Sedang berlangsung', arsip: 'Arsip' } as const;

export default async function KurasiPameran() {
  if (!supabaseConfig()) notFound();
  const user = await getCurrentUser();
  if (!user) redirect('/masuk?lanjut=/admin/pameran');
  const db = await createServerSupabase();
  const { data: kurator } = await db.rpc('is_kurator_pameran');
  if (!kurator) notFound();
  const superAdmin = user.memberships.some((m) => m.role === 'super_admin');
  const [{ data }, { data: kur }] = await Promise.all([
    db.from('pameran_3d').select('*, pameran_3d_karya(count)').neq('status', 'draf').order('diajukan_at', { ascending: false, nullsFirst: false }).limit(300),
    superAdmin ? db.rpc('daftar_kurator_pameran') : Promise.resolve({ data: [] }),
  ]);
  const rows = (data ?? []) as unknown as Baris[];
  const antre = rows.filter((r) => r.status === 'diajukan');
  const lain = rows.filter((r) => r.status !== 'diajukan');
  const kurators = (kur ?? []) as { user_id: string; nama: string; email: string; created_at: string }[];

  const tabel = (list: Baris[]) => (
    <table className="table" style={{ marginTop: 12 }}>
      <thead><tr><th>Pameran</th><th>Pengaju</th><th>Karya</th><th>Status</th></tr></thead>
      <tbody>{list.map((r) => {
        const t = keadaanTayang(r);
        return (
          <tr key={r.id}>
            <td><Link href={`/admin/pameran/${r.id}`}>{r.judul}</Link>{r.diajukan_at ? <><br /><span className="t-body-sm muted">diajukan {formatDateTime(r.diajukan_at)}</span></> : null}</td>
            <td>{r.pengaju_nama}<br /><span className="t-body-sm muted">{r.pengaju_kategori === 'guru' ? 'Guru' : 'Umum'}{r.pengaju_instansi ? ` · ${r.pengaju_instansi}` : ''}</span></td>
            <td>{r.pameran_3d_karya[0]?.count ?? 0}</td>
            <td>{t ? TAYANG[t] : STATUS_LABEL[r.status]}{t && r.mulai && r.selesai ? <><br /><span className="t-body-sm muted">{formatDateTime(r.mulai)} – {formatDateTime(r.selesai)}</span></> : null}</td>
          </tr>);
      })}</tbody>
    </table>
  );

  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48, paddingBottom: 48 }}>
        <h1 className="t-heading-1">Kurasi pameran 3D</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: '72ch' }}>Tinjau pengajuan, tulis teks kuratorial, dan atur jadwal tayang. Pameran tampil untuk umum sejak waktu mulai, lalu menjadi arsip yang tetap bisa dikunjungi.</p>

        <h2 className="t-heading-2" style={{ marginTop: 32 }}>Menunggu tinjauan ({antre.length})</h2>
        {antre.length ? tabel(antre) : <p className="muted">Tidak ada pengajuan baru.</p>}

        <h2 className="t-heading-2" style={{ marginTop: 32 }}>Semua pameran</h2>
        {lain.length ? tabel(lain) : <p className="muted">Belum ada.</p>}

        {superAdmin ? (
          <section style={{ marginTop: 40, maxWidth: 720 }}>
            <h2 className="t-heading-2">Kurator</h2>
            <p className="muted t-body-sm" style={{ margin: '4px 0 12px' }}>Anda kurator utama. Tunjuk guru lain dengan alamat email akunnya (akun harus sudah terdaftar sebagai guru).</p>
            {kurators.length ? (
              <table className="table"><thead><tr><th>Nama</th><th>Email</th><th>Sejak</th><th /></tr></thead>
                <tbody>{kurators.map((k) => (
                  <tr key={k.user_id}><td>{k.nama}</td><td>{k.email}</td><td className="t-body-sm">{formatDateTime(k.created_at)}</td>
                    <td><form action={hapusKurator}><input type="hidden" name="user_id" value={k.user_id} /><button className="btn btn-secondary" type="submit">Cabut</button></form></td></tr>))}
                </tbody></table>
            ) : <p className="muted">Belum ada kurator tunjukan.</p>}
            <div style={{ marginTop: 16 }}>
              <ActionForm action={tambahKurator} submit="Tunjuk sebagai kurator">
                <div className="field"><label htmlFor="email">Email guru</label><input id="email" name="email" type="email" required /></div>
              </ActionForm>
            </div>
          </section>
        ) : null}
      </main>
      <Footer />
    </>
  );
}
