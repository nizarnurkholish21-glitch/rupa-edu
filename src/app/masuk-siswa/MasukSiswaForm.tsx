'use client';
import { useState } from 'react';
import { browserSupabase } from '@/lib/supabase/browser';

/**
 * Masuk siswa dengan kode + PIN 4 angka, tanpa email. Kode + PIN ditukar database (masuk_siswa) dengan akun buatan;
 * setelah itu masuk/daftar Supabase dari browser siswa dan klaim kode (masuk kelas).
 */
export function MasukSiswaForm({ url, anonKey }: { url: string; anonKey: string }) {
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);

  async function kirim(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const kode = String(fd.get('kode') ?? '').trim().toUpperCase().replace(/\s+/g, '');
    const pin = String(fd.get('pin') ?? '').trim();
    if (!/^[A-Z0-9]{1,10}-\d{2,3}$/.test(kode)) { setPesan('Tulis kode seperti di kartumu, mis. XII1-05.'); return; }
    if (!/^\d{4}$/.test(pin)) { setPesan('PIN terdiri dari 4 angka.'); return; }
    setSibuk(true); setPesan(null);
    try {
      const db = browserSupabase(url, anonKey);
      const { data, error } = await db.rpc('masuk_siswa', { p_kode: kode, p_pin: pin });
      if (error) throw new Error('Layanan sedang bermasalah. Coba lagi sebentar lagi.');
      const j = data as { ok: boolean; pesan?: string; email?: string; password?: string; baru?: boolean };
      if (!j.ok || !j.email || !j.password) { setPesan(j.pesan ?? 'Kode atau PIN salah.'); return; }
      const cred = { email: j.email, password: j.password };
      const pesanBatas = 'Terlalu banyak percobaan masuk dari jaringan ini. Tunggu beberapa menit lalu coba lagi.';
      // Pertama kali: langsung daftar (satu permintaan per siswa, hemat batas login per jaringan); berikutnya: masuk.
      let sesi = false;
      if (j.baru) {
        const d = await db.auth.signUp({ ...cred, options: { data: { display_name: kode } } });
        if (d.error && /rate|too many/i.test(d.error.message)) throw new Error(pesanBatas);
        sesi = Boolean(d.data.session);
      }
      if (!sesi) {
        const m = await db.auth.signInWithPassword(cred);
        if (m.error) throw new Error(/rate|too many/i.test(m.error.message) ? pesanBatas : 'Belum berhasil masuk. Coba lagi atau minta guru membuat PIN baru.');
      }
      const klaim = await db.rpc('klaim_kode_siswa', { p_kode: kode });
      if (klaim.error) throw new Error(klaim.error.message);
      const kelas = (klaim.data as { class_id?: string } | null)?.class_id;
      window.location.assign(kelas ? `/kelas/${kelas}` : '/ruang');
    } catch (err) {
      setPesan(err instanceof Error ? err.message : 'Belum berhasil masuk.');
    } finally {
      setSibuk(false);
    }
  }

  return (
    <form className="stack" onSubmit={kirim} noValidate>
      <div className="field"><label htmlFor="kode">Kode siswa</label>
        <input id="kode" name="kode" autoComplete="username" autoCapitalize="characters" placeholder="XII1-05" required maxLength={14} /></div>
      <div className="field"><label htmlFor="pin">PIN (4 angka)</label>
        <input id="pin" name="pin" type="password" inputMode="numeric" pattern="[0-9]{4}" autoComplete="current-password" maxLength={4} required /></div>
      {pesan ? <div className="notice notice-danger" role="alert"><strong>Belum berhasil</strong>{pesan}</div> : null}
      <button className="btn btn-primary" type="submit" disabled={sibuk}>{sibuk ? 'Memproses…' : 'Masuk'}</button>
    </form>
  );
}
