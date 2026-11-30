'use client';
import { useActionState } from 'react';
import { joinWithCode, type FormState } from '../kelas/actions';

export function JoinForm({ code }: { code?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(joinWithCode, {});
  return (
    <form action={action} className="stack" noValidate>
      <div className="field">
        <label htmlFor="kode">Kode</label>
        <input id="kode" name="kode" defaultValue={code ?? ''} autoComplete="off" autoCapitalize="characters" placeholder="ABCD-2345" required />
      </div>
      {state.error ? <div className="notice notice-danger" role="alert"><strong>Belum berhasil</strong>{state.error}</div> : null}
      <button className="btn btn-primary" type="submit" disabled={pending}>{pending ? 'Memproses…' : 'Gabung'}</button>
    </form>
  );
}
