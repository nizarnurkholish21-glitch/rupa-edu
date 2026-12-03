import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { CopyBox } from '@/components/modul/CopyBox';
import { getCurrentUser } from '@/lib/auth';
import { bookTexts, type BookPage } from '@/lib/modul/booktext';
import { canvaEmbed, completeness, readPaket } from '@/lib/modul/paket';
import { planPrompt } from '@/lib/modul/prompt';
import { Plan } from '@/lib/modul/types';
import { createServerSupabase } from '@/lib/supabase/server';
import { applyPaket, savePaket, setCanva } from '../../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Paket Claude & Canvas', robots: { index: false } };

export default async function PaketClaude({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect('/masuk');
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await createServerSupabase();
  const { data: row } = await db.from('lesson_plans').select('id,title,data,owner_id,chapter_id,book_id,paket,applied,sent_class_id,sent_module_id').eq('id', id).maybeSingle();
  if (!row) notFound();
  const plan = Plan.safeParse(row.data);
  if (!plan.success) notFound();
  const p = plan.data;
  const mine = row.owner_id === user.id;
  const pk = readPaket(row.paket);

  // Teks bab buku (hanya bila guru berhak membaca buku itu; RLS menyaring).
  let pages: BookPage[] = [];
  if (row.chapter_id) {
    const { data: ch } = await db.from('book_chapters').select('book_id,start_index,end_index').eq('id', row.chapter_id).maybeSingle();
    if (ch) {
      const { data } = await db.from('book_pages').select('page_index,printed_label,content').eq('book_id', ch.book_id)
        .gte('page_index', ch.start_index).lte('page_index', Math.min(ch.end_index, ch.start_index + 120)).order('page_index');
      pages = (data ?? []) as BookPage[];
    }
  }
  const buku = pages.length ? bookTexts(pages, p) : undefined;
  const title = String(row.title);
  const { data: cls } = row.sent_class_id ? await db.from('classes').select('id,name').eq('id', row.sent_class_id).maybeSingle() : { data: null };

  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48, maxWidth: 1000 }}>
        <p className="t-body-sm"><Link href="/guru/modul">Modul ajar</Link> / <Link href={`/guru/modul/${row.id}`}>{title}</Link> / Paket Claude & Canvas</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 8px' }}>Paket Claude & Canvas</h1>
        <p className="muted" style={{ maxWidth: '68ch' }}>RUPA EDU tidak menjalankan AI. Anda menyalin paket ke Claude (claude.ai), Claude menyempurnakannya dan membuat slide Canva, lalu Anda menempel hasilnya kembali di sini. RUPA kemudian membuat slide interaktif untuk Anda, kuis latihan untuk murid, dan berkas impor Canvas.</p>
        {!mine ? <div className="notice" style={{ marginTop: 16 }}><strong>Baca saja</strong>Modul ini milik guru lain.</div> : null}

        <section className="card stack" style={{ marginTop: 24 }} aria-labelledby="l1">
          <h2 id="l1" className="t-heading-2">1. Salin paket untuk Claude</h2>
          <p className="t-body-sm muted">Paket berisi instruksi, rancangan modul, {buku ? <>teks bab dari buku (hlm. {buku.halamanBab})</> : <strong>tanpa teks buku (bab tidak terbaca atau Anda tidak memiliki akses ke buku ini)</strong>}, dan format jawaban. Buka percakapan baru di Claude; sambungkan Canva bila ingin Claude langsung membuat slidenya. Bila paket satu bab terlalu panjang, salin per pertemuan.</p>
          <CopyBox text={planPrompt(p, title, undefined, buku)} label={`Paket satu bab (${p.pertemuan.length} pertemuan)`} button="Salin paket satu bab" />
          <details className="panel"><summary>Paket per pertemuan</summary>
            <div className="stack" style={{ marginTop: 12, gap: 24 }}>
              {p.pertemuan.map((m, i) => <CopyBox key={i} text={planPrompt(p, title, i, buku)} label={`Pertemuan ${i + 1}: ${m.judul}`} button={`Salin pertemuan ${i + 1}`} rows={4} />)}
            </div>
          </details>
        </section>

        {mine ? (
          <section className="card stack" style={{ marginTop: 24 }} aria-labelledby="l2">
            <h2 id="l2" className="t-heading-2">2. Tempel jawaban Claude</h2>
            <p className="t-body-sm muted">Tempel seluruh jawaban terakhir Claude atau hanya blok JSON-nya (diawali <code>{'{"rupa_paket": 1'}</code>). Pertemuan yang sudah ada akan diganti dengan yang baru; yang tidak ada di tempelan tetap.</p>
            <ActionForm action={savePaket} submit="Periksa dan simpan paket" pendingLabel="Memeriksa…">
              <input type="hidden" name="id" value={row.id} />
              <div className="field"><label htmlFor="teks">Jawaban Claude</label><textarea id="teks" name="teks" rows={10} placeholder={'```json\n{\n  "rupa_paket": 1,\n  "pertemuan": [ … ]\n}\n```'} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13 }} /></div>
            </ActionForm>
          </section>
        ) : null}

        <section className="stack" style={{ marginTop: 32 }} aria-labelledby="l3">
          <h2 id="l3" className="t-heading-2">Isi paket per pertemuan</h2>
          {!pk ? <p className="muted">Belum ada paket. Ikuti langkah 1 dan 2.</p> : (
            <ul className="list-plain">
              {p.pertemuan.map((m, i) => {
                const x = pk.pertemuan.find((q) => q.ke === i + 1);
                const miss = x ? completeness(x) : [];
                return (
                  <li key={i} className="card stack" style={{ gap: 8 }}>
                    <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>Pertemuan {i + 1}: {x?.judul ?? m.judul}</strong>
                      {!x ? <span className="badge badge-off">Belum ditempel</span> : miss.length ? <span className="badge badge-off">Belum lengkap</span> : <span className="badge badge-ok">Lengkap</span>}
                    </div>
                    {x ? (
                      <>
                        <p className="t-body-sm muted">Pretest {x.pretest.length} soal · posttest {x.posttest.length} soal · {x.slide_materi.length} slide materi · {x.video.length} video · {x.referensi_karya.length} referensi{x.permainan.nama ? ` · permainan: ${x.permainan.nama}` : ''}</p>
                        {miss.length ? <p className="t-body-sm">Belum ada: {miss.join(', ')}.</p> : null}
                        <p className="t-body-sm">Periksa sebelum dipakai: teks doa, kunci jawaban, dan tautan video/referensi.</p>
                        <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                          <Link className="btn btn-primary" href={`/guru/modul/${row.id}/slide/${i + 1}`}>Buka slide interaktif</Link>
                          {x.canva_url ? <a className="btn btn-secondary" href={x.canva_url} target="_blank" rel="noopener noreferrer">Buka slide Canva</a> : null}
                          {x.pretest.length ? <a className="btn btn-secondary" href={`/guru/modul/${row.id}/canvas?f=qti&ke=${i + 1}&k=pretest`}>Pretest QTI</a> : null}
                          {x.posttest.length ? <a className="btn btn-secondary" href={`/guru/modul/${row.id}/canvas?f=qti&ke=${i + 1}&k=posttest`}>Posttest QTI</a> : null}
                        </div>
                        {x.canva_url ? (canvaEmbed(x.canva_url)
                          ? <details className="panel"><summary>Slide Canva: bisa disematkan ✓ (lihat pratinjau)</summary>
                              <iframe src={canvaEmbed(x.canva_url)!} title={`Pratinjau slide Canva pertemuan ${i + 1}`} loading="lazy" allowFullScreen style={{ width: '100%', aspectRatio: '16 / 9', border: 0, marginTop: 12 }} />
                              <p className="t-body-sm muted">Bila kotak ini kosong atau Canva menolak, buka desain di Canva → Bagikan → pastikan akses &quot;Siapa saja yang memiliki tautan&quot; dapat melihat.</p></details>
                          : <p className="t-body-sm">Slide Canva: hanya tampil sebagai tautan (belum bisa disematkan). Ganti dengan tautan dari Bagikan → Tautan lihat publik.</p>) : null}
                        {mine ? (
                          <details className="panel"><summary>{x.canva_url ? 'Ubah tautan slide Canva' : 'Isi tautan slide Canva'}</summary>
                            <ActionForm action={setCanva} submit="Simpan tautan" resetOnOk={false}>
                              <input type="hidden" name="id" value={row.id} /><input type="hidden" name="ke" value={i + 1} />
                              <div className="field"><label htmlFor={`canva-${i}`}>Tautan lihat Canva</label><input id={`canva-${i}`} name="canva_url" defaultValue={x.canva_url ?? ''} placeholder="https://www.canva.com/design/…/view" /><span className="hint">Di Canva: Bagikan → Tautan lihat publik → Salin (atau Bagikan → Sematkan → salin kode). Tautan edit ditolak. Kosongkan untuk menghapus.</span></div>
                            </ActionForm>
                          </details>
                        ) : null}
                      </>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {pk ? (
          <section className="card stack" style={{ marginTop: 32 }} aria-labelledby="l4">
            <h2 id="l4" className="t-heading-2">3. Unduh untuk Canvas</h2>
            {(() => {
              const belum = p.pertemuan.map((_, i) => i + 1).filter((ke) => !pk.pertemuan.some((q) => q.ke === ke));
              const tanpaSlide = pk.pertemuan.filter((q) => !canvaEmbed(q.canva_url)).map((q) => q.ke);
              if (!belum.length && !tanpaSlide.length) return <p className="notice t-body-sm">Siap diunduh: semua pertemuan sudah berisi paket dan slide Canva yang bisa disematkan.</p>;
              return (
                <div className="notice t-body-sm" role="status">
                  <strong>Periksa dulu sebelum mengunduh.</strong>
                  <ul style={{ margin: '4px 0 0', paddingLeft: 20 }}>
                    {belum.length ? <li>Paket belum ditempel: pertemuan {belum.join(', ')}. Pertemuan ini tidak ikut ke Canvas.</li> : null}
                    {tanpaSlide.length ? <li>Slide Canva belum tersemat: pertemuan {tanpaSlide.join(', ')}. Halaman murid pertemuan ini akan tampil tanpa slide. Isi tautannya di daftar pertemuan di atas, lalu unduh.</li> : null}
                  </ul>
                </div>
              );
            })()}
            <div className="row" style={{ gap: 12 }}>
              <a className="btn btn-primary" href={`/guru/modul/${row.id}/canvas?f=imscc`}>Unduh modul Canvas (.imscc)</a>
              <a className="btn btn-secondary" href={`/guru/modul/${row.id}/canvas?f=qti`}>Unduh kuis saja (QTI .zip)</a>
            </div>
            <ol className="t-body-sm" style={{ paddingLeft: 20, display: 'grid', gap: 4 }}>
              <li>Di course Canvas: <strong>Settings</strong> → <strong>Import Course Content</strong>.</li>
              <li>Content Type: <strong>Canvas Course Export Package</strong> untuk berkas .imscc, atau <strong>QTI .zip file</strong> untuk kuis saja.</li>
              <li>Pilih berkas, pilih <strong>All content</strong>, lalu centang <strong>Import existing quizzes as New Quizzes</strong>. Klik Import.</li>
              <li>Hasil .imscc: satu modul berisi, per pertemuan, halaman murid (dengan slide Canva tersemat), Pretest, Posttest, dan Panduan guru (tombol ke slide interaktif + kunci jawaban). Semuanya <strong>belum dipublikasikan</strong>. Periksa, lalu publikasikan kecuali Panduan guru.</li>
              <li>Bila kuis hasil impor kosong: buat New Quiz baru di Canvas → <strong>Build</strong> → menu titik tiga → <strong>Import Content</strong> → pilih berkas <strong>Pretest QTI</strong>/<strong>Posttest QTI</strong> pertemuan itu (tombol di daftar pertemuan di atas).</li>
              <li>Pretest masuk sebagai kuis latihan (tanpa nilai), posttest sebagai kuis bernilai 1 poin per soal dengan 1 kesempatan. Ubah di pengaturan kuis Canvas bila perlu.</li>
              <li>Setelah paket diubah, impor lagi: halaman dan modul yang sama diperbarui. Agar kuis ikut diperbarui, centang juga <strong>Overwrite assessment content with matching IDs</strong>.</li>
              <li>Sesudah impor ulang, buka <strong>Modules</strong> dan <strong>Quizzes</strong>: bila ada kuis yang muncul dua kali, hapus yang lama agar murid tidak bingung.</li>
            </ol>
          </section>
        ) : null}

        {pk && mine ? (
          <section className="card stack" style={{ marginTop: 24 }} aria-labelledby="l5">
            <h2 id="l5" className="t-heading-2">4. Terapkan ke Kelas RUPA</h2>
            {row.sent_class_id && row.sent_module_id ? (
              <>
                <p className="t-body-sm muted">Untuk kelas <Link href={`/kelas/${row.sent_class_id}/modul/${row.sent_module_id}`}>{cls?.name ?? 'yang dikirimi modul ini'}</Link>: materi tiap pertemuan diisi ringkasan, video, slide Canva, dan referensi (riwayat yang bisa diulang murid), lalu dibuat kuis latihan pretest dan posttest (draf, 5 kesempatan, pembahasan tampil setelah selesai). Kuis yang sudah dikerjakan murid tidak diubah.{row.applied ? ' Paket ini pernah diterapkan; menerapkan lagi memperbarui isinya.' : ''}</p>
                <ActionForm action={applyPaket} submit="Terapkan ke kelas" pendingLabel="Menerapkan…" resetOnOk={false}><input type="hidden" name="id" value={row.id} /></ActionForm>
              </>
            ) : <p className="t-body-sm">Kirim modul ke kelas dahulu di <Link href={`/guru/modul/${row.id}#judul-kirim`}>halaman modul</Link>, lalu kembali ke sini.</p>}
          </section>
        ) : null}
      </main>
      <Footer />
    </>
  );
}
