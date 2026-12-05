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
import { modulCocokKelas } from '@/lib/administrasi/rapikan';
import { alokasi } from '@/lib/administrasi/perencanaan';
import { perencanaanPrompt } from '@/lib/administrasi/prompt';
import { createServerSupabase } from '@/lib/supabase/server';
import { deleteImpor, deleteKelas, deleteSoal, importCanvas, muatTpSekolah, rapikanTpKelas, saveKelas, saveKelasLms, savePerencanaan, saveSoal } from '../../actions';
import { isTingkatSma, TP_SEKOLAH } from '@/lib/administrasi/referensi-sekolah';
import { readImpor } from '@/lib/administrasi/nilai';
import { TEMPLATE_KELAS } from '@/lib/administrasi/kelasdoc';
import { JENIS, LEVEL, readSoalSets, soalPrompt, totalSkor, type Jenis } from '@/lib/administrasi/soal';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Data Kelas & Perencanaan', robots: { index: false } };

type Q = Record<string, string | string[] | undefined>;
const one = (q: Q, k: string) => { const v = q[k]; return Array.isArray(v) ? v[0] ?? '' : v ?? ''; };
const BAKU: Record<Jenis, { pg: number; bs: number; isian: number; uraian: number; menit: number }> = {
  harian: { pg: 10, bs: 5, isian: 0, uraian: 2, menit: 40 }, sumatif: { pg: 15, bs: 5, isian: 5, uraian: 3, menit: 60 },
  sts: { pg: 25, bs: 5, isian: 5, uraian: 5, menit: 90 }, sas: { pg: 30, bs: 5, isian: 5, uraian: 5, menit: 90 },
};
const num = (v: string, d: number, max: number) => { const n = Number(v); return v !== '' && Number.isInteger(n) && n >= 0 ? Math.min(max, n) : d; };

