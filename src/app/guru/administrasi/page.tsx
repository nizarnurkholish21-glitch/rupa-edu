import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { getCurrentUser } from '@/lib/auth';
import { bahanKelas, sekolahBerfitur, statusDokumen, KELAS_COLS, type KelasDb } from '@/lib/administrasi/data';
import { DOKUMEN } from '@/lib/administrasi/docx';
import { createServerSupabase } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Administrasi Guru', robots: { index: false } };

const ISI = ['CP & TP, ATP, Minggu Efektif, Prota, Promes, Silabus', 'Modul Ajar dan LKPD (dari Modul ajar per bab atau impor modul sekolah)', 'Soal Harian, Sumatif, STS, SAS (paket Claude → Word + QTI Canvas)', 'Daftar Nilai (dari Canvas) dan Daftar Hadir (dari absensi RUPA)', 'Jurnal Mengajar', '6 templat administrasi kelas', 'Paket Siap Supervisi (.zip)'];

export default async function AdministrasiGuru() {
  const user = await getCurrentUser();
  if (!user) redirect('/masuk?lanjut=/guru/administrasi');
  const staffSchools = user.memberships.filter((m) => (m.role === 'teacher' || m.role === 'school_admin') && m.school_id).map((m) => m.school_id!);
  const isSuper = user.memberships.some((m) => m.role === 'super_admin');
  const db = await createServerSupabase();
  const sekolah = await sekolahBerfitur(db, [...new Set(staffSchools)]);
  const { data: rows } = sekolah.length ? await db.from('teaching_assignments').select(KELAS_COLS).eq('owner_id', user.id).order('tahun_ajaran', { ascending: false }).order('tingkat') : { data: [] };
  const kelas = (rows ?? []) as KelasDb[];
  const detail = await Promise.all(kelas.map((k) => bahanKelas(db, k.id, false)));

  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 40, paddingBottom: 48 }}>
        <h1 className="t-heading-1">Administrasi Guru</h1>
        <p className="muted" style={{ marginTop: 8, maxWidth: '70ch' }}>Seni Rupa SMA. Isi Data Kelas sekali, susun TP lewat paket Claude dari CP resmi, lalu unduh CP & TP, ATP, minggu efektif, Prota, Promes, dan Silabus dalam format Word, lengkap dengan kop sekolah.</p>

        {!sekolah.length ? (
          <div className="notice" style={{ marginTop: 24 }}>
            <strong>Belum dibuka untuk sekolah Anda</strong>
            Administrasi Guru saat ini khusus guru Seni Rupa sekolah yang sudah dibuka oleh super admin RUPA EDU. Bila Anda ingin memakainya, hubungi super admin RUPA EDU.
            {isSuper ? <p style={{ marginTop: 8 }}>Anda super admin: buka fitur untuk sekolah di <Link href="/admin/administrasi">Pengaturan Administrasi Guru</Link>.</p> : null}
          </div>
        ) : (
          <>
            <div className="row" style={{ gap: 12, marginTop: 24, alignItems: 'center' }}>
              <Link className="btn btn-primary" href="/guru/administrasi/kelas/baru">Tambah Data Kelas</Link>
              {user.memberships.some((m) => m.role === 'school_admin' || m.role === 'super_admin') ? <Link className="btn btn-secondary" href="/admin/administrasi">Kop sekolah & kalender akademik</Link> : null}
              <a className="btn btn-secondary" href="/cadangan" download>Unduh cadangan data (.zip)</a>
            </div>
            <p className="t-body-sm muted" style={{ marginTop: 8, maxWidth: '72ch' }}>RUPA EDU memakai paket database gratis tanpa backup otomatis. Unduh cadangan secara berkala (misalnya tiap akhir bulan dan sebelum rapor) dan simpan di penyimpanan sekolah; berkasnya dapat berisi data pribadi siswa.</p>
            {!kelas.length ? <p className="muted" style={{ marginTop: 24 }}>Belum ada Data Kelas. Mulai dengan <strong>Tambah Data Kelas</strong> (sekali untuk setiap tingkat yang Anda ajar).</p> : (
              <ul className="list-plain" style={{ marginTop: 24 }}>
                {kelas.map((k, i) => {
                  const d = detail[i];
                  const st = d ? statusDokumen(d.bahan) : { cp: null, tp: null, kalender: null };
                  const kurang = [st.cp, st.tp, st.kalender, d && !d.kopAda ? 'kop sekolah belum diisi admin' : null].filter(Boolean) as string[];
                  return (
                    <li key={k.id} className="card stack" style={{ gap: 12 }}>
                      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <p className="t-title"><Link href={`/guru/administrasi/kelas/${k.id}`}>Seni Rupa · Kelas {k.tingkat} (Fase {k.fase}) · {k.tahun_ajaran}</Link></p>
                        {kurang.length ? <span className="badge badge-off">Belum lengkap</span> : <span className="badge badge-ok">Siap diunduh</span>}
                      </div>
                      <p className="t-body-sm muted">Rombel {k.rombel.join(', ')} · {k.jp_per_minggu} JP/minggu{d?.bahan.rencana ? ` · ${d.bahan.rencana.tp.length} TP` : ''}</p>
                      {kurang.length ? <p className="t-body-sm">Yang masih kurang: {kurang.join('; ')}.</p> : null}
                      <ul className="list-plain" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
                        {DOKUMEN.map((doc) => <li key={doc.kode}><a className="btn btn-secondary" style={{ width: '100%', justifyContent: 'flex-start' }} href={`/guru/administrasi/kelas/${k.id}/unduh?d=${doc.kode}`}>{doc.nama}</a></li>)}
                      </ul>
                      <div className="row" style={{ gap: 8 }}>
                        <a className="btn btn-primary" href={`/guru/administrasi/kelas/${k.id}/unduh?d=semua`}>Unduh semua (.zip)</a>
                        {k.rombel.length > 1 ? <a className="btn btn-secondary" href={`/guru/administrasi/kelas/${k.id}/unduh?d=semua&per=rombel`}>Unduh per rombel ({k.rombel.length} set)</a> : null}
                        <Link className="btn btn-secondary" href={`/guru/administrasi/kelas/${k.id}`}>Ubah & susun TP</Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <section className="panel" style={{ marginTop: 32 }} aria-labelledby="nanti">
              <h2 id="nanti" className="t-heading-3">Yang bisa diunduh dari setiap Data Kelas</h2>
              <p className="t-body-sm muted">{ISI.join(' · ')}. Rapor tidak dibuat di RUPA. Saat ini untuk Seni Rupa SMA (Fase E–F).</p>
            </section>
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
