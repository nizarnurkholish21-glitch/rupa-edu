import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { getCurrentUser } from '@/lib/auth';
import { supabaseConfig } from '@/lib/config';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatDateTime, isoToWibInput } from '@/lib/lms/format';
import { muatPengajuan } from '@/lib/pameran/server';
import { keadaanTayang, MIN_KARYA, STATUS_LABEL, ukuranTeks } from '@/lib/pameran/types';
import { putuskanPameran, simpanKurasi } from '../actions';

export const metadata: Metadata = { title: 'Tinjau pameran', robots: { index: false } };
export const dynamic = 'force-dynamic';

interface Hadir { id: string; kategori: 'siswa' | 'guru' | 'umum'; nama: string; sekolah: string; kelas: string; domisili: string; hp: string | null; created_at: string }

export default async function TinjauPameran({ params }: { params: Promise<{ id: string }> }) {
  if (!supabaseConfig()) notFound();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect(`/masuk?lanjut=/admin/pameran/${id}`);
  const db = await createServerSupabase();
  const { data: kurator } = await db.rpc('is_kurator_pameran');
  if (!kurator) notFound();
  const data = await muatPengajuan(db, id);
  if (!data) notFound();
  const { pameran: p, karya } = data;
  const { data: h } = await db.from('pameran_3d_hadir').select('*').eq('pameran_id', id).order('created_at', { ascending: false }).limit(1000);
  const hadir = (h ?? []) as Hadir[];
  const tayang = keadaanTayang(p);
  const bisaPutus = p.status === 'diajukan' || p.status === 'disetujui' || p.status === 'diturunkan';

  const keputusan = (nilai: string, label: string, perluCatatan: boolean) => (
    <ActionForm action={putuskanPameran} submit={label} resetOnOk={false} className="stack card">
      <input type="hidden" name="id" value={p.id} /><input type="hidden" name="keputusan" value={nilai} />
      <div className="field"><label htmlFor={`c-${nilai}`}>Catatan untuk pengaju{perluCatatan ? '' : ' (opsional)'}</label>
        <textarea id={`c-${nilai}`} name="catatan" maxLength={1000} required={perluCatatan} style={{ minHeight: 80 }} /></div>
    </ActionForm>
  );

  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <p className="t-body-sm"><Link href="/admin/pameran">Kurasi pameran</Link> / {p.judul}</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 4px' }}>{p.judul}</h1>
        <p><span className="badge">{tayang ? { terjadwal: 'Terjadwal', berjalan: 'Sedang berlangsung', arsip: 'Arsip' }[tayang] : STATUS_LABEL[p.status]}</span>
          <span className="t-body-sm muted"> · {karya.length} karya{p.diajukan_at ? ` · diajukan ${formatDateTime(p.diajukan_at)}` : ''}</span></p>

        <section className="card stack" style={{ marginTop: 16, maxWidth: 880, gap: 4 }}>
          <strong>Pengaju</strong>
          <span>{p.pengaju_nama} · {p.pengaju_kategori === 'guru' ? 'Guru' : 'Umum'}{p.pengaju_instansi ? ` · ${p.pengaju_instansi}` : ''}</span>
          <span className="t-body-sm">HP/WhatsApp: {p.pengaju_hp}</span>
          <span className="t-body-sm muted">Pernyataan izin karya: {p.pernyataan_izin ? 'sudah dicentang' : 'belum'}</span>
          {p.tema ? <p style={{ marginTop: 8 }}>{p.tema}</p> : null}
        </section>

        <h2 className="t-heading-2" style={{ marginTop: 32 }}>Karya</h2>
        {karya.length < MIN_KARYA ? <p className="notice notice-danger" style={{ marginTop: 8 }}>Kurang dari {MIN_KARYA} karya.</p> : null}
        <ul className="art-grid" style={{ listStyle: 'none', padding: 0, marginTop: 12 }}>
          {karya.map((k, i) => (
            <li key={k.id} className="card stack" style={{ gap: 6 }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- tautan bertanda tangan Supabase */}
              {k.thumb ? <a href={k.thumb} target="_blank" rel="noreferrer"><img src={k.thumb} alt={k.judul} loading="lazy" style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'contain', background: 'var(--surface-sunken)', borderRadius: 'var(--radius-sm)' }} /></a>
                : <div className="muted t-body-sm" style={{ aspectRatio: '4 / 3', display: 'grid', placeItems: 'center', background: 'var(--surface-sunken)' }}>Foto tidak tersedia</div>}
              <strong>{i + 1}. {k.judul}</strong>
              <span className="t-body-sm">{k.seniman}{k.tahun ? `, ${k.tahun}` : ''}</span>
              <span className="t-body-sm muted">{k.dimensi} · {k.jenis}{k.media ? ` · ${k.media}` : ''} · {ukuranTeks(k)}</span>
              <span className="t-body-sm muted">{k.fotoUrl.length} foto{k.model_glb ? ' · model .glb' : ''}{k.sumber === 'jejak' ? ' · dari Jejak Karya' : ''}</span>
              {k.konsep ? <details><summary className="t-body-sm">Konsep</summary><p className="t-body-sm">{k.konsep}</p></details> : null}
            </li>))}
        </ul>

        <section className="card" style={{ marginTop: 32, maxWidth: 880 }}>
          <h2 className="t-heading-3" style={{ marginBottom: 12 }}>Kurasi</h2>
          <ActionForm action={simpanKurasi} submit="Simpan kurasi" resetOnOk={false}>
            <input type="hidden" name="id" value={p.id} />
            <div className="field"><label htmlFor="judul">Judul pameran</label><input id="judul" name="judul" required maxLength={120} defaultValue={p.judul} /></div>
            <div className="field"><label htmlFor="tema">Ringkasan tema (tampil di daftar pameran)</label><textarea id="tema" name="tema" maxLength={1500} defaultValue={p.tema} style={{ minHeight: 80 }} /></div>
            <div className="field"><label htmlFor="teks_kuratorial">Teks kuratorial (dipasang di pintu masuk ruang pameran)</label>
              <textarea id="teks_kuratorial" name="teks_kuratorial" maxLength={6000} defaultValue={p.teks_kuratorial} style={{ minHeight: 240 }} />
              <span className="hint">Minimal 50 huruf. Pisahkan paragraf dengan baris kosong.</span></div>
            <div className="grid-3" style={{ gap: 12 }}>
              <div className="field"><label htmlFor="mulai">Mulai tayang (WIB)</label><input id="mulai" name="mulai" type="datetime-local" defaultValue={isoToWibInput(p.mulai)} /></div>
              <div className="field"><label htmlFor="selesai">Selesai (WIB)</label><input id="selesai" name="selesai" type="datetime-local" defaultValue={isoToWibInput(p.selesai)} />
                <span className="hint">Setelah selesai, pameran pindah ke arsip dan tetap bisa dikunjungi.</span></div>
            </div>
          </ActionForm>
        </section>

        {bisaPutus ? (
          <section style={{ marginTop: 32, maxWidth: 880 }}>
            <h2 className="t-heading-3">Keputusan</h2>
            <p className="muted t-body-sm" style={{ margin: '4px 0 12px' }}>Simpan kurasi lebih dulu. Menyetujui butuh teks kuratorial serta jadwal mulai dan selesai.</p>
            <div className="grid-3" style={{ gap: 12, alignItems: 'start' }}>
              {p.status !== 'disetujui' ? keputusan('setujui', 'Setujui & jadwalkan', false) : null}
              {keputusan('revisi', 'Kembalikan untuk revisi', true)}
              {p.status === 'diajukan' ? keputusan('tolak', 'Tolak', true) : null}
              {p.status === 'disetujui' ? keputusan('turunkan', 'Turunkan dari tampilan umum', true) : null}
            </div>
          </section>
        ) : null}

        <section style={{ marginTop: 40 }}>
          <h2 className="t-heading-2">Daftar hadir ({hadir.length})</h2>
          <p className="muted t-body-sm" style={{ margin: '4px 0 12px' }}>Hanya kurator yang melihat data ini. Nomor HP terhapus otomatis 90 hari setelah diisi; siswa tidak dimintai nomor HP.</p>
          {!hadir.length ? <p className="muted">Belum ada pengunjung.</p> : (
            <table className="table">
              <thead><tr><th>Waktu</th><th>Kategori</th><th>Nama panggilan</th><th>Asal</th><th>HP</th></tr></thead>
              <tbody>{hadir.map((x) => (
                <tr key={x.id}><td className="t-body-sm">{formatDateTime(x.created_at)}</td><td>{x.kategori}</td><td>{x.nama}</td>
                  <td>{x.kategori === 'umum' ? x.domisili : `${x.sekolah}${x.kelas ? ` · kelas ${x.kelas}` : ''}`}</td>
                  <td>{x.hp ?? '–'}</td></tr>))}</tbody>
            </table>
          )}
        </section>
      </main>
      <Footer />
    </>
  );
}
