import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { AttendanceCode } from '@/components/lms/AttendanceCode';
import { ATT_LABEL, ATT_STATUS } from '@/lib/lms/attendance';
import { classRecords, getSession } from '@/lib/lms/attendance-queries';
import { loadClass } from '@/lib/lms/load';
import { roster } from '@/lib/lms/queries';
import { formatDateTime } from '@/lib/lms/format';
import { checkIn, closeAttendance, deleteAttendance, setAttendance } from '../../../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Absensi', robots: { index: false } };

export default async function SesiPage({ params, searchParams }: { params: Promise<{ id: string; sid: string }>; searchParams: Promise<{ k?: string }> }) {
  const { id, sid } = await params;
  const { k } = await searchParams;
  const { user, cls, role, isTeacher } = await loadClass(id);
  const s = /^[0-9a-f-]{36}$/.test(sid) ? await getSession(sid) : null;
  if (!s || s.class_id !== cls.id) notFound();
  const manage = isTeacher || role === 'admin';
  const records = (await classRecords(cls.id)).filter((r) => r.session_id === s.id);
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <p className="t-body-sm"><Link href={`/kelas/${cls.id}?tab=absensi`}>{cls.name} · Absensi</Link> / {s.title}</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 4px' }}>{s.title}</h1>
        <p className="muted">Mulai {formatDateTime(s.starts_at)} · terlambat setelah {s.late_after} menit · {s.open ? 'sedang dibuka' : 'ditutup'}</p>

        {manage ? (
          <div style={{ display: 'grid', gap: 32, marginTop: 24 }}>
            {s.open && isTeacher ? <section className="card"><AttendanceCode classId={cls.id} sessionId={s.id} /></section> : null}
            <section aria-labelledby="judul-catat">
              <h2 id="judul-catat" className="t-heading-2">Catatan siswa ({records.length})</h2>
              <p className="t-body-sm muted" style={{ marginTop: 4 }}>Setiap koreksi tercatat di jejak audit. Catatan guru tidak tertimpa saat siswa memasukkan kode.</p>
              <table className="table" style={{ marginTop: 12 }}>
                <thead><tr><th>Siswa</th><th>Status</th><th>Catat / koreksi</th></tr></thead>
                <tbody>{(await roster(cls.id)).map((p) => {
                  const r = records.find((x) => x.student_id === p.student_id);
                  return <tr key={p.student_id}><td>{p.display_name}</td>
                    <td>{r ? <><strong>{ATT_LABEL[r.status]}</strong><br /><span className="t-body-sm muted">{r.method === 'kode' ? 'kode' : 'dicatat guru'} · {formatDateTime(r.recorded_at)}{r.note ? ` · ${r.note}` : ''}</span></> : <span className="muted">Belum</span>}</td>
                    <td>{isTeacher ? <form action={setAttendance} style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      <input type="hidden" name="session_id" value={s.id} /><input type="hidden" name="class_id" value={cls.id} /><input type="hidden" name="student_id" value={p.student_id} />
                      <label className="sr-only" htmlFor={`st-${p.student_id}`}>Status {p.display_name}</label>
                      <select id={`st-${p.student_id}`} name="status" defaultValue={r?.status ?? 'hadir'}>{ATT_STATUS.map((x) => <option key={x} value={x}>{ATT_LABEL[x]}</option>)}</select>
                      <label className="sr-only" htmlFor={`nt-${p.student_id}`}>Keterangan</label>
                      <input id={`nt-${p.student_id}`} name="note" placeholder="Keterangan" maxLength={300} defaultValue={r?.note ?? ''} style={{ width: 140 }} />
                      <button className="btn btn-secondary" type="submit">Simpan</button>
                    </form> : null}</td></tr>;
                })}</tbody>
              </table>
            </section>
            {isTeacher ? (
              <section className="row" style={{ gap: 8 }}>
                {s.open ? <>
                  <form action={closeAttendance}><input type="hidden" name="session_id" value={s.id} /><input type="hidden" name="class_id" value={cls.id} /><input type="hidden" name="alpa" value="1" />
                    <button className="btn btn-primary" type="submit">Tutup dan tandai yang belum tercatat sebagai tidak hadir</button></form>
                  <form action={closeAttendance}><input type="hidden" name="session_id" value={s.id} /><input type="hidden" name="class_id" value={cls.id} />
                    <button className="btn btn-secondary" type="submit">Tutup saja</button></form>
                </> : <form action={closeAttendance}><input type="hidden" name="session_id" value={s.id} /><input type="hidden" name="class_id" value={cls.id} /><input type="hidden" name="op" value="buka" />
                  <button className="btn btn-secondary" type="submit">Buka lagi</button></form>}
                <details className="panel"><summary>Hapus sesi</summary>
                  <form action={deleteAttendance} className="stack" style={{ marginTop: 8 }}><input type="hidden" name="session_id" value={s.id} /><input type="hidden" name="class_id" value={cls.id} />
                    <div className="field"><label htmlFor="konfirmasi">Ketik HAPUS (semua catatan sesi ini ikut terhapus)</label><input id="konfirmasi" name="konfirmasi" autoComplete="off" /></div>
                    <div><button className="btn btn-danger" type="submit">Hapus</button></div></form></details>
              </section>
            ) : null}
          </div>
        ) : role === 'siswa' ? (
          <section className="card" style={{ marginTop: 24, maxWidth: 480 }}>
            {(() => { const mine = records.find((r) => r.student_id === user.id); return mine ? <p>Kehadiranmu: <strong>{ATT_LABEL[mine.status]}</strong>{mine.note ? ` (${mine.note})` : ''}</p> : null; })()}
            {s.open ? (
              <ActionForm action={checkIn} submit="Saya hadir" resetOnOk={false}>
                <input type="hidden" name="session_id" value={s.id} /><input type="hidden" name="class_id" value={cls.id} />
                <div className="field"><label htmlFor="kode">Kode 6 angka di layar guru</label>
                  <input id="kode" name="kode" inputMode="numeric" autoComplete="off" maxLength={7} defaultValue={k ?? ''} placeholder="123 456" style={{ fontSize: 24, letterSpacing: 4 }} /></div>
              </ActionForm>
            ) : <p className="muted">Sesi ini sudah ditutup. Bila catatanmu keliru, sampaikan kepada guru.</p>}
          </section>
        ) : <p className="muted" style={{ marginTop: 24 }}>Lihat riwayat kehadiran di tab Absensi.</p>}
      </main>
      <Footer />
    </>
  );
}
