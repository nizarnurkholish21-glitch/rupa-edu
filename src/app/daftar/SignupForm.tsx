'use client';
import { useActionState } from 'react';
import { signup, type SignupState } from './actions';

export function SignupForm({ code, disabled }: { code?: string; disabled: boolean }) {
  const [state, action, pending] = useActionState<SignupState, FormData>(signup, {});
  return (
    <form action={action} className="stack" noValidate>
      <div className="field">
        <label htmlFor="kode">Kode dari guru atau sekolah</label>
        <input id="kode" name="kode" defaultValue={code ?? ''} autoComplete="off" autoCapitalize="characters" placeholder="ABCD-2345" required disabled={disabled} />
        <span className="hint">Kode dari guru atau admin (8 karakter, mis. ABCD-2345), atau kode pribadi di kartu siswa (10 karakter, mis. ABCDE-23456).</span>
        <span className="hint">Siswa: kode kelas dari guru. Orang tua/wali: kode wali dari guru kelas. Guru: kode guru dari admin sekolah.</span>
      </div>
      <div className="field">
        <label htmlFor="name">Nama panggilan</label>
        <input id="name" name="name" autoComplete="nickname" required maxLength={80} disabled={disabled} />
        <span className="hint">Nama ini dilihat guru dan teman sekelas. Tidak perlu nama lengkap.</span>
      </div>
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required disabled={disabled} />
      </div>
      <div className="field">
        <label htmlFor="password">Kata sandi</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} disabled={disabled} />
        <span className="hint">Minimal 10 karakter.</span>
      </div>
      {state.error ? <div className="notice notice-danger" role="alert"><strong>Belum berhasil</strong>{state.error}</div> : null}
      {state.info ? <div className="notice" role="status"><strong>Hampir selesai</strong>{state.info}</div> : null}
      <button className="btn btn-primary" type="submit" disabled={disabled || pending}>{pending ? 'Memproses…' : 'Daftar dan bergabung'}</button>
    </form>
  );
}
