import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { KelasFields } from '@/components/administrasi/KelasFields';
import { CopyBox } from '@/components/modul/CopyBox';
import { getCurrentUser } from '@/lib/auth';
import { bahanKelas, semesterInfo, statusDokumen } from '@/lib/administrasi/data';
import { DOKUMEN } from '@/lib/administrasi/docx';
import { mingguSemester } from '@/lib/administrasi/kalender';
import { alokasi } from '@/lib/administrasi/perencanaan';
import { perencanaanPrompt } from '@/lib/administrasi/prompt';
import { createServerSupabase } from '@/lib/supabase/server';
import { deleteKelas, saveKelas, savePerencanaan } from '../../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Data Kelas & Perencanaan', robots: { index: false } };

export default async function KelasDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { id } = await params;
  const { ok } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect(`/masuk?lanjut=/guru/administrasi/kelas/${id}`);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await createServerSupabase();
  const x = await bahanKelas(db, id, false);
  if (!x) notFound();
  const { kelas: k, bahan: b } = x;
  const mine = k.owner_id === user.id;
  const st = statusDokumen(b);
  const { data: s } = await db.from('schools').select('name').eq('id', k.school_id).maybeSingle();
  const { data: books } = await db.from('books').select('title').ilike('title', '%seni rupa%').limit(6);
  const sem = semesterInfo(b.kalender, k.jp_per_minggu, k.tingkat);
  const prompt = perencanaanPrompt({ sekolah: b.kop.nama || (s?.name as string) || 'sekolah', kelas: k, cp: b.cp, semester: sem, buku: (books ?? []).map((r) => r.title as string) });
  const tp = b.rencana?.tp ?? [];
  const { data: plans } = await db.from('lesson_plans').select('id,title,updated_at,paket').eq('owner_id', user.id).order('updated_at', { ascending: false }).limit(30);

  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 40, paddingBottom: 48, maxWidth: 1000 }}>
        <p className="t-body-sm"><Link href="/guru/administrasi">Administrasi Guru</Link> / Kelas {k.tingkat} · {k.tahun_ajaran}</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 8px' }}>Seni Rupa · Kelas {k.tingkat} (Fase {k.fase})</h1>
        <p className="muted">Rombel {k.rombel.join(', ')} · {k.jp_per_minggu} JP/minggu × {k.menit_per_jp} menit · {k.guru_nama}</p>
        {ok === 'baru' ? <div className="notice" role="status" style={{ marginTop: 16 }}><strong>Data Kelas tersimpan</strong>Lanjutkan dengan menyusun TP lewat paket Claude di bawah.</div> : null}

        <section className="card stack" style={{ marginTop: 24 }} aria-labelledby="prasyarat">
          <h2 id="prasyarat" className="t-heading-2">Kesiapan bahan</h2>
          <ul className="t-body-sm" style={{ paddingLeft: 20, display: 'grid', gap: 4 }}>
            <li>{st.cp ? <>✗ <strong>CP resmi Fase {k.fase} belum dimuat.</strong> Super admin memuatnya dari Keputusan Kepala BSKAP. Paket Claude belum bisa dipakai sampai CP dimuat.</> : <>✓ CP Fase {k.fase}: {b.cp!.sumber}{b.cp!.diperiksa ? '' : ' (belum ditandai diperiksa)'}</>}</li>
            <li>{st.kalender ? <>✗ Kalender akademik {k.tahun_ajaran} belum dikonfirmasi admin sekolah. Prota/Promes memakai angka minggu efektif setelah kalender dikonfirmasi.</> : <>✓ Kalender akademik {k.tahun_ajaran}: {sem.map((x) => `semester ${x.ke} ${x.mingguEfektif} minggu efektif`).join(', ')}</>}</li>
            <li>{x.kopAda ? '✓ Kop sekolah sudah diisi' : '✗ Kop sekolah belum diisi admin (dokumen memakai nama sekolah saja)'}</li>
            <li>{st.tp ? '✗ TP belum disusun (langkah 1–2 di bawah)' : `✓ ${tp.length} TP tersimpan`}</li>
          </ul>
        </section>

        {mine ? (
          <>
            <section className="card stack" style={{ marginTop: 24 }} aria-labelledby="l1">
              <h2 id="l1" className="t-heading-2">1. Salin paket untuk Claude</h2>
              <p className="t-body-sm muted">Paket berisi CP resmi, data kelas, dan JP tersedia per semester. Buka percakapan baru di Claude, tempel paket, jawab pertanyaannya bila ada.</p>
              <CopyBox text={prompt} label="Paket penyusunan TP & ATP" button="Salin paket" />
            </section>
            <section className="card stack" style={{ marginTop: 24 }} aria-labelledby="l2">
              <h2 id="l2" className="t-heading-2">2. Tempel jawaban Claude</h2>
              <p className="t-body-sm muted">Tempel seluruh jawaban terakhir Claude atau hanya blok JSON-nya (diawali <code>{'{"rupa_perencanaan": 1'}</code>). Tempelan baru menggantikan TP sebelumnya.</p>
              <ActionForm action={savePerencanaan} submit="Periksa dan simpan TP" pendingLabel="Memeriksa…">
                <input type="hidden" name="id" value={k.id} />
                <div className="field"><label htmlFor="teks">Jawaban Claude</label><textarea id="teks" name="teks" rows={8} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13 }} /></div>
              </ActionForm>
            </section>
          </>
        ) : null}

        {tp.length ? (
          <section className="stack" style={{ marginTop: 32 }} aria-labelledby="atp">
            <h2 id="atp" className="t-heading-2">Alur Tujuan Pembelajaran</h2>
            <div style={{ overflowX: 'auto' }}>
              <table className="table">
                <thead><tr><th>Kode</th><th>Elemen</th><th>Tujuan Pembelajaran</th><th>Materi</th><th>JP</th><th>Smt</th></tr></thead>
                <tbody>{tp.map((t) => <tr key={t.kode}><td>{t.kode}</td><td>{t.elemen.join(', ')}</td><td>{t.tujuan}</td><td>{t.materi}</td><td>{t.jp}</td><td>{t.semester}</td></tr>)}</tbody>
              </table>
            </div>
            {b.kalender ? [1, 2].map((s) => {
              const a = alokasi(tp, mingguSemester(b.kalender!, s, k.tingkat), k.jp_per_minggu, s);
              return a.tersedia ? <p key={s} className={a.lebih ? 'notice notice-danger' : 't-body-sm'}>Semester {s}: tersedia {a.tersedia} JP, dipakai TP {a.terpakai} JP{a.lebih ? `, ${a.lebih} JP TIDAK MUAT — kurangi JP TP atau periksa kalender.` : `, cadangan ${a.sisa} JP untuk asesmen/remedial/pengayaan.`}</p> : null;
            }) : null}
          </section>
        ) : null}

        <section className="card stack" style={{ marginTop: 32 }} aria-labelledby="unduh">
          <h2 id="unduh" className="t-heading-2">3. Unduh dokumen</h2>
          <p className="t-body-sm muted">Bagian yang belum lengkap tetap tercetak dengan keterangan &quot;(… belum …)&quot;, jadi Anda bisa melihat bentuknya lebih dulu.</p>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            {DOKUMEN.map((d) => <a key={d.kode} className="btn btn-secondary" href={`/guru/administrasi/kelas/${k.id}/unduh?d=${d.kode}`}>{d.nama}</a>)}
          </div>
          <div className="row" style={{ gap: 8 }}>
            <a className="btn btn-primary" href={`/guru/administrasi/kelas/${k.id}/unduh?d=semua`}>Unduh semua (.zip)</a>
            {k.rombel.length > 1 ? <a className="btn btn-secondary" href={`/guru/administrasi/kelas/${k.id}/unduh?d=semua&per=rombel`}>Unduh per rombel</a> : null}
          </div>
        </section>

        <section className="card stack" style={{ marginTop: 32 }} aria-labelledby="modul-lkpd">
          <h2 id="modul-lkpd" className="t-heading-2">4. Modul Ajar dan LKPD</h2>
          <p className="t-body-sm muted">Dibuat dari <Link href="/guru/modul">Modul ajar per bab</Link> milik Anda, dengan kop dan identitas Data Kelas ini. Bila paket Claude sudah ditempel, doa, rincian langkah, alat, instruksi, dan soal (dengan kunci) ikut masuk.</p>
          {!plans?.length ? <p className="t-body-sm">Belum ada modul ajar per bab. <Link href="/guru/modul">Buat modul pertama</Link>.</p> : (
            <ul className="list-plain" style={{ gap: 8 }}>
              {plans.map((pl) => (
                <li key={pl.id as string} className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--line)', paddingBottom: 8 }}>
                  <span><strong>{pl.title as string}</strong>{pl.paket ? <span className="badge badge-ok" style={{ marginLeft: 8 }}>paket Claude ✓</span> : <span className="badge badge-off" style={{ marginLeft: 8 }}>tanpa paket</span>}</span>
                  <span className="row" style={{ gap: 8 }}>
                    <a className="btn btn-secondary" href={`/guru/administrasi/kelas/${k.id}/unduh?d=modul&plan=${pl.id}`}>Modul Ajar</a>
                    <a className="btn btn-secondary" href={`/guru/administrasi/kelas/${k.id}/unduh?d=lkpd&plan=${pl.id}`}>LKPD</a>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {mine ? (
          <section className="card stack" style={{ marginTop: 32 }} aria-labelledby="ubah">
            <h2 id="ubah" className="t-heading-2">Ubah Data Kelas</h2>
            <ActionForm action={saveKelas} submit="Simpan perubahan" resetOnOk={false}>
              <input type="hidden" name="id" value={k.id} />
              <KelasFields baru={false} sekolah={[]} v={{ tahun_ajaran: k.tahun_ajaran, tingkat: k.tingkat, rombel: k.rombel.join(', '), jp_per_minggu: k.jp_per_minggu, menit_per_jp: k.menit_per_jp, guru_nama: k.guru_nama, guru_nip: k.guru_nip ?? '' }} />
            </ActionForm>
            <details><summary className="t-body-sm">Hapus Data Kelas ini…</summary>
              <form action={deleteKelas} style={{ marginTop: 8 }}><input type="hidden" name="id" value={k.id} /><p className="t-body-sm">Data Kelas dan TP yang sudah ditempel akan terhapus. Dokumen yang sudah diunduh tidak terpengaruh.</p><button className="btn btn-secondary" type="submit">Ya, hapus</button></form></details>
          </section>
        ) : null}
      </main>
      <Footer />
    </>
  );
}
