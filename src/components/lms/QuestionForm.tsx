'use client';
import { useState } from 'react';
import { ActionForm } from './ActionForm';
import { addQuestion } from '@/app/kelas/actions';

export function QuestionForm({ quizId }: { quizId: string }) {
  const [kind, setKind] = useState<'pilihan_ganda' | 'benar_salah' | 'isian'>('pilihan_ganda');
  return (
    <ActionForm action={addQuestion} submit="Tambah soal">
      <input type="hidden" name="quiz_id" value={quizId} />
      <div className="row">
        <div className="field"><label htmlFor="kind">Jenis soal</label>
          <select id="kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
            <option value="pilihan_ganda">Pilihan ganda</option><option value="benar_salah">Benar / salah</option><option value="isian">Isian singkat</option>
          </select></div>
        <div className="field" style={{ flex: '0 0 120px' }}><label htmlFor="points">Poin</label><input id="points" name="points" inputMode="decimal" defaultValue="1" /></div>
      </div>
      <div className="field"><label htmlFor="prompt">Pertanyaan</label><textarea id="prompt" name="prompt" required maxLength={2000} style={{ minHeight: 80 }} /></div>
      {kind === 'pilihan_ganda' ? (
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="t-body-sm"><strong>Opsi</strong> (isi minimal 2) dan tandai yang benar</legend>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="row" style={{ alignItems: 'center' }}>
              <label style={{ display: 'flex', gap: 6, alignItems: 'center', flex: '0 0 auto' }}><input type="radio" name="benar_pg" value={i} defaultChecked={i === 0} /> Benar</label>
              <div className="field"><label className="sr-only" htmlFor={`opsi_${i}`}>Opsi {String.fromCharCode(65 + i)}</label><input id={`opsi_${i}`} name={`opsi_${i}`} placeholder={`Opsi ${String.fromCharCode(65 + i)}`} maxLength={300} /></div>
            </div>
          ))}
        </fieldset>
      ) : null}
      {kind === 'benar_salah' ? (
        <div className="field" style={{ maxWidth: 240 }}><label htmlFor="benar_bs">Jawaban benar</label><select id="benar_bs" name="benar_bs"><option value="benar">Benar</option><option value="salah">Salah</option></select></div>
      ) : null}
      {kind === 'isian' ? (
        <div className="field"><label htmlFor="benar_isian">Jawaban yang diterima</label><input id="benar_isian" name="benar_isian" placeholder="pointilis | pointilisme" maxLength={500} />
          <span className="hint">Pisahkan beberapa jawaban dengan tanda |. Huruf besar/kecil dan spasi di ujung diabaikan.</span></div>
      ) : null}
      <div className="field"><label htmlFor="explanation">Pembahasan (opsional)</label><input id="explanation" name="explanation" maxLength={2000} /></div>
    </ActionForm>
  );
}
