import { deleteItem } from '@/app/kelas/actions';

export function DeleteButton({ table, id, back, label = 'Hapus' }: { table: 'modules' | 'lessons' | 'assignments' | 'quizzes' | 'announcements' | 'quiz_questions' | 'arena_sets'; id: string; back: string; label?: string }) {
  return (
    <form action={deleteItem} style={{ display: 'inline' }}>
      <input type="hidden" name="table" value={table} /><input type="hidden" name="id" value={id} /><input type="hidden" name="back" value={back} />
      <button className="btn btn-danger" type="submit">{label}</button>
    </form>
  );
}
