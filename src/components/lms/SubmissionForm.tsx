'use client';
// Pengumpulan tugas: teks + foto karya. Foto diperkecil di browser lalu diunggah langsung ke Storage
// (jalur dibatasi RLS ke folder milik siswa), kemudian daftar foto disimpan lewat aksi server.
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { saveSubmission } from '@/app/kelas/actions';
import { resizeImage } from '@/lib/image-resize';
import { browserSupabase } from '@/lib/supabase/browser';

interface Props {
  supabaseUrl: string; anonKey: string; classId: string; assignmentId: string; userId: string;
  maxImages: number; locked: boolean; initialBody: string; initialImages: { path: string; url: string | null }[];
}

export function SubmissionForm(p: Props) {
  const router = useRouter();
  const [body, setBody] = useState(p.initialBody);
  const [kept, setKept] = useState(p.initialImages);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const slots = p.maxImages - kept.length;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg({});
    if (files.length > slots) { setMsg({ error: `Paling banyak ${p.maxImages} foto.` }); return; }
    const db = browserSupabase(p.supabaseUrl, p.anonKey);
    const uploaded: string[] = [];
    try {
      for (const [i, f] of files.entries()) {
        setBusy(`Memperkecil dan mengunggah foto ${i + 1} dari ${files.length}…`);
        const blob = await resizeImage(f);
        const path = `${p.classId}/${p.assignmentId}/${p.userId}/${crypto.randomUUID()}.jpg`;
        const { error } = await db.storage.from('karya').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
        if (error) throw new Error(/row-level|security|policy/i.test(error.message) ? 'Foto ditolak: tugas sudah dinilai atau tidak lagi terbuka.' : `Unggah gagal: ${error.message}`);
        uploaded.push(path);
      }
      setBusy('Menyimpan…');
      const removed = p.initialImages.filter((x) => !kept.some((k) => k.path === x.path)).map((x) => x.path);
      const r = await saveSubmission({ assignment_id: p.assignmentId, class_id: p.classId, body, images: [...kept.map((k) => k.path), ...uploaded] });
      if (r.error) {
        if (uploaded.length) await db.storage.from('karya').remove(uploaded);
        setMsg(r);
      } else {
        if (removed.length) await db.storage.from('karya').remove(removed);
        setFiles([]); setMsg(r); router.refresh();
      }
    } catch (err) {
      if (uploaded.length) await db.storage.from('karya').remove(uploaded).catch(() => undefined);
      setMsg({ error: err instanceof Error ? err.message : 'Terjadi kesalahan.' });
    } finally { setBusy(null); }
  }

  if (p.locked) return <div className="notice" role="status"><strong>Sudah dinilai</strong>Pengumpulan ini sudah dinilai guru sehingga tidak bisa diubah lagi.</div>;
  return (
    <form onSubmit={submit} className="stack">
      <div className="field"><label htmlFor="body">Jawaban / catatan karya</label>
        <textarea id="body" value={body} onChange={(e) => setBody(e.target.value)} maxLength={8000} placeholder="Ceritakan gagasan, alat, dan bahan yang kamu pakai." /></div>
      {p.maxImages > 0 ? (
        <div className="field">
          <label htmlFor="foto">Foto karya ({kept.length + files.length}/{p.maxImages})</label>
          {kept.length ? (
            <div className="thumbs">
              {kept.map((k) => (
                <figure key={k.path} style={{ margin: 0 }}>
                  {/* URL sementara dari Storage (privat); next/image tidak dipakai agar tidak tersimpan di cache publik. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {k.url ? <img src={k.url} alt="Foto karya yang sudah diunggah" /> : <span className="muted">Foto</span>}
                  <button type="button" className="btn btn-secondary" style={{ marginTop: 4 }} onClick={() => setKept(kept.filter((x) => x.path !== k.path))}>Hapus foto</button>
                </figure>
              ))}
            </div>
          ) : null}
          {slots > 0 ? <input id="foto" type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, slots))} /> : null}
          <span className="hint">Foto diperkecil otomatis (maks. 1600 px) dan data lokasi di foto ikut dihapus. Hanya kamu, gurumu, dan orang tua/walimu yang bisa melihatnya.</span>
        </div>
      ) : null}
      {msg.error ? <div className="notice notice-danger" role="alert"><strong>Belum berhasil</strong>{msg.error}</div> : null}
      {msg.ok ? <div className="notice" role="status"><strong>Berhasil</strong>{msg.ok}</div> : null}
      <div><button className="btn btn-primary" type="submit" disabled={Boolean(busy)}>{busy ?? (p.initialImages.length || p.initialBody ? 'Simpan perubahan' : 'Kumpulkan')}</button></div>
    </form>
  );
}
