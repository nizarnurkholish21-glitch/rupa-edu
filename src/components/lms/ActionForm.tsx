'use client';
// Formulir umum untuk aksi server yang mengembalikan { error?, ok? }: menampilkan pesan, mengosongkan isian setelah berhasil.
import { useActionState, useEffect, useRef, type ReactNode } from 'react';
import type { FormState } from '@/app/kelas/actions';

export function ActionForm({ action, children, submit, pendingLabel = 'Menyimpan…', resetOnOk = true, className = 'stack' }: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  children: ReactNode; submit: string; pendingLabel?: string; resetOnOk?: boolean; className?: string;
}) {
  const [state, run, pending] = useActionState<FormState, FormData>(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok && resetOnOk) ref.current?.reset(); }, [state, resetOnOk]);
  return (
    <form ref={ref} action={run} className={className}>
      {children}
      {state.error ? <div className="notice notice-danger" role="alert"><strong>Belum berhasil</strong>{state.error}</div> : null}
      {state.ok ? <div className="notice" role="status"><strong>Berhasil</strong>{state.ok}</div> : null}
      <div><button className="btn btn-primary" type="submit" disabled={pending}>{pending ? pendingLabel : submit}</button></div>
    </form>
  );
}
