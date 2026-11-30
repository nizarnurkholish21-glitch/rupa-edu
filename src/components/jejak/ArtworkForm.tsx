'use client';
// Formulir karya: data dasar, cerita proses, foto (maks 8, diperkecil & tanpa data lokasi), dan visibilitas.
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createArtwork, updateArtwork, type ArtworkFields } from '@/app/karya/actions';
import { resizeImage } from '@/lib/image-resize';
import { browserSupabase } from '@/lib/supabase/browser';
import { VISIBILITY, type Visibility } from '@/lib/jejak/types';

interface Props {
  supabaseUrl: string; anonKey: string; id?: string;
  initial: ArtworkFields; initialImages: { path: string; url: string | null }[];
}
const MAX = 8;

export function ArtworkForm(p: Props) {
  const router = useRouter();
  const [f, setF] = useState<ArtworkFields>(p.initial);
  const [kept, setKept] = useState(p.initialImages);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const set = <K extends keyof ArtworkFields>(k: K, v: ArtworkFields[K]) => setF({ ...f, [k]: v });
  const slots = MAX - kept.length;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg({});
    const db = browserSupabase(p.supabaseUrl, p.anonKey);
    let id = p.id;
    const uploaded: string[] = [];
    try {
      if (!id) {
        setBusy('Menyimpan karya…');
        const r = await createArtwork({ ...f, visibility: 'pribadi' });
        if (r.error || !r.id) { setMsg({ error: r.error ?? 'Gagal menyimpan.' }); return; }
        id = r.id;
      }
      for (const [i, file] of files.slice(0, slots).entries()) {
        setBusy(`Memperkecil dan mengunggah foto ${i + 1} dari ${Math.min(files.length, slots)}…`);
        const blob = await resizeImage(file);
        const path = `jejak/${id}/${crypto.randomUUID()}.jpg`;
        const { error } = await db.storage.from('karya').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
        if (error) throw new Error(`Unggah foto gagal: ${error.message}`);
        uploaded.push(path);
      }
      setBusy('Menyimpan…');
      const r = await updateArtwork(id, f, [...kept.map((k) => k.path), ...uploaded]);
      if (r.error) { if (uploaded.length) await db.storage.from('karya').remove(uploaded); setMsg(r); return; }
      const removed = p.initialImages.filter((x) => !kept.some((k) => k.path === x.path)).map((x) => x.path);
      if (removed.length) await db.storage.from('karya').remove(removed);
      router.push(`/karya/${id}?ok=simpan`);
      router.refresh();
    } catch (err) {
      if (uploaded.length) await db.storage.from('karya').remove(uploaded).catch(() => undefined);
      setMsg({ error: err instanceof Error ? err.message : 'Terjadi kesalahan.' });
      if (!p.id && id) router.push(`/karya/${id}/ubah`);
    } finally { setBusy(null); }
  }

  return (
    <form onSubmit={submit} className="stack" style={{ maxWidth: 760 }}>
      <div className="field"><label htmlFor="title">Judul karya</label><input id="title" value={f.title} onChange={(e) => set('title', e.target.value)} required maxLength={120} /></div>
      <div className="row">
        <div className="field"><label htmlFor="technique">Teknik</label><input id="technique" value={f.technique} onChange={(e) => set('technique', e.target.value)} maxLength={120} placeholder="mis. arsir, cat air, makrame" /></div>
        <div className="field"><label htmlFor="materials">Alat & bahan</label><input id="materials" value={f.materials} onChange={(e) => set('materials', e.target.value)} maxLength={200} placeholder="mis. pensil 2B, kertas A4" /></div>
        <div className="field" style={{ flex: '0 0 180px' }}><label htmlFor="made_on">Tanggal dibuat</label><input id="made_on" type="date" value={f.made_on ?? ''} onChange={(e) => set('made_on', e.target.value || null)} /></div>
      </div>
      <div className="field"><label htmlFor="description">Cerita proses & refleksi</label>
        <textarea id="description" value={f.description} onChange={(e) => set('description', e.target.value)} maxLength={4000} style={{ minHeight: 140 }}
          placeholder="Dari mana idenya? Bagaimana prosesnya, apa yang kamu ubah (revisi), dan apa yang kamu pelajari?" /></div>

      <div className="field">
        <label htmlFor="foto">Foto karya, sketsa, dan proses ({kept.length + Math.min(files.length, slots)}/{MAX})</label>
        {kept.length ? (
          <div className="thumbs">{kept.map((k) => (
            <figure key={k.path} style={{ margin: 0 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {k.url ? <img src={k.url} alt="Foto karya" /> : <span className="muted">Foto</span>}
              <button type="button" className="btn btn-secondary" style={{ marginTop: 4 }} onClick={() => setKept(kept.filter((x) => x.path !== k.path))}>Hapus foto</button>
            </figure>
          ))}</div>
        ) : null}
        {slots > 0 ? <input id="foto" type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, slots))} /> : null}
        <span className="hint">Urutkan dari sketsa awal sampai karya jadi. Foto diperkecil otomatis dan data lokasinya dihapus. Hindari foto wajah.</span>
      </div>

      <fieldset className="card stack" style={{ gap: 8 }}>
        <legend className="t-title" style={{ padding: '0 4px' }}>Siapa yang boleh melihat?</legend>
        {(Object.keys(VISIBILITY) as Visibility[]).map((v) => (
          <label key={v} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
            <input type="radio" name="visibility" checked={f.visibility === v} onChange={() => set('visibility', v)} style={{ marginTop: 4 }} />
            <span><strong>{VISIBILITY[v].label}</strong><br /><span className="t-body-sm muted">{VISIBILITY[v].info}</span></span>
          </label>
        ))}
        {f.visibility === 'publik' ? (
          <div className="field" style={{ marginTop: 8 }}><label htmlFor="credit">Nama tampilan di Galeri</label>
            <input id="credit" value={f.public_credit} onChange={(e) => set('public_credit', e.target.value)} maxLength={60} />
            <span className="hint">Boleh nama samaran. Jangan tulis nama lengkap, sekolah, atau kontak. Orang tua/wali akan melihat nama ini sebelum menyetujui.</span></div>
        ) : null}
        <p className="t-body-sm muted">Mengubah karya yang sudah tayang akan menurunkannya sementara sampai ditinjau ulang.</p>
      </fieldset>

      {msg.error ? <div className="notice notice-danger" role="alert"><strong>Belum berhasil</strong>{msg.error}</div> : null}
      <div><button className="btn btn-primary" type="submit" disabled={Boolean(busy)}>{busy ?? (p.id ? 'Simpan perubahan' : 'Simpan ke Jejak Karya')}</button></div>
    </form>
  );
}
