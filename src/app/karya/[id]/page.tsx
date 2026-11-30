import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { Paragraphs } from '@/components/lms/ClassShell';
import { StatusPill } from '@/components/jejak/ArtworkCard';
import { getCurrentUser } from '@/lib/auth';
import { formatDate, formatDateTime } from '@/lib/lms/format';
import { comments, getArtwork, imageUrls, isStudent, myChildren, ownerName } from '@/lib/jejak/queries';
import { VISIBILITY, publishStatus } from '@/lib/jejak/types';
import { createServerSupabase } from '@/lib/supabase/server';
import { addComment, curate, deleteArtwork, guardianDecision } from '../actions';

export const metadata: Metadata = { title: 'Karya', robots: { index: false } };

export default async function KaryaDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; galat?: string }> }) {
  const { id } = await params;
  const { ok, galat } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect('/masuk');
  const a = /^[0-9a-f-]{36}$/.test(id) ? await getArtwork(id) : null;
  if (!a) notFound();
  const db = await createServerSupabase();
  const [urls, name, studentOwner, kids, canCurate] = await Promise.all([
    imageUrls(a.images), ownerName(a.id), isStudent(a.owner_id), myChildren(),
    db.rpc('curates_artwork', { p_owner: a.owner_id, p_school: a.school_id }).then((r) => Boolean(r.data)),
  ]);
  const isOwner = a.owner_id === user.id;
  const isGuardian = kids.some((k) => k.student_id === a.owner_id);
  const privateCircle = isOwner || isGuardian || canCurate;
  const notes = privateCircle ? await comments(a.id) : [];
  const st = publishStatus(a, studentOwner);

  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <p className="t-body-sm"><Link href="/karya">Jejak Karya</Link> / {a.title}</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start', marginTop: 8 }}>
          <div>
            <h1 className="t-heading-1">{a.title}</h1>
            <p className="muted" style={{ marginTop: 4 }}>{name ?? 'Karya siswa'}{a.made_on ? ` · ${formatDate(a.made_on)}` : ''} · <StatusPill a={a} guardianRule={studentOwner} /></p>
          </div>
          {isOwner ? <Link className="btn btn-secondary" href={`/karya/${a.id}/ubah`}>Ubah</Link> : null}
        </div>
        {ok === 'simpan' ? <div className="notice" role="status" style={{ marginTop: 16 }}><strong>Tersimpan</strong>{a.visibility === 'publik' && !a.published_at ? 'Karya diajukan ke Galeri. Menunggu kurasi guru dan persetujuan orang tua/wali.' : 'Perubahan tersimpan.'}</div> : null}
        {a.hidden_at ? <div className="notice notice-danger" role="status" style={{ marginTop: 16 }}><strong>Disembunyikan dari Galeri</strong>{a.hidden_reason ?? 'Ada laporan yang sedang ditinjau.'}</div> : null}
        {galat ? <div className="notice notice-danger" role="alert" style={{ marginTop: 16 }}><strong>Belum berhasil</strong>{galat === 'konfirmasi' ? 'Ketik HAPUS untuk menghapus.' : 'Karya tidak bisa dihapus.'}</div> : null}

        <div style={{ display: 'grid', gap: 32, gridTemplateColumns: 'minmax(0, 2fr) minmax(260px, 1fr)', marginTop: 24 }} className="art-detail">
          <div className="stack" style={{ gap: 24 }}>
            {a.images.length ? <div className="art-photos">{a.images.map((p, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              urls.get(p) ? <img key={p} src={urls.get(p)} alt={`${a.title}, foto ${i + 1} dari ${a.images.length}`} /> : null
            ))}</div> : <p className="muted">Belum ada foto.</p>}
            {a.description ? <section><h2 className="t-title">Cerita proses & refleksi</h2><div style={{ marginTop: 8 }}><Paragraphs text={a.description} /></div></section> : null}
          </div>
          <aside className="stack" style={{ gap: 16 }}>
            <dl className="card stack" style={{ gap: 8 }}>
              {a.technique ? <div><dt className="t-body-sm muted">Teknik</dt><dd>{a.technique}</dd></div> : null}
              {a.materials ? <div><dt className="t-body-sm muted">Alat & bahan</dt><dd>{a.materials}</dd></div> : null}
              <div><dt className="t-body-sm muted">Siapa yang melihat</dt><dd>{VISIBILITY[a.visibility].label}<br /><span className="t-body-sm muted">{VISIBILITY[a.visibility].info}</span></dd></div>
              {a.visibility === 'publik' ? <div><dt className="t-body-sm muted">Nama di Galeri</dt><dd>{a.public_credit}</dd></div> : null}
              {a.submission_id ? <div><dt className="t-body-sm muted">Asal</dt><dd>Pengumpulan tugas kelas</dd></div> : null}
            </dl>

            {a.visibility === 'publik' ? (
              <section className="card stack" style={{ gap: 8 }} aria-labelledby="judul-tayang">
                <h2 id="judul-tayang" className="t-title">Menuju Galeri</h2>
                <ul className="steps">{st.steps.map((s) => <li key={s.label} className={s.done ? 'done' : ''}>{s.label}</li>)}</ul>
                {a.curation === 'ditolak' && a.curation_note ? <p className="t-body-sm"><strong>Catatan guru:</strong> {a.curation_note}</p> : null}
                {a.published_at ? <p className="t-body-sm"><Link href={`/galeri/${a.id}`}>Lihat di Galeri</Link> (tayang sejak {formatDate(a.published_at)})</p> : null}

                {canCurate && !isOwner ? (
                  <ActionForm action={curate} submit="Simpan keputusan kurasi" resetOnOk={false}>
                    <input type="hidden" name="id" value={a.id} />
                    <fieldset className="stack" style={{ gap: 4, border: 0, padding: 0 }}>
                      <legend className="t-body-sm muted">Kurasi guru (pastikan tidak ada wajah, nama asli, atau data pribadi di foto)</legend>
                      <label><input type="radio" name="keputusan" value="setuju" defaultChecked={a.curation !== 'ditolak'} /> Layak tampil di Galeri</label>
                      <label><input type="radio" name="keputusan" value="tolak" defaultChecked={a.curation === 'ditolak'} /> Kembalikan ke siswa</label>
                    </fieldset>
                    <div className="field"><label htmlFor="catatan">Catatan untuk siswa</label><textarea id="catatan" name="catatan" maxLength={500} defaultValue={a.curation_note ?? ''} /></div>
                  </ActionForm>
                ) : null}

                {isGuardian ? (
                  <ActionForm action={guardianDecision} submit={a.guardian_ok_at ? 'Cabut persetujuan' : 'Saya setuju karya ini tampil di Galeri'} resetOnOk={false}>
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="keputusan" value={a.guardian_ok_at ? 'cabut' : 'setuju'} />
                    <p className="t-body-sm">{a.guardian_ok_at
                      ? `Anda menyetujui pada ${formatDateTime(a.guardian_ok_at)}. Anda bisa mencabutnya kapan saja; karya langsung turun dari Galeri.`
                      : `Karya akan tampil untuk umum dengan nama "${a.public_credit}". Nama asli, sekolah, dan kelas anak tidak ditampilkan. Persetujuan bisa dicabut kapan saja.`}</p>
                  </ActionForm>
                ) : null}
              </section>
            ) : null}

            {privateCircle ? (
              <section className="card stack" style={{ gap: 8 }} aria-labelledby="judul-komentar">
                <h2 id="judul-komentar" className="t-title">Umpan balik</h2>
                <p className="t-body-sm muted">Hanya terlihat oleh pemilik karya, guru, dan orang tua/wali.</p>
                {notes.length === 0 ? <p className="muted t-body-sm">Belum ada komentar.</p> : (
                  <ul className="list-plain stack" style={{ gap: 8 }}>{notes.map((n) => <li key={n.id}><strong>{n.author}</strong> <span className="t-body-sm muted">{formatDateTime(n.created_at)}</span><Paragraphs text={n.body} /></li>)}</ul>
                )}
                <ActionForm action={addComment} submit="Kirim">
                  <input type="hidden" name="id" value={a.id} />
                  <div className="field"><label htmlFor="isi" className="sr-only">Komentar</label><textarea id="isi" name="isi" maxLength={2000} placeholder="Tulis umpan balik yang membangun…" /></div>
                </ActionForm>
              </section>
            ) : null}

            {isOwner ? (
              <details className="panel">
                <summary>Hapus karya</summary>
                <form action={deleteArtwork} className="stack" style={{ marginTop: 12 }}>
                  <input type="hidden" name="id" value={a.id} />
                  <div className="field"><label htmlFor="konfirmasi">Ketik HAPUS untuk menghapus karya dan semua fotonya</label><input id="konfirmasi" name="konfirmasi" autoComplete="off" /></div>
                  <div><button className="btn btn-danger" type="submit">Hapus permanen</button></div>
                </form>
              </details>
            ) : null}
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}
