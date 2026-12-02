'use client';
// Unggah berkas sekolah (logo, contoh format, kalender akademik) ke Storage privat 'administrasi'.
// Jalur dibatasi policy: <school_id>/<jenis>/<nama>; hanya admin sekolah / super admin yang bisa menulis.
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { browserSupabase } from '@/lib/supabase/browser';
import { catatBerkas } from '@/app/admin/administrasi/actions';

const ACCEPT: Record<'logo' | 'format' | 'kalender', string> = {
  logo: 'image/png,image/jpeg',
  format: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf',
  kalender: 'application/pdf,image/png,image/jpeg,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};
const LABEL = { logo: 'Logo sekolah (PNG/JPG, maks. 10 MB)', format: 'Contoh format dokumen sekolah (Word .docx atau PDF)', kalender: 'Berkas kalender akademik (PDF, gambar, atau Excel .xlsx)' };

export function BerkasUpload({ url, anonKey, school, kind, tahun }: { url: string; anonKey: string; school: string; kind: 'logo' | 'format' | 'kalender'; tahun?: string }) {
  const id = useId();
  const router = useRouter();
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const [busy, setBusy] = useState(false);
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ACCEPT[kind].split(',').includes(file.type)) { setMsg({ error: 'Jenis berkas tidak didukung.' }); return; }
    if (file.size > 10 * 1024 * 1024) { setMsg({ error: 'Berkas lebih dari 10 MB.' }); return; }
    setBusy(true); setMsg({});
    const ext = (file.name.match(/\.[A-Za-z0-9]{1,5}$/)?.[0] ?? '').toLowerCase();
    const base = file.name.replace(/\.[^.]+$/, '').normalize('NFKD').replace(/[^A-Za-z0-9_-]+/g, '-').slice(0, 60) || kind;
    const path = `${school}/${kind}/${Date.now()}-${base}${ext}`;
    try {
      const { error } = await browserSupabase(url, anonKey).storage.from('administrasi').upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw new Error(error.message);
      const r = await catatBerkas({ school, kind, path, tahun });
      if (r.error) { await browserSupabase(url, anonKey).storage.from('administrasi').remove([path]); setMsg(r); return; }
      setMsg({ ok: `${file.name} terunggah.` });
      router.refresh();
    } catch (err) {
      setMsg({ error: `Unggah gagal: ${(err as Error).message}` });
    } finally { setBusy(false); }
  }
  return (
    <div className="field">
      <label htmlFor={id}>{LABEL[kind]}</label>
      <input id={id} type="file" accept={ACCEPT[kind]} onChange={pick} disabled={busy} />
      <span className="hint" role="status">{busy ? 'Mengunggah…' : msg.ok ?? ''}</span>
      {msg.error ? <span className="hint" role="alert" style={{ color: 'var(--danger)' }}>{msg.error}</span> : null}
    </div>
  );
}
