import Link from 'next/link';
import { ActionForm } from '@/components/lms/ActionForm';
import { openAttendance } from '@/app/kelas/actions';
import { ATT_LABEL, ATT_SHORT, recap } from '@/lib/lms/attendance';
import { classRecords, classSessions } from '@/lib/lms/attendance-queries';
import { roster } from '@/lib/lms/queries';
import { formatDateTime } from '@/lib/lms/format';
import { createServerSupabase } from '@/lib/supabase/server';

export async function Absensi({ classId, manage, canOpen, userId }: { classId: string; manage: boolean; canOpen: boolean; userId: string }) {
  const [sessions, records] = await Promise.all([classSessions(classId), classRecords(classId)]);
  const open = sessions.filter((s) => s.open);
  if (manage) {
    const people = await roster(classId);
    return (
      <div style={{ display: 'grid', gap: 32 }}>
        {canOpen ? (
          <section className="card" style={{ maxWidth: 640 }} aria-labelledby="judul-buka">
            <h2 id="judul-buka" className="t-heading-2" style={{ marginBottom: 12 }}>Buka absensi</h2>
            <ActionForm action={openAttendance} submit="Buka sesi dan tampilkan kode">
              <input type="hidden" name="class_id" value={classId} />
              <div className="row">
                <div className="field"><label htmlFor="att-title">Nama pertemuan</label><input id="att-title" name="title" maxLength={120} placeholder="Pekan 3 · Praktik arsir" /></div>
                <div className="field" style={{ flex: '0 0 200px' }}><label htmlFor="late_after">Terlambat setelah (menit)</label><input id="late_after" name="late_after" inputMode="numeric" defaultValue="15" /></div>
              </div>
              <p className="hint">Siswa memindai QR atau mengetik 6 angka yang berganti tiap 30 detik, jadi kode tidak bisa diteruskan ke teman di rumah. Anda juga bisa mencatat langsung (izin, sakit, dll.).</p>
            </ActionForm>
          </section>
        ) : null}
        <section aria-labelledby="judul-rekap">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
            <h2 id="judul-rekap" className="t-heading-2">Rekap kehadiran</h2>
            {sessions.length ? <a className="btn btn-secondary" href={`/kelas/${classId}/absensi/ekspor`}>Unduh CSV (Excel)</a> : null}
          </div>
          <p className="t-body-sm muted" style={{ marginTop: 4 }}>H hadir · T terlambat · I izin · S sakit · A tidak hadir · kosong = belum tercatat. Klik judul sesi untuk mencatat atau mengoreksi.</p>
          {sessions.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Belum ada sesi absensi.</p> : (
            <div style={{ overflowX: 'auto', marginTop: 12 }}>
              <table className="table">
                <thead><tr><th>Siswa</th>{sessions.map((s) => <th key={s.id}><Link href={`/kelas/${classId}/absensi/${s.id}`}>{s.title}</Link><br /><span className="muted">{formatDateTime(s.starts_at).replace(' WIB', '')}{s.open ? ' · dibuka' : ''}</span></th>)}<th>% hadir</th></tr></thead>
                <tbody>{people.map((p) => {
                  const r = recap(sessions, records, p.student_id);
                  return <tr key={p.student_id}><td>{p.display_name}</td>
                    {sessions.map((s) => { const x = records.find((y) => y.session_id === s.id && y.student_id === p.student_id); return <td key={s.id} title={x ? `${ATT_LABEL[x.status]}${x.note ? `: ${x.note}` : ''}` : 'Belum tercatat'}>{x ? ATT_SHORT[x.status] : ''}</td>; })}
                    <td>{r.percent === null ? '—' : `${r.percent}%`}</td></tr>;
                })}</tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    );
  }
  // Siswa / wali
  const db = await createServerSupabase();
  const { data: kids } = await db.rpc('my_children');
  const childIds = ((kids ?? []) as { student_id: string }[]).map((k) => k.student_id);
  const who = records.some((r) => r.student_id === userId) || !childIds.length ? [userId] : childIds;
  return (
    <div style={{ display: 'grid', gap: 24 }}>
      {open.length && !childIds.length ? (
        <section className="card" aria-labelledby="judul-hadir">
          <h2 id="judul-hadir" className="t-heading-2">Absensi sedang dibuka</h2>
          <ul className="list-plain" style={{ marginTop: 8 }}>{open.map((s) => {
            const mine = records.find((r) => r.session_id === s.id && r.student_id === userId);
            return <li key={s.id}>{s.title}: {mine ? <strong>{ATT_LABEL[mine.status]}</strong> : <Link href={`/kelas/${classId}/absensi/${s.id}`}>Catat kehadiranmu</Link>}</li>;
          })}</ul>
        </section>
      ) : null}
      <section aria-labelledby="judul-riwayat">
        <h2 id="judul-riwayat" className="t-heading-2">Riwayat kehadiran</h2>
        {who.map((sid) => {
          const r = recap(sessions, records, sid);
          return (
            <div key={sid} style={{ marginTop: 12 }}>
              <p className="t-body-sm muted">Kehadiran: {r.percent === null ? 'belum ada catatan' : `${r.percent}% dari ${r.recorded} pertemuan tercatat`}</p>
              <ul className="list-plain" style={{ marginTop: 8 }}>{sessions.map((s) => {
                const x = records.find((y) => y.session_id === s.id && y.student_id === sid);
                return <li key={s.id}>{formatDateTime(s.starts_at)} · {s.title}: <strong>{x ? ATT_LABEL[x.status] : 'belum tercatat'}</strong>{x?.note ? ` (${x.note})` : ''}</li>;
              })}</ul>
            </div>
          );
        })}
      </section>
    </div>
  );
}
