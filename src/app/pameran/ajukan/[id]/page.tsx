import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { KaryaEditor, type JejakPilihan } from '@/components/pameran/KaryaEditor';
import { getCurrentUser } from '@/lib/auth';
import { supabaseConfig } from '@/lib/config';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatDateTime } from '@/lib/lms/format';
import { muatPengajuan } from '@/lib/pameran/server';
import { bolehDiubah, keadaanTayang, MIN_KARYA, STATUS_LABEL } from '@/lib/pameran/types';
import { ajukanPameran, hapusPameran, simpanPameran } from '../../actions';
import { DataPengaju } from '../DataPengaju';

export const metadata: Metadata = { title: 'Pengajuan pameran', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function PengajuanPameran({ params }: { params: Promise<{ id: string }> }) {
  const cfg = supabaseConfig();
  if (!cfg) notFound();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect(`/masuk?lanjut=/pameran/ajukan/${id}`);
  const db = await createServerSupabase();
  const data = await muatPengajuan(db, id);
  if (!data || data.pameran.pengaju_id !== user.id) notFound();
  const { pameran: p, karya } = data;
  const ubah = bolehDiubah(p.status);
  const tayang = keadaanTayang(p);

  // Guru: karya siswa yang sudah tayang publik (3 syarat) bisa dimasukkan lewat Jejak Karya.
  let jejak: JejakPilihan[] = [];
  if (ubah && user.memberships.some((m) => m.role === 'teacher' || m.role === 'school_admin')) {
    const { data: a } = await db.from('artworks').select('id,title,public_credit,images').not('published_at', 'is', null)
      .neq('owner_id', user.id).order('published_at', { ascending: false }).limit(200);
    const sudah = new Set(karya.map((k) => k.artwork_id));
    jejak = ((a ?? []) as { id: string; title: string; public_credit: string; images: string[] }[])
      .filter((x) => !sudah.has(x.id)).map((x) => ({ id: x.id, title: x.title, public_credit: x.public_credit, thumb: null }));
  }

  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <p className="t-body-sm"><Link href="/pameran/ajukan">Ajukan pameran</Link> / {p.judul}</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 4px' }}>{p.judul}</h1>
        <p><span className="badge">{STATUS_LABEL[p.status]}</span>
          {p.diajukan_at ? <span className="t-body-sm muted"> · diajukan {formatDateTime(p.diajukan_at)}</span> : null}</p>

        {p.catatan_kurator && (p.status === 'revisi' || p.status === 'ditolak' || p.status === 'diturunkan') ? (
          <div className="notice" style={{ marginTop: 16, maxWidth: '72ch' }}><strong>Catatan kurator</strong>{p.catatan_kurator}</div>
        ) : null}
        {p.status === 'disetujui' && p.mulai && p.selesai ? (
          <div className="notice" style={{ marginTop: 16, maxWidth: '72ch' }}>
            <strong>{tayang === 'terjadwal' ? 'Terjadwal' : tayang === 'berjalan' ? 'Sedang berlangsung' : 'Sudah menjadi arsip'}</strong>
            Tayang {formatDateTime(p.mulai)} sampai {formatDateTime(p.selesai)} WIB. Setelah itu pameran tetap bisa dikunjungi sebagai arsip.
          </div>
        ) : null}

        <section className="card" style={{ marginTop: 24, maxWidth: 880 }}>
          <h2 className="t-heading-3" style={{ marginBottom: 12 }}>Data pameran</h2>
          {ubah ? (
            <ActionForm action={simpanPameran} submit="Simpan data" resetOnOk={false}>
              <input type="hidden" name="id" value={p.id} />
              <DataPengaju awal={p} />
              <label className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                <input type="checkbox" name="pernyataan_izin" defaultChecked={p.pernyataan_izin} style={{ marginTop: 4 }} />
                <span>Saya menyatakan berhak memamerkan semua karya dalam pengajuan ini. Untuk karya milik orang lain, termasuk anak-anak,
                  saya sudah mendapat izin pemiliknya (dan orang tua/wali bila pemiliknya anak).</span>
              </label>
            </ActionForm>
          ) : (
            <div className="stack" style={{ gap: 4 }}>
              <p>{p.tema || <span className="muted">Tanpa uraian tema.</span>}</p>
              <p className="t-body-sm muted">{p.pengaju_nama} · {p.pengaju_kategori === 'guru' ? 'Guru' : 'Umum'}{p.pengaju_instansi ? ` · ${p.pengaju_instansi}` : ''}</p>
            </div>
          )}
        </section>

        <div style={{ marginTop: 32 }}>
          <KaryaEditor supabaseUrl={cfg.url} anonKey={cfg.anonKey} pameranId={p.id} bisaUbah={ubah} jejak={jejak}
            karya={karya} />
        </div>

        {ubah ? (
          <section className="card" style={{ marginTop: 32, maxWidth: 880 }}>
            <h2 className="t-heading-3">Kirim ke kurator</h2>
            <p className="muted t-body-sm" style={{ margin: '4px 0 12px' }}>
              {karya.length < MIN_KARYA ? `Masih kurang ${MIN_KARYA - karya.length} karya. ` : ''}
              Pastikan data sudah disimpan dan pernyataan izin dicentang. Setelah diajukan, karya tidak bisa diubah kecuali kurator meminta revisi.
            </p>
            <ActionForm action={ajukanPameran} submit="Ajukan ke kurator" pendingLabel="Mengirim…" resetOnOk={false}>
              <input type="hidden" name="id" value={p.id} />
            </ActionForm>
          </section>
        ) : null}

        {ubah || p.status === 'ditolak' ? (
          <form action={hapusPameran} style={{ marginTop: 24 }}>
            <input type="hidden" name="id" value={p.id} />
            <button className="btn btn-danger" type="submit">Hapus pengajuan ini</button>
          </form>
        ) : null}
      </main>
      <Footer />
    </>
  );
}
