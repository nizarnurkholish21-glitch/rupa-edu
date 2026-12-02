import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { NotConfigured } from '@/components/NotConfigured';
import { ActionForm } from '@/components/lms/ActionForm';
import { BerkasUpload } from '@/components/administrasi/BerkasUpload';
import { tahunAjaranSekarang } from '@/components/administrasi/KelasFields';
import { CopyBox } from '@/components/modul/CopyBox';
import { getCurrentUser } from '@/lib/auth';
import { supabaseConfig } from '@/lib/config';
import { kalenderSekolah, kopSekolah } from '@/lib/administrasi/data';
import { kalenderPrompt, mingguSemester, rekapBulan, tanggalID } from '@/lib/administrasi/kalender';
import { createServerSupabase } from '@/lib/supabase/server';
import { konfirmasiKalender, koreksiMinggu, saveKalender, saveProfil, setFitur } from './actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Pengaturan Administrasi Guru', robots: { index: false } };

export default async function AdminAdministrasi({ searchParams }: { searchParams: Promise<{ s?: string; t?: string }> }) {
  const cfg = supabaseConfig();
  if (!cfg) return (<><Header /><main id="konten" className="container" style={{ paddingTop: 48 }}><h1 className="t-heading-1">Administrasi Guru</h1><NotConfigured what="Pengaturan administrasi" /></main><Footer /></>);
  const user = await getCurrentUser();
  if (!user) redirect('/masuk?lanjut=/admin/administrasi');
  const isSuper = user.memberships.some((m) => m.role === 'super_admin');
  const adminOf = user.memberships.filter((m) => m.role === 'school_admin' && m.school_id).map((m) => m.school_id!);
  if (!isSuper && !adminOf.length) redirect('/guru/administrasi');
  const db = await createServerSupabase();
  const { data: schools } = await db.from('schools').select('id,name').order('name');
  const visible = (schools ?? []).filter((s) => isSuper || adminOf.includes(s.id as string)) as { id: string; name: string }[];
  const { data: feats } = await db.from('school_features').select('school_id').eq('feature', 'administrasi_guru');
  const on = new Set((feats ?? []).map((f) => f.school_id as string));
  const sp = await searchParams;
  const school = visible.find((s) => s.id === sp.s) ?? visible.find((s) => on.has(s.id)) ?? visible[0];
  const tahun = sp.t && /^20\d{2}\/20\d{2}$/.test(sp.t) ? sp.t : tahunAjaranSekarang();
  const kop = school ? await kopSekolah(db, school.id, false) : null;
  const kal = school ? await kalenderSekolah(db, school.id, tahun) : null;
  const signed = async (p: string | null) => (p ? (await db.storage.from('administrasi').createSignedUrl(p, 600)).data?.signedUrl ?? null : null);
  const [logoUrl, formatUrl, kalUrl] = await Promise.all([signed(kop?.logo_path ?? null), signed(kop?.format_path ?? null), signed(kal?.file_path ?? null)]);
  const y = Number(tahun.slice(0, 4));
  const tahunPilihan = [y - 1, y, y + 1].map((a) => `${a}/${a + 1}`);

  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 40, paddingBottom: 48, maxWidth: 1000 }}>
        <p className="t-body-sm"><Link href="/guru/administrasi">Administrasi Guru</Link> / Pengaturan</p>
        <h1 className="t-heading-1" style={{ margin: '8px 0 8px' }}>Pengaturan Administrasi Guru</h1>
        <p className="muted" style={{ maxWidth: '70ch' }}>Kop sekolah dan kalender akademik diisi sekali oleh admin sekolah, lalu dipakai semua dokumen guru di sekolah itu.</p>

        {isSuper ? (
          <section className="card stack" style={{ marginTop: 24 }} aria-labelledby="fitur">
            <h2 id="fitur" className="t-heading-2">Akses per sekolah (super admin)</h2>
            <p className="t-body-sm muted">Hanya sekolah yang dibuka yang gurunya bisa membuat Data Kelas. Sekolah lain menghubungi Anda.</p>
            <ul className="list-plain">
              {(schools ?? []).map((s) => (
                <li key={s.id as string} className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span><Link href={`/admin/administrasi?s=${s.id}`}>{s.name as string}</Link> {on.has(s.id as string) ? <span className="badge badge-ok">Dibuka</span> : <span className="badge badge-off">Tertutup</span>}</span>
                  <form action={setFitur}><input type="hidden" name="school_id" value={s.id as string} /><input type="hidden" name="on" value={on.has(s.id as string) ? '0' : '1'} />
                    <button className="btn btn-secondary" type="submit">{on.has(s.id as string) ? 'Tutup akses' : 'Buka akses'}</button></form>
                </li>
              ))}
            </ul>
            <p className="t-body-sm"><Link href="/admin/administrasi/cp">Muat / periksa CP resmi Seni Rupa (Fase E & F)</Link></p>
          </section>
        ) : null}

        {school ? (
          <>
            {visible.length > 1 ? (
              <form className="row" style={{ gap: 8, marginTop: 24, alignItems: 'end' }} method="get">
                <div className="field"><label htmlFor="s">Sekolah</label><select id="s" name="s" defaultValue={school.id}>{visible.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
                <input type="hidden" name="t" value={tahun} /><button className="btn btn-secondary" type="submit">Pilih</button>
              </form>
            ) : null}

            <section className="card stack" style={{ marginTop: 24 }} aria-labelledby="kop">
              <h2 id="kop" className="t-heading-2">Kop sekolah · {kop?.ada ? kop.nama : school.name}</h2>
              <p className="t-body-sm muted">Terdaftar di RUPA sebagai <strong>{school.name}</strong>. Dokumen memakai <strong>nama resmi</strong> di bawah, bukan nama terdaftar ini.</p>
              {kop?.ada ? <p className="t-body-sm"><span className="badge badge-ok">Tersimpan</span> Kop terakhir disimpan {kop.diperbarui ? new Date(kop.diperbarui).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }) : ''}. Isian di bawah adalah data yang tersimpan.</p> : <p className="t-body-sm"><span className="badge badge-off">Belum disimpan</span> Isi lalu tekan Simpan kop sekolah.</p>}
              <ActionForm action={saveProfil} submit="Simpan kop sekolah" resetOnOk={false}>
                <input type="hidden" name="school_id" value={school.id} />
                <div className="field"><label htmlFor="nama_resmi">Nama resmi sekolah</label><input id="nama_resmi" name="nama_resmi" required defaultValue={kop?.ada ? kop.nama : school.name} /></div>
                <div className="field"><label htmlFor="yayasan">Yayasan (baris atas kop, boleh kosong)</label><input id="yayasan" name="yayasan" defaultValue={kop?.yayasan ?? ''} /></div>
                <div className="row" style={{ gap: 16, flexWrap: 'wrap' }}>
                  <div className="field" style={{ flex: '2 1 220px' }}><label htmlFor="akreditasi">Baris akreditasi (boleh kosong)</label><input id="akreditasi" name="akreditasi" placeholder='Terakreditasi "A"' defaultValue={kop?.akreditasi ?? ''} /></div>
                  <div className="field" style={{ flex: '1 1 120px' }}><label htmlFor="warna_kop">Warna kop</label><input id="warna_kop" name="warna_kop" type="color" defaultValue={`#${kop?.warna ?? '000000'}`} style={{ minHeight: 44, width: 80 }} /></div>
                </div>
                <div className="row" style={{ gap: 16, flexWrap: 'wrap' }}>
                  <div className="field" style={{ flex: '1 1 160px' }}><label htmlFor="npsn">NPSN</label><input id="npsn" name="npsn" inputMode="numeric" pattern="[0-9]{8}" defaultValue={kop?.npsn ?? ''} /></div>
                  <div className="field" style={{ flex: '2 1 200px' }}><label htmlFor="kota">Kota (untuk tanggal tanda tangan)</label><input id="kota" name="kota" defaultValue={kop?.kota ?? ''} /></div>
                </div>
                <div className="field"><label htmlFor="alamat">Alamat</label><input id="alamat" name="alamat" defaultValue={kop?.alamat ?? ''} /></div>
                <div className="field"><label htmlFor="kontak">Telepon / situs (dipisah |, mis. Tlp. : (022) 1234567 | www.sekolah.sch.id)</label><input id="kontak" name="kontak" defaultValue={kop?.kontak ?? ''} /></div>
                <div className="row" style={{ gap: 16, flexWrap: 'wrap' }}>
                  <div className="field" style={{ flex: '2 1 220px' }}><label htmlFor="kepala_nama">Nama kepala sekolah</label><input id="kepala_nama" name="kepala_nama" defaultValue={kop?.kepala_nama ?? ''} /></div>
                  <div className="field" style={{ flex: '1 1 160px' }}><label htmlFor="kepala_nip">NIP/NIY/NRKS kepala sekolah (tulis awalannya, mis. NRKS 0102…)</label><input id="kepala_nip" name="kepala_nip" defaultValue={kop?.kepala_nip ?? ''} /></div>
                </div>
              </ActionForm>
              {kop?.ada ? (
                <div className="stack" style={{ gap: 12 }}>
                  <BerkasUpload url={cfg.url} anonKey={cfg.anonKey} school={school.id} kind="logo" />
                  {logoUrl ? <p className="t-body-sm row" style={{ gap: 12, alignItems: 'center' }}><span className="badge badge-ok">Tersimpan</span>
                    {/* eslint-disable-next-line @next/next/no-img-element -- URL bertanda tangan Storage privat, berlaku 10 menit */}
                    <img src={logoUrl} alt="Logo sekolah yang tersimpan" style={{ height: 56, width: 'auto', background: 'var(--surface-raised)' }} /> Logo ini dipakai di kop. Unggah lagi untuk mengganti.</p> : <p className="t-body-sm"><span className="badge badge-off">Belum ada logo</span></p>}
                  <BerkasUpload url={cfg.url} anonKey={cfg.anonKey} school={school.id} kind="format" />
                  {formatUrl ? <p className="t-body-sm"><span className="badge badge-ok">Tersimpan</span> Contoh format: <a href={formatUrl} target="_blank" rel="noopener noreferrer">{kop?.format_path?.split('/').pop()?.replace(/^\d+-/, '')}</a></p> : <p className="t-body-sm"><span className="badge badge-off">Belum ada contoh format</span></p>}
                  <p className="t-body-sm muted">Kolom &quot;pilih berkas&quot; selalu kosong lagi setelah halaman dimuat ulang; itu wajar. Lihat tanda <strong>Tersimpan</strong> untuk memastikan berkas sudah masuk.</p>
                </div>
              ) : <p className="t-body-sm muted">Simpan kop terlebih dahulu, lalu logo dan contoh format bisa diunggah.</p>}
            </section>

            <section id="kalender" className="card stack" style={{ marginTop: 24 }} aria-labelledby="kal">
              <h2 id="kal" className="t-heading-2">Kalender akademik</h2>
              <form className="row" style={{ gap: 8, alignItems: 'end' }} method="get">
                <input type="hidden" name="s" value={school.id} />
                <div className="field"><label htmlFor="t">Tahun ajaran</label><select id="t" name="t" defaultValue={tahun}>{tahunPilihan.map((t) => <option key={t}>{t}</option>)}</select></div>
                <button className="btn btn-secondary" type="submit">Pilih</button>
              </form>
              <ol className="t-body-sm" style={{ paddingLeft: 20, display: 'grid', gap: 4 }}>
                <li>Unggah berkas kalender akademik {tahun} (arsip sekolah).</li>
                <li>Salin paket di bawah ke Claude dan lampirkan berkas kalender yang sama di percakapan Claude.</li>
                <li>Tempel blok JSON jawaban Claude, periksa daftar minggu, lalu tekan <strong>Konfirmasi kalender</strong>. Prota/Promes guru memakai kalender yang sudah dikonfirmasi.</li>
              </ol>
              <BerkasUpload url={cfg.url} anonKey={cfg.anonKey} school={school.id} kind="kalender" tahun={tahun} />
              {kalUrl ? <p className="t-body-sm"><span className="badge badge-ok">Tersimpan</span> Berkas kalender {tahun}: <a href={kalUrl} target="_blank" rel="noopener noreferrer">{kal?.file_path?.split('/').pop()?.replace(/^\d+-/, '')}</a></p> : <p className="t-body-sm"><span className="badge badge-off">Belum ada berkas kalender {tahun}</span></p>}
              <CopyBox text={kalenderPrompt(kop?.nama ?? school.name, tahun)} label="Paket Claude: ubah kalender menjadi data" button="Salin paket kalender" rows={4} />
              <ActionForm action={saveKalender} submit="Periksa dan simpan kalender" pendingLabel="Memeriksa…">
                <input type="hidden" name="school_id" value={school.id} /><input type="hidden" name="tahun" value={tahun} />
                <div className="field"><label htmlFor="teks-kal">Jawaban Claude (blok RUPA-KALENDER)</label><textarea id="teks-kal" name="teks" rows={6} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13 }} /></div>
              </ActionForm>

              {kal?.data ? (
                <div className="stack" style={{ gap: 16 }}>
                  <p>{kal.dikonfirmasi ? <span className="badge badge-ok">Data kalender tersimpan & dikonfirmasi</span> : <span className="badge badge-off">Data kalender tersimpan, belum dikonfirmasi</span>} Ketuk status minggu untuk mengoreksi (minggu efektif = sedikitnya 3 hari belajar). Kegiatan khusus satu kelas (mis. TKA kelas XII) tidak mengurangi minggu kelas lain; tabel ini menampilkan kelas umum, Promes tiap guru menghitung sesuai kelasnya.</p>
                  {kal.data.semester.map((s) => {
                    const ws = mingguSemester(kal.data!, s.ke);
                    return (
                      <div key={s.ke}>
                        <h3 className="t-heading-3">Semester {s.ke}: {tanggalID(s.mulai)} – {tanggalID(s.selesai)} · {ws.filter((w) => w.efektif).length} minggu efektif</h3>
                        <p className="t-body-sm muted">{rekapBulan(ws).map((r) => `${r.label}: ${r.efektif}/${r.jumlah}`).join(' · ')}</p>
                        <div style={{ overflowX: 'auto' }}>
                          <table className="table">
                            <thead><tr><th>Minggu (Senin)</th><th>Hari belajar</th><th>Keterangan</th><th>Status</th></tr></thead>
                            <tbody>{ws.map((w) => (
                              <tr key={w.senin}>
                                <td>{tanggalID(w.senin)}</td><td>{w.hariEfektif}</td><td>{w.keterangan.join(', ') || '–'}</td>
                                <td><form action={koreksiMinggu}><input type="hidden" name="school_id" value={school.id} /><input type="hidden" name="tahun" value={tahun} /><input type="hidden" name="senin" value={w.senin} /><input type="hidden" name="efektif" value={w.efektif ? '0' : '1'} />
                                  <button className="btn btn-secondary" type="submit" aria-label={`Minggu ${tanggalID(w.senin)}: ${w.efektif ? 'efektif' : 'tidak efektif'}. Ubah`}>{w.efektif ? 'Efektif' : 'Tidak efektif'}{w.dikoreksi ? ' (dikoreksi)' : ''}</button></form></td>
                              </tr>))}</tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                  <form action={konfirmasiKalender}><input type="hidden" name="school_id" value={school.id} /><input type="hidden" name="tahun" value={tahun} /><input type="hidden" name="on" value={kal.dikonfirmasi ? '0' : '1'} />
                    <button className={kal.dikonfirmasi ? 'btn btn-secondary' : 'btn btn-primary'} type="submit">{kal.dikonfirmasi ? 'Batalkan konfirmasi' : 'Konfirmasi kalender'}</button></form>
                </div>
              ) : null}
            </section>
          </>
        ) : <p className="muted" style={{ marginTop: 24 }}>Belum ada sekolah.</p>}
      </main>
      <Footer />
    </>
  );
}
