import { setPublished } from '@/app/kelas/actions';

/** Tombol terbit/tarik untuk guru. Draf tidak terlihat siswa (ditegakkan database). */
export function PublishToggle({ table, id, published, back }: { table: 'modules' | 'lessons' | 'assignments' | 'quizzes' | 'arena_sets'; id: string; published: boolean; back: string }) {
  return (
    <form action={setPublished} style={{ display: 'inline' }}>
      <input type="hidden" name="table" value={table} /><input type="hidden" name="id" value={id} />
      <input type="hidden" name="back" value={back} /><input type="hidden" name="published" value={published ? '0' : '1'} />
      <button className={published ? 'btn btn-secondary' : 'btn btn-primary'} type="submit">{published ? 'Jadikan draf' : 'Terbitkan'}</button>
    </form>
  );
}

export function StatusBadge({ published }: { published: boolean }) {
  return published ? <span className="badge badge-ok">Terbit</span> : <span className="badge badge-off">Draf</span>;
}
