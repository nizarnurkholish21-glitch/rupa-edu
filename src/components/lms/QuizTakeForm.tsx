'use client';
import { ActionForm } from './ActionForm';
import { submitQuiz } from '@/app/kelas/actions';

export function QuizTakeForm({ quizId, classId, questions }: { quizId: string; classId: string; questions: { id: string; kind: string; prompt: string; options: string[]; points: number }[] }) {
  return (
    <ActionForm action={submitQuiz} submit="Kirim jawaban" pendingLabel="Mengirim…" resetOnOk={false}>
      <input type="hidden" name="quiz_id" value={quizId} /><input type="hidden" name="class_id" value={classId} />
      <ol className="stack" style={{ paddingLeft: 20 }}>
        {questions.map((q) => (
          <li key={q.id}>
            <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
              <legend style={{ whiteSpace: 'pre-line' }}>{q.prompt} <span className="muted t-body-sm">({q.points} poin)</span></legend>
              <div className="stack" style={{ marginTop: 8 }}>
                {q.kind === 'pilihan_ganda' ? q.options.map((o, i) => (
                  <label key={i} style={{ display: 'flex', gap: 8 }}><input type="radio" name={`q_${q.id}`} value={i} /> {String.fromCharCode(65 + i)}. {o}</label>
                )) : null}
                {q.kind === 'benar_salah' ? ['benar', 'salah'].map((v) => (
                  <label key={v} style={{ display: 'flex', gap: 8 }}><input type="radio" name={`q_${q.id}`} value={v} /> {v === 'benar' ? 'Benar' : 'Salah'}</label>
                )) : null}
                {q.kind === 'isian' ? <div className="field" style={{ maxWidth: 420 }}><label className="sr-only" htmlFor={`q_${q.id}`}>Jawaban</label><input id={`q_${q.id}`} name={`q_${q.id}`} maxLength={300} autoComplete="off" /></div> : null}
              </div>
            </fieldset>
          </li>
        ))}
      </ol>
      <p className="t-body-sm muted">Periksa lagi sebelum mengirim. Jawaban dinilai otomatis.</p>
    </ActionForm>
  );
}
