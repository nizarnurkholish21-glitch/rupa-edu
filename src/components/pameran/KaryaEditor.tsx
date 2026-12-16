'use client';
// Penyunting daftar karya pengajuan pameran 3D: tambah/ubah/hapus karya, foto diperkecil di browser
// (tetap tajam untuk ruang 3D), model .glb opsional untuk karya 3D. Hak akses ditegakkan RLS database.
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { resizeImage } from '@/lib/image-resize';
import { browserSupabase } from '@/lib/supabase/browser';
import {
  cekGlb, FOTO_3D_MAKS, FOTO_BYTE_MAKS, FOTO_KUALITAS, FOTO_SISI_MAKS, JENIS_2D, JENIS_3D, MAX_KARYA, MIN_KARYA,
  ukuranTeks, type Dimensi, type KaryaPameran,
} from '@/lib/pameran/types';

export interface KaryaTampil extends KaryaPameran { thumb: string | null }
export interface JejakPilihan { id: string; title: string; public_credit: string; thumb: string | null }

interface Props {
  supabaseUrl: string; anonKey: string; pameranId: string; karya: KaryaTampil[]; bisaUbah: boolean; jejak: JejakPilihan[];
}

interface Isian {
  judul: string; seniman: string; konsep: string; dimensi: Dimensi; jenis: string; media: string; tahun: string;
  lebar: string; tinggi: string; dalam: string;
}
const KOSONG: Isian = { judul: '', seniman: '', konsep: '', dimensi: '2D', jenis: 'lukisan', media: '', tahun: '', lebar: '', tinggi: '', dalam: '' };
const angka = (v: string) => Number(v.replace(',', '.'));
const acak = () => Math.random().toString(36).slice(2, 10);
const pesanDb = (m: string) =>
  /row-level security|permission denied|tidak bisa diubah/i.test(m) ? 'Pengajuan ini sedang ditinjau kurator dan tidak bisa diubah.' : m;

