'use client';
import { useActionState } from 'react';
import { createSchool, type SchoolState } from './actions';

export function SchoolForm() {
  const [state, action, pending] = useActionState<SchoolState, FormData>(createSchool, {});
  return (
    <form action={action} className="stack" style={{ maxWidth: 520 }}>
      <div className="field"><label htmlFor="name">Nama sekolah</label><input id="name" name="name" required maxLength={160} /></div>
      <div className="field"><label htmlFor="slug">Slug (opsional)</label><input id="slug" name="slug" placeholder="otomatis dari nama" maxLength={60} /><span className="hint">Untuk alamat, mis. sekolah-demo.</span></div>
      <label style={{ display: 'flex', gap: 8 }}><input type="checkbox" name="is_demo" defaultChecked /> Sekolah demo (data uji coba, bukan siswa sungguhan)</label>
      {state.error ? <div className="notice notice-danger" role="alert"><strong>Belum berhasil</strong>{state.error}</div> : null}
      <button className="btn btn-primary" type="submit" disabled={pending}>{pending ? 'Membuat…' : 'Buat sekolah'}</button>
    </form>
  );
}
