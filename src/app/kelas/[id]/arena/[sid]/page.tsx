import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { ClassShell } from '@/components/lms/ClassShell';
import { DeleteButton } from '@/components/lms/DeleteButton';
import { PublishToggle, StatusBadge } from '@/components/lms/PublishToggle';
import { FormatArena } from '@/components/lms/ArenaKelas';
import { Arena, type ArenaSlug, type BankArena } from '@/components/artlab/Arena';
import { loadClass } from '@/lib/lms/load';
import { createServerSupabase } from '@/lib/supabase/server';
import { JENIS_ARENA, type SetArena } from '@/lib/artlab/arena-guru';
import { saveArenaSet } from '../../../actions';

export const metadata: Metadata = { title: 'Arena kelas', robots: { index: false } };

type Props = { params: Promise<{ id: string; sid: string }>; searchParams: Promise<{ main?: string }> };

function bankDari(s: SetArena): BankArena {
  const d = s.data as unknown as Record<string, unknown>;
  if (s.game === 'kuis') return { soal: d.soal as BankArena['soal'] };
  if (s.game === 'memori') return { pasangan: d.pasangan as BankArena['pasangan'] };
  if (s.game === 'kelompok') return { kelompok: [{ ...(d.set as NonNullable<BankArena['kelompok']>[number]), judul: s.title }] };
  if (s.game === 'urut') return { urut: [{ ...(d.set as NonNullable<BankArena['urut']>[number]), judul: s.title }] };
  return { kata: d.kata as BankArena['kata'] };
}

export default async function ArenaSetPage({ params, searchParams }: Props) {
  const { id, sid } = await params;
  const { main } = await searchParams;
  const { cls, role, isTeacher } = await loadClass(id);
  const db = await createServerSupabase();
  const { data } = await db.from('arena_sets').select('id,class_id,game,title,published,data,created_at').eq('id', sid).eq('class_id', id).maybeSingle();
  if (!data) notFound();
  const s = data as SetArena;
  const pilihan = JENIS_ARENA[s.game].main as readonly ArenaSlug[];
  const game: ArenaSlug = pilihan.includes(main as ArenaSlug) ? (main as ArenaSlug) : pilihan[0]!;
  const back = `/kelas/${id}/arena/${sid}`;
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48, paddingBottom: 48 }}>
        <ClassShell cls={cls} role={role} tab="arena">
          <p className="t-body-sm"><Link href={`/kelas/${id}?tab=arena`}>← Arena kelas</Link></p>
          <h2 className="t-heading-2" style={{ margin: '8px 0 16px' }}>{s.title} {isTeacher ? <StatusBadge published={s.published} /> : null}</h2>
          {pilihan.length > 1 ? (
            <nav className="row" style={{ gap: 8, marginBottom: 16 }} aria-label="Pilih permainan">
              {pilihan.map((p) => <Link key={p} className={`chip${p === game ? ' chip-active' : ''}`} aria-current={p === game ? 'page' : undefined} href={`${back}?main=${p}`}>{p === 'cari-kata' ? 'Cari kata' : 'Teka-teki silang'}</Link>)}
            </nav>
          ) : null}
          <Arena key={game} game={game} bank={bankDari(s)} judul={s.title} lab={`kelas-${sid}-${game}`} />
          {isTeacher ? (
            <section className="card stack" style={{ marginTop: 32, gap: 12 }} aria-labelledby="ubah-set">
              <h3 id="ubah-set" className="t-title">Ubah set ({JENIS_ARENA[s.game].label})</h3>
              <div className="row" style={{ gap: 8 }}>
                <PublishToggle table="arena_sets" id={s.id} published={s.published} back={back} />
                <DeleteButton table="arena_sets" id={s.id} back={`/kelas/${id}?tab=arena`} label="Hapus set" />
              </div>
              <ActionForm action={saveArenaSet} submit="Simpan perubahan" pendingLabel="Memeriksa…" resetOnOk={false}>
                <input type="hidden" name="class_id" value={id} /><input type="hidden" name="id" value={s.id} /><input type="hidden" name="game" value={s.game} />
                <div className="field"><label htmlFor="arena-title">Judul</label><input id="arena-title" name="title" defaultValue={s.title} required minLength={3} maxLength={120} /></div>
                <div className="field"><label htmlFor="arena-teks">Soal</label><textarea id="arena-teks" name="teks" rows={12} defaultValue={s.data.teks} required style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13 }} /></div>
              </ActionForm>
              <FormatArena />
            </section>
          ) : null}
        </ClassShell>
      </main>
      <Footer />
    </>
  );
}