export default async function KelasDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Q> }) {
  const { id } = await params;
  const q = await searchParams;
  const ok = one(q, 'ok');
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
  const { data: asr, error: asErr } = await db.from('teaching_assignments').select('asesmen').eq('id', id).maybeSingle();
  const sets = readSoalSets(asr?.asesmen);
  const jenis = (Object.keys(JENIS) as Jenis[]).includes(one(q, 'j') as Jenis) ? (one(q, 'j') as Jenis) : null;
  const semQ = one(q, 'sm') === '2' ? 2 : 1;
  const tpPilih = ([] as string[]).concat(q.tp ?? []);
  const baku = BAKU[jenis ?? 'harian'];
  const minta = jenis ? { jenis, semester: semQ as 1 | 2, tp: tp.filter((t) => tpPilih.includes(t.kode)), pg: num(one(q, 'pg'), baku.pg, 40), bs: num(one(q, 'bs'), baku.bs, 20), isian: num(one(q, 'is'), baku.isian, 20), uraian: num(one(q, 'ur'), baku.uraian, 10), menit: num(one(q, 'mn'), baku.menit, 240) } : null;
  const soalTeks = minta && minta.tp.length ? soalPrompt({ sekolah: b.kop.nama || (s?.name as string) || 'sekolah', kelas: k, r: minta }) : null;
  const { data: nv } = await db.from('teaching_assignments').select('kelas_lms,nilai_canvas').eq('id', id).maybeSingle();
  const tautan = (nv?.kelas_lms ?? {}) as Record<string, string>;
  const impor = readImpor(nv?.nilai_canvas);
  const { data: ampu } = await db.from('class_teachers').select('class_id, classes(name,subject)').eq('user_id', user.id);
  const kelasSaya = (ampu ?? []).map((r) => { const c = (Array.isArray(r.classes) ? r.classes[0] : r.classes) as { name?: string; subject?: string } | null; return { id: r.class_id as string, nama: `${c?.name ?? 'Kelas'} · ${c?.subject ?? ''}` }; });
  const { data: semuaPlan } = await db.from('lesson_plans').select('id,title,updated_at,paket,kelas:data->identitas->>kelas').eq('owner_id', user.id).order('updated_at', { ascending: false }).limit(200);
  const plans = (semuaPlan ?? []).filter((pl) => modulCocokKelas((pl as { kelas?: string | null }).kelas ?? undefined, k.tingkat));

  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 40, paddingBottom: 48, maxWidth: 1000 }}>
        <p className="t-body-sm"><Link href="/guru/administrasi">Administrasi Guru</Link> / Kelas {k.tingkat} · {k.tahun_ajaran}</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 8px' }}>Seni Rupa · Kelas {k.tingkat} (Fase {k.fase})</h1>
        <p className="muted">Rombel {k.rombel.join(', ')} · {k.jp_per_minggu} JP/minggu × {k.menit_per_jp} menit · {k.guru_nama}</p>
        {ok === 'baru' ? <div className="notice" role="status" style={{ marginTop: 16 }}><strong>Data Kelas tersimpan</strong>Lanjutkan dengan menyusun TP lewat paket Claude di bawah.</div> : null}

        {(() => {
          const L = [
            { ok: x.kopAda, t: 'Kop sekolah diisi admin', href: '/admin/administrasi', siapa: 'Admin' },
            { ok: !st.cp, t: `CP Fase ${k.fase} dimuat`, href: null, siapa: 'Super admin' },
            { ok: !st.kalender, t: 'Kalender akademik dikonfirmasi', href: '/admin/administrasi', siapa: 'Admin' },
            { ok: !st.tp, t: 'TP & ATP disusun (langkah 1–2)', href: '#l1', siapa: 'Anda' },
            { ok: Boolean(plans?.length), t: 'Minimal satu modul ajar per bab', href: '#modul-lkpd', siapa: 'Anda' },
            { ok: sets.length > 0, t: 'Set soal harian/sumatif/STS/SAS', href: '#soal', siapa: 'Anda' },
            { ok: k.rombel.every((r) => tautan[r]), t: 'Setiap rombel ditautkan ke kelas RUPA (untuk hadir, nilai, jurnal)', href: '#nilai', siapa: 'Anda' },
          ];
          const n = L.filter((z) => z.ok).length;
          return (
            <section className="card stack" style={{ marginTop: 24 }} aria-labelledby="langkah">
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <h2 id="langkah" className="t-heading-2">Langkah menyiapkan administrasi</h2>
                <span className={`badge ${n === L.length ? 'badge-ok' : 'badge-off'}`}>{n} dari {L.length} selesai</span>
              </div>
              <ol className="t-body-sm" style={{ paddingLeft: 20, display: 'grid', gap: 6 }}>
                {L.map((z) => <li key={z.t}><span aria-hidden="true">{z.ok ? '✓ ' : '○ '}</span><span className="sr-only">{z.ok ? 'Selesai: ' : 'Belum: '}</span>{z.href && !z.ok ? <a href={z.href}>{z.t}</a> : z.t} <span className="muted">· {z.siapa}</span></li>)}
              </ol>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <a className="btn btn-primary" href={`/guru/administrasi/kelas/${k.id}/unduh?d=supervisi`}>Unduh paket lengkap (.zip)</a>
                <span className="t-body-sm muted">Perencanaan, modul & LKPD, soal, jurnal, hadir, nilai, dan template kelas dalam satu berkas, lengkap dengan daftar isi. Langkah yang belum selesai tetap tercetak dengan keterangan.</span>
              </div>
            </section>
          );
        })()}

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
              {isTingkatSma(k.tingkat) ? (
                <details className="panel">
                  <summary>Atau muat TP dari ATP dan Prota sekolah (kelas {k.tingkat}, {TP_SEKOLAH[k.tingkat].length} TP)</summary>
                  <p className="t-body-sm">TP disalin dari dokumen perangkat sekolah, lalu RUPA mengusulkan elemen CP dan menyesuaikan JP dengan minggu efektif (bila kalender sudah dikonfirmasi). Dokumen sekolah masih mengacu CP 032/H/KR/2024; cocokkan dengan CP yang dimuat di atas. Memuat akan <strong>menggantikan</strong> TP yang sudah tersimpan.</p>
                  <ol className="t-body-sm">{TP_SEKOLAH[k.tingkat].map((t) => <li key={t.kode}><strong>{t.kode}</strong> {t.materi.split(':')[0]} · smt {t.semester} · {t.jp} JP</li>)}</ol>
                  <ActionForm action={muatTpSekolah} submit="Muat TP sekolah" pendingLabel="Memuat…">
                    <input type="hidden" name="id" value={k.id} /><input type="hidden" name="tingkat" value={k.tingkat} />
                  </ActionForm>
                </details>
              ) : null}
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
            {mine ? (
              <ActionForm action={rapikanTpKelas} submit="Rapikan TP: isi elemen kosong dan sesuaikan JP" pendingLabel="Merapikan…" resetOnOk={false}>
                <input type="hidden" name="id" value={k.id} />
                <p className="t-body-sm muted">Elemen yang masih kosong diisi usulan dari kata kerja TP (periksa). JP tiap semester disesuaikan agar sama dengan minggu efektif × {k.jp_per_minggu} JP, perbandingan antar-TP tetap.</p>
              </ActionForm>
            ) : null}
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
            <a className="btn btn-primary" href={`/guru/administrasi/kelas/${k.id}/unduh?d=semua`}>Unduh semua dokumen (.zip)</a>
            {k.rombel.length > 1 ? <a className="btn btn-secondary" href={`/guru/administrasi/kelas/${k.id}/unduh?d=semua&per=rombel`}>Perencanaan per rombel</a> : null}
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

        <section className="card stack" style={{ marginTop: 32 }} aria-labelledby="soal">
          <h2 id="soal" className="t-heading-2">5. Soal Harian, Sumatif, STS, dan SAS</h2>
          {asErr ? <div className="notice notice-danger" role="alert"><strong>Bank soal belum aktif</strong>Admin perlu menjalankan SQL migrasi 14 (<code>20261203000014_asesmen_nilai.sql</code>) di Supabase.</div> : !tp.length ? <p className="t-body-sm">Susun TP lebih dulu (langkah 1–2). Soal disusun per TP.</p> : (
            <>
              <p className="t-body-sm muted">Pilih jenis dan TP, salin paket ke Claude, lalu tempel jawabannya. RUPA membuat naskah soal (Word), kisi-kisi + kunci + pedoman penskoran (Word), dan berkas QTI untuk New Quizzes di Canvas.</p>
              <form method="get" action={`/guru/administrasi/kelas/${k.id}#soal`} className="stack" style={{ gap: 12 }}>
                <div className="row">
                  <div className="field"><label htmlFor="j">Jenis</label><select id="j" name="j" defaultValue={jenis ?? 'harian'}>{(Object.keys(JENIS) as Jenis[]).map((x) => <option key={x} value={x}>{JENIS[x]}</option>)}</select></div>
                  <div className="field"><label htmlFor="sm">Semester</label><select id="sm" name="sm" defaultValue={String(semQ)}><option value="1">1</option><option value="2">2</option></select></div>
                </div>
                <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
                  <legend style={{ fontWeight: 600, fontSize: 14 }}>Tujuan pembelajaran</legend>
                  <div style={{ display: 'grid', gap: 4, maxHeight: 260, overflow: 'auto', padding: 8, border: '1px solid var(--line)', borderRadius: 'var(--radius-sm)' }}>
                    {tp.map((t) => <label key={t.kode} className="t-body-sm" style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}><input type="checkbox" name="tp" value={t.kode} defaultChecked={tpPilih.includes(t.kode)} /> <span><strong>{t.kode}</strong> (smt {t.semester}) {t.tujuan}</span></label>)}
                  </div>
                </fieldset>
                <div className="row">
                  <div className="field"><label htmlFor="pg">Pilihan ganda</label><input id="pg" name="pg" type="number" min={0} max={40} defaultValue={minta?.pg ?? baku.pg} /></div>
                  <div className="field"><label htmlFor="bs">Benar/salah</label><input id="bs" name="bs" type="number" min={0} max={20} defaultValue={minta?.bs ?? baku.bs} /></div>
                  <div className="field"><label htmlFor="is">Isian</label><input id="is" name="is" type="number" min={0} max={20} defaultValue={minta?.isian ?? baku.isian} /></div>
                  <div className="field"><label htmlFor="ur">Uraian</label><input id="ur" name="ur" type="number" min={0} max={10} defaultValue={minta?.uraian ?? baku.uraian} /></div>
                  <div className="field"><label htmlFor="mn">Waktu (menit)</label><input id="mn" name="mn" type="number" min={5} max={240} defaultValue={minta?.menit ?? baku.menit} /></div>
                </div>
                <p className="t-body-sm muted">Jumlah bawaan mengikuti jenis yang dipilih; ubah bila perlu. Level soal: {Object.entries(LEVEL).map(([k2, v]) => `${k2} ${v}`).join(' · ')}.</p>
                <div><button className="btn btn-secondary" type="submit">Buat paket soal</button></div>
              </form>
              {jenis && !minta?.tp.length ? <p className="t-body-sm" role="status">Centang minimal satu TP.</p> : null}
              {soalTeks ? <><h3 className="t-title">Salin ke Claude</h3><CopyBox text={soalTeks} label="Salin paket soal" /></> : null}
              {mine ? (
                <details className="panel"><summary>Tempel jawaban Claude (RUPA-SOAL)</summary>
                  <ActionForm action={saveSoal} submit="Simpan set soal">
                    <input type="hidden" name="id" value={k.id} />
                    <div className="field"><label htmlFor="teks-soal">Jawaban Claude</label><textarea id="teks-soal" name="teks" rows={8} required /></div>
                  </ActionForm>
                </details>
              ) : null}
              {sets.length ? (
                <ul className="list-plain" style={{ gap: 8 }}>
                  {sets.map((st) => (
                    <li key={st.id} className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--line)', paddingBottom: 8 }}>
                      <span><strong>{st.judul}</strong><br /><span className="t-body-sm muted">{JENIS[st.jenis]} · semester {st.semester} · {st.soal.length} soal · skor maks. {totalSkor(st)}</span></span>
                      <span className="row" style={{ gap: 8 }}>
                        <a className="btn btn-secondary" href={`/guru/administrasi/kelas/${k.id}/unduh?d=naskah&set=${st.id}`}>Naskah</a>
                        <a className="btn btn-secondary" href={`/guru/administrasi/kelas/${k.id}/unduh?d=kisi&set=${st.id}`}>Kisi-kisi & kunci</a>
                        <a className="btn btn-secondary" href={`/guru/administrasi/kelas/${k.id}/unduh?d=qti&set=${st.id}`}>QTI Canvas</a>
                        {mine ? <form action={deleteSoal}><input type="hidden" name="id" value={k.id} /><input type="hidden" name="set" value={st.id} /><button className="btn btn-danger" type="submit" aria-label={`Hapus ${st.judul}`}>Hapus</button></form> : null}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <p className="t-body-sm muted">Belum ada set soal.</p>}
            </>
          )}
        </section>

        <section className="card stack" style={{ marginTop: 32 }} aria-labelledby="nilai">
          <h2 id="nilai" className="t-heading-2">6. Daftar Nilai dan Daftar Hadir</h2>
          {asErr ? <p className="t-body-sm">Aktif setelah SQL migrasi 14 dijalankan.</p> : (
            <>
              <p className="t-body-sm muted">Nilai diambil dari kelas RUPA yang ditautkan (tugas yang sudah dinilai dan kuis, percobaan terbaik) dan dari CSV Canvas. Kehadiran diambil dari absensi kelas RUPA. Nama dari kedua sumber dicocokkan otomatis; nama yang tidak cocok disebut di bawah tabel.</p>
              {mine ? (
                <details className="panel"><summary>Tautkan rombel ke kelas RUPA</summary>
                  {!kelasSaya.length ? <p className="t-body-sm" style={{ marginTop: 8 }}>Anda belum mengampu kelas di RUPA. <Link href="/kelas">Buat kelas</Link> lebih dulu.</p> : (
                    <ActionForm action={saveKelasLms} submit="Simpan tautan" resetOnOk={false}>
                      <input type="hidden" name="id" value={k.id} />
                      <div className="row">{k.rombel.map((r, i) => (
                        <div className="field" key={r}><label htmlFor={`lms-${i}`}>{r}</label>
                          <select id={`lms-${i}`} name={`lms_${i}`} defaultValue={tautan[r] ?? ''}><option value="">— tidak ditautkan —</option>{kelasSaya.map((c2) => <option key={c2.id} value={c2.id}>{c2.nama}</option>)}</select></div>
                      ))}</div>
                    </ActionForm>
                  )}
                </details>
              ) : null}
              {mine ? (
                <details className="panel"><summary>Unggah nilai dari Canvas (CSV)</summary>
                  <p className="t-body-sm" style={{ marginTop: 8 }}>Di Canvas: <strong>Grades</strong> → <strong>Export</strong> → <strong>Export Entire Gradebook</strong>. Unggah satu berkas per rombel; berkas baru menggantikan yang lama. Yang disimpan hanya nama dan angka.</p>
                  <ActionForm action={importCanvas} submit="Unggah CSV">
                    <input type="hidden" name="id" value={k.id} />
                    <div className="row">
                      <div className="field"><label htmlFor="rombel-csv">Rombel</label><select id="rombel-csv" name="rombel">{k.rombel.map((r) => <option key={r} value={r}>{r}</option>)}</select></div>
                      <div className="field"><label htmlFor="berkas-csv">Berkas CSV</label><input id="berkas-csv" name="berkas" type="file" accept=".csv,text/csv" required /></div>
                    </div>
                  </ActionForm>
                </details>
              ) : null}
              <ul className="list-plain" style={{ gap: 8 }}>
                {k.rombel.map((r) => {
                  const cv = impor.find((z) => z.rombel === r);
                  const lms = kelasSaya.find((c2) => c2.id === tautan[r]);
                  return (
                    <li key={r} className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--line)', paddingBottom: 8 }}>
                      <span><strong>{r}</strong><br /><span className="t-body-sm muted">RUPA: {lms ? lms.nama : tautan[r] ? 'kelas tertaut (bukan ampuan Anda)' : 'belum ditautkan'} · Canvas: {cv ? `${cv.nama_berkas} (${cv.siswa.length} siswa)` : 'belum diunggah'}</span></span>
                      <span className="row" style={{ gap: 8 }}>
                        <a className="btn btn-secondary" href={`/guru/administrasi/kelas/${k.id}/unduh?d=nilai&rombel=${encodeURIComponent(r)}`}>Daftar Nilai</a>
                        <a className="btn btn-secondary" href={`/guru/administrasi/kelas/${k.id}/unduh?d=hadir&rombel=${encodeURIComponent(r)}`}>Daftar Hadir</a>
                        {mine && cv ? <form action={deleteImpor}><input type="hidden" name="id" value={k.id} /><input type="hidden" name="impor" value={cv.id} /><button className="btn btn-danger" type="submit" aria-label={`Hapus nilai Canvas ${r}`}>Hapus CSV</button></form> : null}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>

        <section className="card stack" style={{ marginTop: 32 }} aria-labelledby="jurnal">
          <h2 id="jurnal" className="t-heading-2">7. Jurnal Mengajar dan Administrasi Kelas</h2>
          <p className="t-body-sm muted">Jurnal terisi otomatis: tanggal dan kehadiran dari absensi kelas RUPA yang ditautkan, TP dan materi dari Promes pada minggu itu. Rombel yang belum ditautkan mendapat kerangka per minggu efektif. Kolom catatan dan paraf diisi tangan.</p>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            {k.rombel.map((r) => <a key={r} className="btn btn-secondary" href={`/guru/administrasi/kelas/${k.id}/unduh?d=jurnal&rombel=${encodeURIComponent(r)}`}>Jurnal {r}{tautan[r] ? '' : ' (kerangka)'}</a>)}
          </div>
          <h3 className="t-title" style={{ marginTop: 8 }}>Template administrasi kelas</h3>
          <p className="t-body-sm muted">Template kosong ber-kop untuk wali kelas: diisi tangan atau di Word.</p>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            {TEMPLATE_KELAS.map((t) => <a key={t.kode} className="btn btn-secondary" href={`/guru/administrasi/kelas/${k.id}/unduh?d=tpl-${t.kode}`}>{t.nama}</a>)}
          </div>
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
