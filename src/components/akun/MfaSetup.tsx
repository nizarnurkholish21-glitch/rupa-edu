'use client';
// Verifikasi dua langkah (TOTP) lewat Supabase Auth. Kode rahasia tidak pernah melewati server RUPA EDU.
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { browserSupabase } from '@/lib/supabase/browser';

type Factor = { id: string; friendly_name?: string; status: string; created_at: string };

export function MfaSetup({ url, anonKey }: { url: string; anonKey: string }) {
  const router = useRouter();
  const db = browserSupabase(url, anonKey);
  const [factors, setFactors] = useState<Factor[]>([]);
  const [enroll, setEnroll] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const load = async () => { const { data } = await db.auth.mfa.listFactors(); setFactors((data?.totp ?? []) as Factor[]); };
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const verified = factors.filter((f) => f.status === 'verified');

  const start = async () => {
    setMsg({});
    for (const f of factors.filter((x) => x.status !== 'verified')) await db.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await db.auth.mfa.enroll({ factorType: 'totp', friendlyName: `RUPA EDU ${new Date().toISOString().slice(0, 10)}` });
    if (error || !data) { setMsg({ error: error?.message.includes('disabled') ? 'Verifikasi dua langkah belum diaktifkan di Supabase (Authentication → Multi-Factor).' : error?.message ?? 'Gagal memulai.' }); return; }
    setEnroll({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  };
  const confirm = async () => {
    if (!enroll) return;
    const { error } = await db.auth.mfa.challengeAndVerify({ factorId: enroll.id, code: code.replace(/\D/g, '') });
    if (error) { setMsg({ error: 'Kode salah atau kedaluwarsa. Coba kode terbaru di aplikasi.' }); return; }
    setEnroll(null); setCode(''); setMsg({ ok: 'Verifikasi dua langkah aktif. Mulai sekarang, halaman admin meminta kode dari aplikasi.' }); await load(); router.refresh();
  };
  const remove = async (id: string) => {
    if (!window.confirm('Matikan verifikasi dua langkah? Akun admin menjadi kurang aman.')) return;
    const { error } = await db.auth.mfa.unenroll({ factorId: id });
    setMsg(error ? { error: 'Untuk mematikan, masuk dulu dengan kode (sesi terverifikasi).' } : { ok: 'Verifikasi dua langkah dimatikan.' }); await load(); router.refresh();
  };

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 640 }}>
      {verified.length ? (
        <div className="notice" role="status"><strong>Aktif</strong>Akun ini memakai verifikasi dua langkah sejak {new Date(verified[0]!.created_at).toLocaleDateString('id-ID')}.
          <div style={{ marginTop: 8 }}><button type="button" className="btn btn-secondary" onClick={() => remove(verified[0]!.id)}>Matikan</button></div></div>
      ) : enroll ? (
        <div className="card stack" style={{ gap: 12 }}>
          <p><strong>1.</strong> Pasang aplikasi autentikator di HP (Google Authenticator, Microsoft Authenticator, atau Aegis).</p>
          <p><strong>2.</strong> Pindai kode QR ini dengan aplikasi tersebut:</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={enroll.qr} alt="Kode QR untuk aplikasi autentikator" width={200} height={200} style={{ background: 'var(--surface)', padding: 8, borderRadius: 8 }} />
          <p className="t-body-sm muted">Tidak bisa memindai? Ketik kunci ini di aplikasi: <code style={{ wordBreak: 'break-all' }}>{enroll.secret}</code></p>
          <div className="field" style={{ maxWidth: 240 }}><label htmlFor="kode">3. Masukkan 6 angka dari aplikasi</label>
            <input id="kode" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} style={{ fontSize: 22, letterSpacing: 4 }} /></div>
          <div><button type="button" className="btn btn-primary" onClick={confirm} disabled={code.replace(/\D/g, '').length !== 6}>Aktifkan</button></div>
        </div>
      ) : (
        <div className="stack" style={{ gap: 8 }}>
          <p>Verifikasi dua langkah menambah kode 6 angka dari HP saat membuka fitur admin, sehingga akun tetap aman walau kata sandi bocor.</p>
          <div><button type="button" className="btn btn-primary" onClick={start}>Aktifkan verifikasi dua langkah</button></div>
        </div>
      )}
      {msg.error ? <div className="notice notice-danger" role="alert"><strong>Belum berhasil</strong>{msg.error}</div> : msg.ok ? <div className="notice" role="status"><strong>Berhasil</strong>{msg.ok}</div> : null}
      <p className="t-body-sm muted">Simpan cadangan: catat kunci di tempat aman. Bila HP hilang, super admin lain (atau Anda lewat dasbor Supabase → Authentication → Users) perlu menghapus faktor 2FA akun ini.</p>
    </div>
  );
}

export function MfaChallenge({ url, anonKey, next }: { url: string; anonKey: string; next: string }) {
  const router = useRouter();
  const db = browserSupabase(url, anonKey);
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    const { data } = await db.auth.mfa.listFactors();
    const f = (data?.totp ?? []).find((x: { status: string }) => x.status === 'verified') as { id: string } | undefined;
    if (!f) { router.push(next); return; }
    const { error } = await db.auth.mfa.challengeAndVerify({ factorId: f.id, code: code.replace(/\D/g, '') });
    if (error) { setErr('Kode salah atau kedaluwarsa.'); return; }
    router.push(next); router.refresh();
  };
  return (
    <form className="stack" style={{ gap: 12, maxWidth: 320 }} onSubmit={(e) => { e.preventDefault(); void go(); }}>
      <div className="field"><label htmlFor="kode2">Kode 6 angka dari aplikasi autentikator</label>
        <input id="kode2" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} style={{ fontSize: 22, letterSpacing: 4 }} /></div>
      {err ? <p role="alert" style={{ color: 'var(--danger)' }}>{err}</p> : null}
      <div><button className="btn btn-primary" type="submit" disabled={code.replace(/\D/g, '').length !== 6}>Verifikasi</button></div>
    </form>
  );
}
