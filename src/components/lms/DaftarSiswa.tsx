import Link from 'next/link';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatDateTime } from '@/lib/lms/format';
import { buatKodeSiswa, hapusDariDaftar, pinSiswaBaru } from '@/app/kelas/actions';
import { ActionForm } from './ActionForm';

export interface BarisDaftar { id: string; nama: string; rombel: string | null; kode_login: string | null; pin: string | null; absen: number | null; claimed_by: string | null; claimed_at: string | null; kunci_sampai: string | null }
export async function daftarSiswa(classId: string): Promise<BarisDaftar[]> {
  const db = await createServerSupabase();
  const { data } = await db.from('student_codes').select('id,nama,rombel,kode_login,pin,absen,claimed_by,claimed_at,kunci_sampai').eq('class_id', classId)
    .order('absen', { ascending: true, nullsFirst: false }).order('nama');
  return (data ?? []) as BarisDaftar[];
}

const terkunci = (r: BarisDaftar) => Boolean(r.kunci_sampai && new Date(r.kunci_sampai) > new Date());

export async function DaftarSiswa({ classId, namaKelas, canEdit }: { classId: string; namaKelas: string; canEdit: boolean }) {
  const rows = await daftarSiswa(classId);
  const sudah = rows.filter((r) => r.claimed_by).length;
  return (
    <section aria-labelledby="judul-daftar" className="stack" style={{ gap: 12 }}>
      <h2 id="judul-daftar" className="t-heading-2">Kode siswa ({sudah} dari {rows.length} sudah masuk)</h2>
      <p className="t-body-sm muted" style={{ maxWidth: '72ch' }}>Setiap nomor absen mendapat kode (mis. XII1-05) dan PIN 4 angka. Siswa masuk di halaman <strong>Masuk siswa</strong> tanpa email. Nama asli siswa tidak disimpan di RUPA EDU: nama di kelas, nilai, dan unduhan adalah kodenya. Cocokkan dengan daftar nama milik Anda sendiri.</p>
      <p className="t-body-sm"><a className="btn btn-secondary" href={`/kelas/${classId}/portofolio`} download>Unduh portofolio PDF semua siswa (.zip)</a></p>
      {rows.length ? (
        <>
          <p><Link className="btn btn-secondary" href={`/kelas/${classId}/kartu`}>Cetak kartu kode & PIN</Link></p>
          <table className="table" style={{ maxWidth: 900 }}>
            <thead><tr><th>Kode</th><th>PIN</th><th>Status</th>{canEdit ? <th>Tindakan</th> : null}</tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}><td><code>{r.kode_login ?? r.nama}</code></td><td><code>{r.pin ?? '—'}</code></td>
                <td>{terkunci(r) ? <span className="badge badge-off">Terkunci 15 menit</span> : r.claimed_by ? <span className="badge badge-ok">Sudah masuk {r.claimed_at ? formatDateTime(r.claimed_at) : ''}</span> : <span className="badge badge-off">Belum</span>}</td>
                {canEdit ? <td><span className="row" style={{ gap: 6 }}>
                  {r.kode_login ? <form action={pinSiswaBaru}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="class_id" value={classId} /><button className="btn btn-secondary" type="submit" aria-label={`PIN baru untuk ${r.kode_login}`}>PIN baru</button></form> : null}
                  {r.claimed_by ? null : <form action={hapusDariDaftar}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="class_id" value={classId} /><button className="btn btn-secondary" type="submit" aria-label={`Hapus kode ${r.kode_login ?? r.nama}`}>Hapus</button></form>}
                </span></td> : null}
              </tr>))}</tbody>
          </table>
          <p className="t-body-sm muted">PIN baru juga membuka kunci (setelah PIN salah 5 kali) tanpa mengubah akun dan karya siswa.</p>
        </>
      ) : <p className="muted">Belum ada kode siswa.</p>}
      {canEdit ? (
        <div className="card stack" style={{ gap: 8, maxWidth: 560 }}>
          <h3 className="t-title">Buat kode siswa</h3>
          <ActionForm action={buatKodeSiswa} submit="Buat kode" pendingLabel="Membuat…">
            <input type="hidden" name="class_id" value={classId} />
            <div className="field"><label htmlFor="rombel">Rombel</label><input id="rombel" name="rombel" defaultValue={namaKelas.slice(0, 20)} maxLength={20} required /><span className="hint">Menjadi awalan kode: XII-1 → XII1-01, XII1-02, …</span></div>
            <div className="row" style={{ gap: 12 }}>
              <div className="field"><label htmlFor="dari">Absen dari</label><input id="dari" name="dari" type="number" min={1} max={999} defaultValue={1} required /></div>
              <div className="field"><label htmlFor="sampai">sampai</label><input id="sampai" name="sampai" type="number" min={1} max={999} defaultValue={36} required /></div>
            </div>
          </ActionForm>
        </div>
      ) : null}
    </section>
  );
}