export function KaryaEditor(p: Props) {
  const router = useRouter();
  const [ubah, setUbah] = useState<KaryaTampil | null>(null);
  const [buka, setBuka] = useState(false);
  const [f, setF] = useState<Isian>(KOSONG);
  const [foto, setFoto] = useState<File[]>([]);
  const [glb, setGlb] = useState<File | null>(null);
  const [hapusGlb, setHapusGlb] = useState(false);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [pesan, setPesan] = useState<{ error?: string; ok?: string }>({});
  const [jejakId, setJejakId] = useState('');
  const set = <K extends keyof Isian>(k: K, v: Isian[K]) => setF({ ...f, [k]: v });
  const db = () => browserSupabase(p.supabaseUrl, p.anonKey);
  const jenisList = f.dimensi === '2D' ? JENIS_2D : JENIS_3D;
  const penuh = p.karya.length >= MAX_KARYA;

  function mulai(k: KaryaTampil | null, dariJejak = false) {
    setPesan({}); setFoto([]); setGlb(null); setHapusGlb(false); setUbah(k); setBuka(true); setJejakId(dariJejak ? (p.jejak[0]?.id ?? '') : '');
    setF(k ? {
      judul: k.judul, seniman: k.seniman, konsep: k.konsep, dimensi: k.dimensi, jenis: k.jenis, media: k.media,
      tahun: k.tahun ? String(k.tahun) : '', lebar: String(k.lebar_cm), tinggi: String(k.tinggi_cm), dalam: k.dalam_cm ? String(k.dalam_cm) : '',
    } : KOSONG);
  }

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    setPesan({});
    const jejak = Boolean(jejakId) || ubah?.sumber === 'jejak';
    const lebar = angka(f.lebar), tinggi = angka(f.tinggi), dalam = f.dalam ? angka(f.dalam) : null;
    if (!(lebar > 0 && tinggi > 0)) return setPesan({ error: 'Isi lebar dan tinggi karya dalam cm.' });
    if (f.dimensi === '3D' && !(dalam && dalam > 0)) return setPesan({ error: 'Karya 3D perlu ukuran panjang/dalam (cm).' });
    const maksFoto = f.dimensi === '2D' ? 1 : FOTO_3D_MAKS;
    const lama = ubah?.foto ?? [];
    if (!jejak && !foto.length && !lama.length) return setPesan({ error: 'Unggah foto karya.' });
    if (foto.length > maksFoto) return setPesan({ error: f.dimensi === '2D' ? 'Karya 2D cukup satu foto.' : `Paling banyak ${FOTO_3D_MAKS} foto (beberapa sisi).` });
    if (glb) { const g = await cekGlb(glb); if (g) return setPesan({ error: g }); }

    const client = db();
    const baru: string[] = [];
    try {
      for (const [i, file] of foto.entries()) {
        setSibuk(`Memperkecil & mengunggah foto ${i + 1}/${foto.length}…`);
        const blob = await resizeImage(file, FOTO_SISI_MAKS, FOTO_KUALITAS, FOTO_BYTE_MAKS);
        const path = `${p.pameranId}/${acak()}.jpg`;
        const { error } = await client.storage.from('pameran3d').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
        if (error) throw new Error(`Foto gagal diunggah: ${pesanDb(error.message)}`);
        baru.push(path);
      }
      let modelPath = hapusGlb ? null : (ubah?.model_glb ?? null);
      if (glb && f.dimensi === '3D') {
        setSibuk('Mengunggah model 3D…');
        const path = `${p.pameranId}/${acak()}.glb`;
        const { error } = await client.storage.from('pameran3d').upload(path, glb, { contentType: 'model/gltf-binary', upsert: false });
        if (error) throw new Error(`Model gagal diunggah: ${pesanDb(error.message)}`);
        baru.push(path); modelPath = path;
      }
      if (f.dimensi === '2D') modelPath = null;
      setSibuk('Menyimpan…');
      const row = {
        judul: f.judul.trim() || '-', seniman: f.seniman.trim() || '-', konsep: f.konsep.trim(), dimensi: f.dimensi, jenis: f.jenis,
        media: f.media.trim(), tahun: f.tahun ? Number(f.tahun) : null, lebar_cm: lebar, tinggi_cm: tinggi,
        dalam_cm: f.dimensi === '3D' ? dalam : null, model_glb: modelPath,
        foto: jejak ? [] : (foto.length ? baru.filter((b) => !b.endsWith('.glb')) : lama),
      };
      const q = ubah
        ? client.from('pameran_3d_karya').update(row).eq('id', ubah.id).select('id')
        : client.from('pameran_3d_karya').insert({ ...row, pameran_id: p.pameranId, urutan: p.karya.length,
            ...(jejakId ? { sumber: 'jejak', artwork_id: jejakId } : {}) }).select('id');
      const { data, error } = await q;
      if (error) throw new Error(pesanDb(error.message));
      if (!data?.length) throw new Error('Pengajuan ini sedang ditinjau kurator dan tidak bisa diubah.');
      // Berkas lama yang diganti dibersihkan.
      const dibuang = [...(foto.length ? lama : []), ...(ubah?.model_glb && ubah.model_glb !== modelPath ? [ubah.model_glb] : [])];
      if (dibuang.length) await client.storage.from('pameran3d').remove(dibuang);
      setBuka(false); setPesan({ ok: ubah ? 'Karya diperbarui.' : 'Karya ditambahkan.' });
      router.refresh();
    } catch (err) {
      if (baru.length) await client.storage.from('pameran3d').remove(baru).catch(() => undefined);
      setPesan({ error: err instanceof Error ? err.message : 'Gagal menyimpan.' });
    } finally {
      setSibuk(null);
    }
  }

  async function hapus(k: KaryaTampil) {
    if (!window.confirm(`Hapus "${k.judul}" dari pengajuan?`)) return;
    const client = db();
    const { data, error } = await client.from('pameran_3d_karya').delete().eq('id', k.id).select('id');
    if (error || !data?.length) return setPesan({ error: pesanDb(error?.message ?? 'tidak bisa diubah') });
    const berkas = [...k.foto, ...(k.model_glb ? [k.model_glb] : [])];
    if (berkas.length) await client.storage.from('pameran3d').remove(berkas);
    router.refresh();
  }

  return (
    <section className="stack" style={{ gap: 12 }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
        <h2 className="t-heading-2">Karya ({p.karya.length} / minimal {MIN_KARYA})</h2>
        {p.bisaUbah && !penuh ? (
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-primary" onClick={() => mulai(null)}>Tambah karya</button>
            {p.jejak.length ? <button type="button" className="btn btn-secondary" onClick={() => mulai(null, true)}>Ambil dari Jejak Karya</button> : null}
          </div>
        ) : null}
      </div>
      {pesan.ok && !buka ? <div className="notice" role="status">{pesan.ok}</div> : null}
      {pesan.error && !buka ? <div className="notice notice-danger" role="alert"><strong>Belum berhasil</strong>{pesan.error}</div> : null}

      {buka ? (
        <form className="card stack" onSubmit={simpan} style={{ gap: 12 }}>
          <h3 className="t-heading-3">{ubah ? `Ubah: ${ubah.judul}` : jejakId ? 'Karya dari Jejak Karya' : 'Karya baru'}</h3>
          {jejakId || ubah?.sumber === 'jejak' ? (
            <>
              {!ubah ? (
                <div className="field"><label htmlFor="jejak">Karya siswa (sudah tayang publik)</label>
                  <select id="jejak" value={jejakId} onChange={(e) => setJejakId(e.target.value)}>
                    {p.jejak.map((j) => <option key={j.id} value={j.id}>{j.title} — {j.public_credit}</option>)}
                  </select>
                  <span className="hint">Judul, konsep, dan foto diambil dari Jejak Karya; yang tampil hanya nama samaran siswa. Lengkapi jenis dan ukuran.</span></div>
              ) : <p className="muted t-body-sm">Judul, konsep, dan foto diambil dari Jejak Karya.</p>}
            </>
          ) : (
            <>
              <div className="grid-3" style={{ gap: 12 }}>
                <div className="field"><label htmlFor="k-judul">Judul karya</label>
                  <input id="k-judul" required maxLength={120} value={f.judul} onChange={(e) => set('judul', e.target.value)} /></div>
                <div className="field"><label htmlFor="k-seniman">Nama seniman</label>
                  <input id="k-seniman" required maxLength={80} value={f.seniman} onChange={(e) => set('seniman', e.target.value)} />
                  <span className="hint">Untuk karya anak, pakai nama panggilan.</span></div>
                <div className="field"><label htmlFor="k-tahun">Tahun</label>
                  <input id="k-tahun" inputMode="numeric" pattern="[0-9]{4}" value={f.tahun} onChange={(e) => set('tahun', e.target.value)} /></div>
              </div>
              <div className="field"><label htmlFor="k-konsep">Konsep karya</label>
                <textarea id="k-konsep" maxLength={1500} value={f.konsep} onChange={(e) => set('konsep', e.target.value)} /></div>
            </>
          )}
          <div className="grid-3" style={{ gap: 12 }}>
            <div className="field"><label htmlFor="k-dimensi">Bentuk karya</label>
              <select id="k-dimensi" value={f.dimensi} onChange={(e) => { const d = e.target.value as Dimensi; setF({ ...f, dimensi: d, jenis: d === '2D' ? 'lukisan' : 'patung' }); }}>
                <option value="2D">2D (dipajang di dinding)</option><option value="3D">3D (dipajang di atas alas)</option>
              </select></div>
            <div className="field"><label htmlFor="k-jenis">Jenis karya</label>
              <select id="k-jenis" value={f.jenis} onChange={(e) => set('jenis', e.target.value)}>
                {jenisList.map((j) => <option key={j} value={j}>{j}</option>)}
              </select></div>
            <div className="field"><label htmlFor="k-media">Media / teknik</label>
              <input id="k-media" maxLength={120} placeholder="mis. akrilik di kanvas" value={f.media} onChange={(e) => set('media', e.target.value)} /></div>
          </div>
          <div className="grid-3" style={{ gap: 12 }}>
            <div className="field"><label htmlFor="k-lebar">Lebar (cm)</label>
              <input id="k-lebar" required inputMode="decimal" value={f.lebar} onChange={(e) => set('lebar', e.target.value)} /></div>
            <div className="field"><label htmlFor="k-tinggi">Tinggi (cm)</label>
              <input id="k-tinggi" required inputMode="decimal" value={f.tinggi} onChange={(e) => set('tinggi', e.target.value)} /></div>
            {f.dimensi === '3D' ? (
              <div className="field"><label htmlFor="k-dalam">Panjang / dalam (cm)</label>
                <input id="k-dalam" required inputMode="decimal" value={f.dalam} onChange={(e) => set('dalam', e.target.value)} /></div>
            ) : null}
          </div>
          <p className="hint t-body-sm muted">Ukuran asli dipakai untuk skala di ruang pameran, jadi isilah sesuai karya sebenarnya.</p>
          {!(jejakId || ubah?.sumber === 'jejak') ? (
            <div className="field"><label htmlFor="k-foto">{f.dimensi === '2D' ? 'Foto karya (1 foto, lurus dari depan)' : `Foto karya (1–${FOTO_3D_MAKS} foto dari beberapa sisi)`}</label>
              <input id="k-foto" type="file" accept="image/jpeg,image/png,image/webp" multiple={f.dimensi === '3D'} onChange={(e) => setFoto(Array.from(e.target.files ?? []))} />
              <span className="hint">Diperkecil otomatis ke sisi terpanjang {FOTO_SISI_MAKS} px (tetap tajam di layar) dan data lokasi foto dibuang.{ubah?.foto.length ? ' Kosongkan bila tidak ingin mengganti foto.' : ''}</span></div>
          ) : null}
          {f.dimensi === '3D' ? (
            <div className="field"><label htmlFor="k-glb">Model 3D .glb (opsional, maks. 15 MB)</label>
              <input id="k-glb" type="file" accept=".glb,model/gltf-binary" onChange={(e) => setGlb(e.target.files?.[0] ?? null)} />
              <span className="hint">Bila tidak ada, ruang 3D memakai foto beberapa sisi yang bisa diputar pengunjung.</span>
              {ubah?.model_glb ? <label className="t-body-sm"><input type="checkbox" checked={hapusGlb} onChange={(e) => setHapusGlb(e.target.checked)} /> Hapus model yang sudah ada</label> : null}</div>
          ) : null}
          {pesan.error ? <div className="notice notice-danger" role="alert"><strong>Belum berhasil</strong>{pesan.error}</div> : null}
          <div className="row" style={{ gap: 8 }}>
            <button className="btn btn-primary" type="submit" disabled={Boolean(sibuk)}>{sibuk ?? 'Simpan karya'}</button>
            <button className="btn btn-secondary" type="button" disabled={Boolean(sibuk)} onClick={() => setBuka(false)}>Batal</button>
          </div>
        </form>
      ) : null}

      {!p.karya.length ? <p className="muted">Belum ada karya.</p> : (
        <ul className="art-grid" style={{ listStyle: 'none', padding: 0 }}>
          {p.karya.map((k, i) => (
            <li key={k.id} className="card stack" style={{ gap: 6 }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- tautan bertanda tangan Supabase */}
              {k.thumb ? <img src={k.thumb} alt={k.judul} loading="lazy" style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'contain', background: 'var(--surface-sunken)', borderRadius: 'var(--radius-sm)' }} />
                : <div className="muted t-body-sm" style={{ aspectRatio: '4 / 3', display: 'grid', placeItems: 'center', background: 'var(--surface-sunken)' }}>Foto tidak tersedia</div>}
              <strong>{i + 1}. {k.judul}</strong>
              <span className="t-body-sm muted">{k.seniman} · {k.jenis} · {ukuranTeks(k)}{k.model_glb ? ' · model 3D' : ''}{k.sumber === 'jejak' ? ' · Jejak Karya' : ''}</span>
              {p.bisaUbah ? (
                <div className="row" style={{ gap: 6 }}>
                  <button type="button" className="btn btn-secondary" onClick={() => mulai(k)}>Ubah</button>
                  <button type="button" className="btn btn-danger" onClick={() => hapus(k)}>Hapus</button>
                </div>
              ) : null}
            </li>))}
        </ul>
      )}
    </section>
  );
}
