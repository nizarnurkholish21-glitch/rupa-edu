import Link from 'next/link';
import { createServerSupabase } from '@/lib/supabase/server';
import { CONTOH, JENIS_ARENA, type JenisArena, type SetArena } from '@/lib/artlab/arena-guru';
import { saveArenaSet } from '@/app/kelas/actions';
import { ActionForm } from './ActionForm';
import { StatusBadge } from './PublishToggle';

export async function arenaSets(classId: string): Promise<SetArena[]> {
  const db = await createServerSupabase();
  const { data } = await db.from('arena_sets').select('id,class_id,game,title,published,data,created_at').eq('class_id', classId).order('created_at', { ascending: false });
  return (data ?? []) as SetArena[];
}

export function FormatArena() {
  return (
    <details className="panel">
      <summary>Cara menulis soal (contoh tiap jenis)</summary>
      <ul className="t-body-sm" style={{ paddingLeft: 20 }}>
        <li><strong>Kuis kilat</strong>: pertanyaan di baris pertama, lalu pilihan. Awali jawaban benar dengan <code>*</code>, pilihan lain dengan <code>-</code>, pembahasan dengan <code>&gt;</code>. Pisahkan soal dengan satu baris kosong. 3–30 soal.</li>
        <li><strong>Kartu memori</strong>: <code>istilah = arti</code>, satu per baris, 4–12 pasangan.</li>
        <li><strong>Kelompokkan</strong>: baris pertama <code>Kelompok: A | B</code>, lalu <code>kartu = nama kelompok</code>.</li>
        <li><strong>Urutkan</strong>: langkah dalam urutan yang benar, satu per baris. Pembahasan diawali <code>&gt;</code>.</li>
        <li><strong>Kata</strong>: <code>KATA = petunjuk</code>; kata 3–10 huruf tanpa spasi. Dipakai untuk teka-teki silang dan cari kata.</li>
      </ul>
      {(Object.keys(JENIS_ARENA) as JenisArena[]).map((j) => (
        <div key={j} style={{ marginTop: 8 }}><p className="t-body-sm"><strong>Contoh {JENIS_ARENA[j].label}</strong></p>
          <pre className="t-body-sm" style={{ whiteSpace: 'pre-wrap', background: 'var(--surface-sunken)', padding: 8, borderRadius: 8 }}>{CONTOH[j]}</pre></div>
      ))}
    </details>
  );
}

export async function ArenaKelas({ classId, isTeacher }: { classId: string; isTeacher: boolean }) {
  const sets = await arenaSets(classId);
  return (
    <section aria-labelledby="judul-arena" className="stack" style={{ gap: 16 }}>
      <h2 id="judul-arena" className="t-heading-2">Arena Permainan kelas</h2>
      <p className="t-body-sm muted">{isTeacher ? 'Buat set soal sendiri untuk kelas ini. Siswa hanya melihat set yang sudah diterbitkan. Skor tersimpan di perangkat siswa, tanpa papan peringkat.' : 'Permainan dari gurumu. Ada juga permainan umum di '}{isTeacher ? null : <Link href="/art-lab#t-arena-permainan">Art Lab</Link>}{isTeacher ? null : '.'}</p>
      {sets.length === 0 ? <p className="muted">Belum ada set permainan.</p> : (
        <ul className="list-plain" style={{ display: 'grid', gap: 8 }}>
          {sets.map((s) => (
            <li key={s.id} className="card">
              <p className="t-title"><Link href={`/kelas/${classId}/arena/${s.id}`}>{s.title}</Link> {isTeacher ? <StatusBadge published={s.published} /> : null}</p>
              <p className="t-body-sm muted">{JENIS_ARENA[s.game]?.label ?? s.game}</p>
            </li>
          ))}
        </ul>
      )}
      {isTeacher ? (
        <div className="card stack" style={{ gap: 12 }}>
          <h3 className="t-title">Buat set baru</h3>
          <ActionForm action={saveArenaSet} submit="Simpan set" pendingLabel="Memeriksa…">
            <input type="hidden" name="class_id" value={classId} />
            <div className="row">
              <div className="field"><label htmlFor="arena-game">Jenis permainan</label>
                <select id="arena-game" name="game" defaultValue="kuis">{(Object.keys(JENIS_ARENA) as JenisArena[]).map((j) => <option key={j} value={j}>{JENIS_ARENA[j].label}</option>)}</select></div>
              <div className="field"><label htmlFor="arena-title">Judul</label><input id="arena-title" name="title" required minLength={3} maxLength={120} placeholder="mis. Kuis unsur rupa bab 1" /></div>
            </div>
            <div className="field"><label htmlFor="arena-teks">Soal</label><textarea id="arena-teks" name="teks" rows={10} required style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13 }} /></div>
            <label className="t-body-sm"><input type="checkbox" name="published" /> Langsung terbitkan untuk siswa</label>
          </ActionForm>
          <FormatArena />
        </div>
      ) : null}
    </section>
  );
}
