'use client';
import { ActionForm } from '@/components/lms/ActionForm';
import { createClass } from './actions';

export function CreateClassForm({ schools }: { schools: { id: string; name: string }[] }) {
  return (
    <ActionForm action={createClass} submit="Buat kelas" pendingLabel="Membuat…">
      {schools.length > 1 ? (
        <div className="field"><label htmlFor="school_id">Sekolah</label>
          <select id="school_id" name="school_id">{schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
      ) : <input type="hidden" name="school_id" value={schools[0]?.id ?? ''} />}
      <div className="row">
        <div className="field"><label htmlFor="name">Nama kelas</label><input id="name" name="name" placeholder="7A" required maxLength={80} /></div>
        <div className="field"><label htmlFor="grade">Tingkat</label>
          <select id="grade" name="grade" defaultValue="7">{Array.from({ length: 12 }, (_, i) => i + 1).map((g) => <option key={g} value={g}>Kelas {g}</option>)}</select></div>
        <div className="field"><label htmlFor="subject">Mata pelajaran</label><input id="subject" name="subject" defaultValue="Seni Rupa" required maxLength={80} /></div>
      </div>
    </ActionForm>
  );
}
