import Link from 'next/link';
import { createServerSupabase } from '@/lib/supabase/server';
import { formatDateTime, prettyKodeSiswa } from '@/lib/lms/format';
import { hapusDariDaftar, imporDaftarSiswa, kodeSiswaBaru } from '@/app/kelas/actions';
import { ActionForm } from './ActionForm';

export interface BarisDaftar { id: string; nama: string; rombel: string | null; kode: string; claimed_by: string | null; claimed_at: string | null }
export async function daftarSiswa(classId: string): Promise<BarisDaftar[]> {
  const db = await createServerSupabase();
  const { data } = await db.from('student_codes').select('id,nama,rombel,kode,claimed_by,claimed_at').eq('class_id', classId).order('nama');
  return (data ?? []) as BarisDaftar[];
}

export async function DaftarSiswa({ classId, namaKelas, canEdit }: { classId: string; namaKelas: string; canEdit: boolean }) {
  const rows = await daftarSiswa(classId);
  const sudah = rows.filter((r) => r.claimed_by).length;
  return (
    <section aria-labelledby="judul-daftar" className="stack" style={{ gap: 12 }}>
      <h2 id="judul-daftar" className="t-heading-2">Daftar siswa dan kartu kode ({sudah} dari {rows.length} sudah bergabung)</h2>
      <p className="t-body-sm muted" style={{ maxWidth: '72ch' }}>Setiap siswa mendapat kode pribadi. Siswa mendaftar dengan surelnya sendiri, lalu memasukkan kode itu di halaman Daftar atau Gabung: otomatis masuk kelas ini dan namanya mengikuti daftar. Hanya guru kelas dan admin sekolah yang melihat daftar ini. Masukkan siswa hanya bila formulir persetujuan walinya sudah diterima.</p>
      <p className="t-body-sm"><a className="btn btn-secondary" href={`/kelas/${classId}/portofolio`} download>Unduh portofolio PDF semua siswa (.zip)</a> <span className="muted">Satu PDF per siswa yang sudah bergabung, berisi karya Jejak Karya beserta nilai dan umpan balik tugas terkait.</span></p>
      {rows.length ? (
        <>
          <p><Link className="btn btn-secondary" href={`/kelas/${classId}/kartu`}>Cetak kartu kode</Link></p>
          <table className="table" style={{ maxWidth: 900 }}>
            <thead><tr><th>Nama</th><th>Rombel</th><th>Kode</th><th>Status</th>{canEdit ? <th>Tindakan</th> : null}</tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}><td>{r.nama}</td><td>{r.rombel ?? '–'}</td><td><code>{r.claimed_by ? '—' : prettyKodeSiswa(r.kode)}</code></td>
                <td>{r.claimed_by ? <span className="badge badge-ok">Bergabung {r.claimed_at ? formatDateTime(r.claimed_at) : ''}</span> : <span className="badge badge-off">Belum</span>}</td>
                {canEdit ? <td>{r.claimed_by ? null : (
                  <span className="row" style={{ gap: 6 }}>
                    <form action={kodeSiswaBaru}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="class_id" value={classId} /><button className="btn btn-secondary" type="submit" aria-label={`Ganti kode ${r.nama}`}>Ganti kode</button></form>
                    <form action={hapusDariDaftar}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="class_id" value={classId} /><button className="btn btn-secondary" type="submit" aria-label={`Hapus ${r.nama} dari daftar`}>Hapus</button></form>
                  </span>)}</td> : null}
              </tr>))}</tbody>
          </table>
        </>
      ) : <p className="muted">Belum ada daftar siswa.</p>}
      {canEdit ? (
        <div className="card stack" style={{ gap: 8, maxWidth: 720 }}>
          <h3 className="t-title">Tambah siswa ke daftar</h3>
          <ActionForm action={imporDaftarSiswa} submit="Tambahkan ke daftar" pendingLabel="Menyimpan…">
            <input type="hidden" name="class_id" value={classId} />
            <div className="field"><label htmlFor="daftar">Nama siswa, satu per baris (maks. 60)</label>
              <textarea id="daftar" name="daftar" rows={8} required placeholder={'Aisyah Putri\nBima Sakti\n…'} />
              <span className="hint">Boleh menyalin dua kolom dari Excel: Nama dan Rombel. Jangan sertakan NIS, NISN, surel, atau nomor HP.</span></div>
            <div className="field"><label htmlFor="rombel">Rombel bila kolom rombel kosong</label><input id="rombel" name="rombel" defaultValue={namaKelas.slice(0, 20)} maxLength={20} /></div>
          </ActionForm>
        </div>
      ) : null}
    </section>
  );
}
