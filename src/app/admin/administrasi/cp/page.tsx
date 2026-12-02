import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ActionForm } from '@/components/lms/ActionForm';
import { getCurrentUser } from '@/lib/auth';
import { cpFase } from '@/lib/administrasi/data';
import { createServerSupabase } from '@/lib/supabase/server';
import { saveCp } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'CP resmi Seni Rupa', robots: { index: false } };

/** Super admin: CP resmi Seni Rupa Fase E dan F. Teks disalin dari dokumen resmi, bukan dikarang; sumber wajib. */
export default async function CpPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/masuk?lanjut=/admin/administrasi/cp');
  if (!user.memberships.some((m) => m.role === 'super_admin')) redirect('/admin/administrasi');
  const db = await createServerSupabase();
  const [e, f] = await Promise.all([cpFase(db, 'E'), cpFase(db, 'F')]);
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 40, paddingBottom: 48, maxWidth: 900 }}>
        <p className="t-body-sm"><Link href="/admin/administrasi">Pengaturan Administrasi Guru</Link> / CP resmi</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 8px' }}>CP resmi Seni Rupa SMA</h1>
        <p className="muted" style={{ maxWidth: '70ch' }}>Salin persis dari dokumen resmi (Keputusan Kepala BSKAP Nomor 046/H/KR/2025 beserta perubahannya bila ada). Jangan memakai salinan dari situs pihak ketiga. Centang &quot;sudah diperiksa&quot; setelah dicocokkan kata per kata.</p>
        {([['E', 'X', e], ['F', 'XI dan XII', f]] as const).map(([fase, kelas, cp]) => (
          <section key={fase} className="card stack" style={{ marginTop: 24 }} aria-labelledby={`fase-${fase}`}>
            <h2 id={`fase-${fase}`} className="t-heading-2">Fase {fase} {cp ? (cp.diperiksa ? <span className="badge badge-ok">Diperiksa</span> : <span className="badge badge-off">Belum diperiksa</span>) : <span className="badge badge-off">Belum dimuat</span>}</h2>
            <ActionForm action={saveCp} submit={`Simpan CP Fase ${fase}`} resetOnOk={false}>
              <input type="hidden" name="fase" value={fase} />
              <div className="field"><label htmlFor={`kelas-${fase}`}>Kelas (sebagaimana tertulis)</label><input id={`kelas-${fase}`} name="kelas" defaultValue={cp?.kelas ?? `Kelas ${kelas} SMA/MA`} /></div>
              <div className="field"><label htmlFor={`umum-${fase}`}>Capaian umum fase</label><textarea id={`umum-${fase}`} name="capaian_umum" rows={5} defaultValue={cp?.capaian_umum ?? ''} /></div>
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="row" style={{ gap: 12, flexWrap: 'wrap', alignItems: 'start' }}>
                  <div className="field" style={{ flex: '1 1 180px' }}><label htmlFor={`en-${fase}-${i}`}>Elemen {i + 1}</label><input id={`en-${fase}-${i}`} name={`elemen_nama_${i}`} defaultValue={cp?.elemen[i]?.nama ?? ''} /></div>
                  <div className="field" style={{ flex: '3 1 320px' }}><label htmlFor={`ei-${fase}-${i}`}>Capaian elemen {i + 1}</label><textarea id={`ei-${fase}-${i}`} name={`elemen_isi_${i}`} rows={3} defaultValue={cp?.elemen[i]?.deskripsi ?? ''} /></div>
                </div>
              ))}
              <div className="field"><label htmlFor={`rasional-${fase}`}>Rasional (boleh kosong)</label><textarea id={`rasional-${fase}`} name="rasional" rows={3} defaultValue={cp?.rasional ?? ''} /></div>
              <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
                <div className="field" style={{ flex: '3 1 320px' }}><label htmlFor={`sumber-${fase}`}>Sumber</label><input id={`sumber-${fase}`} name="sumber" defaultValue={cp?.sumber ?? 'Keputusan Kepala BSKAP Kemendikdasmen Nomor 046/H/KR/2025, Lampiran '} /></div>
                <div className="field" style={{ flex: '1 1 120px' }}><label htmlFor={`hlm-${fase}`}>Halaman</label><input id={`hlm-${fase}`} name="halaman" defaultValue={cp?.halaman ?? ''} /></div>
              </div>
              <label className="row" style={{ gap: 8, alignItems: 'center' }}><input type="checkbox" name="diperiksa" defaultChecked={cp?.diperiksa ?? false} /> Sudah dicocokkan kata per kata dengan dokumen resmi</label>
            </ActionForm>
          </section>
        ))}
      </main>
      <Footer />
    </>
  );
}
