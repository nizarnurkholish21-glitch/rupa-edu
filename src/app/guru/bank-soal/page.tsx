import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { getCurrentUser } from '@/lib/auth';
import { supabaseConfig } from '@/lib/config';
import { createServerSupabase } from '@/lib/supabase/server';
import { bolehPerangkat, statusGuruTamu } from '@/lib/perangkat/akses';

export const metadata: Metadata = { title: 'Bank Soal Seni Rupa', robots: { index: false } };
export const dynamic = 'force-dynamic';

interface Bab { id: string; jenjang: string; kelas: number; fase: string; bab_nomor: string; bab_judul: string; jumlah: number; buku_slug: string; terbit: boolean }
const ROMAWI = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export default async function BankSoalPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  if (!supabaseConfig()) notFound();
  const user = await getCurrentUser();
  if (!user) redirect('/masuk?lanjut=/guru/bank-soal');
  if (!(await bolehPerangkat())) {
    return (<><Header /><main id="konten" className="container" style={{ paddingTop: 48, maxWidth: 680 }}><h1 className="t-heading-1">Bank Soal</h1>
      <p style={{ marginTop: 12 }}>Bank Soal khusus guru. Guru dari sekolah lain dapat <Link href="/guru-tamu">mengajukan akun guru tamu</Link>, lalu memasukkan kodenya di halaman <Link href="/gabung">Gabung</Link>.</p></main><Footer /></>);
  }
  const { ok } = await searchParams;
  const db = await createServerSupabase();
  const [{ data }, tamu] = await Promise.all([
    db.from('bank_soal_bab').select('id,jenjang,kelas,fase,bab_nomor,bab_judul,jumlah,buku_slug,terbit').order('kelas').order('bab_nomor'),
    statusGuruTamu(),
  ]);
  const rows = (data ?? []) as Bab[];
  const sekolah = tamu?.sekolah ?? user.memberships.find((m) => m.school_name)?.school_name ?? '';
  const perKelas = new Map<number, Bab[]>();
  for (const r of rows) perKelas.set(r.kelas, [...(perKelas.get(r.kelas) ?? []), r]);
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48, paddingBottom: 48 }}>
        <p className="t-body-sm"><Link href="/ruang">Ruang saya</Link> / Bank Soal</p>
        <h1 className="t-heading-1" style={{ marginTop: 8 }}>Bank Soal Seni Rupa</h1>
        {ok === 'guru-tamu' ? <div className="notice" role="status" style={{ marginTop: 16 }}><strong>Selamat datang, guru tamu</strong>Akun Anda aktif. Silakan pilih bab dan unduh perangkat soalnya.</div> : null}
        <p className="muted" style={{ marginTop: 8, maxWidth: '75ch' }}>Soal HOTS per bab yang bersumber dari buku Seni Rupa Kemendikbud: 30–50 soal (pilihan ganda A–E, PG kompleks, menjodohkan, mengurutkan, uraian), 30% mudah · 50% sedang · 20% sukar, 70% literasi · 30% numerasi, Level 1–3 (C2–C6). Setiap soal menyebut halaman bukunya. Periksa kembali sebelum dipakai.</p>
        <p style={{ marginTop: 12 }}><Link className="btn btn-secondary" href="/guru/lkpd">Pembuat LKPD</Link></p>
        {!rows.length ? <p className="muted" style={{ marginTop: 24 }}>Belum ada bab yang diterbitkan. Bank soal disusun bertahap dari kelas 1 SD sampai kelas XII SMA.</p> : null}
        {[...perKelas.entries()].map(([kelas, babs]) => (
          <section key={kelas} style={{ marginTop: 32 }} aria-labelledby={`k${kelas}`}>
            <h2 id={`k${kelas}`} className="t-heading-2">Kelas {ROMAWI[kelas]} {babs[0]!.jenjang} · Fase {babs[0]!.fase}</h2>
            <div className="stack" style={{ gap: 12, marginTop: 12 }}>
              {babs.map((b) => (
                <details key={b.id} className="card">
                  <summary><strong>Bab {b.bab_nomor} · {b.bab_judul}</strong> <span className="muted t-body-sm">({b.jumlah} soal{b.terbit ? '' : ' · draf, hanya terlihat oleh Anda'})</span></summary>
                  <form method="get" action={`/guru/bank-soal/${b.id}/unduh`} className="stack" style={{ gap: 8, marginTop: 12 }}>
                    <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
                      <div className="field"><label htmlFor={`s-${b.id}`}>Nama sekolah</label><input id={`s-${b.id}`} name="sekolah" defaultValue={sekolah} maxLength={160} /></div>
                      <div className="field"><label htmlFor={`p-${b.id}`}>Penyusun</label><input id={`p-${b.id}`} name="penyusun" defaultValue={user.displayName} maxLength={120} /></div>
                      <div className="field"><label htmlFor={`m-${b.id}`}>Semester</label><select id={`m-${b.id}`} name="semester" defaultValue="1 (Ganjil)"><option>1 (Ganjil)</option><option>2 (Genap)</option></select></div>
                    </div>
                    <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                      <button className="btn btn-primary" type="submit" name="d" value="naskah">Naskah soal (Word)</button>
                      <button className="btn btn-secondary" type="submit" name="d" value="kisi-guru">Kisi-kisi guru</button>
                      <button className="btn btn-secondary" type="submit" name="d" value="kisi-siswa">Kisi-kisi siswa</button>
                      <button className="btn btn-secondary" type="submit" name="d" value="kunci">Kunci & pembahasan</button>
                    </div>
                  </form>
                </details>
              ))}
            </div>
          </section>
        ))}
      </main>
      <Footer />
    </>
  );
}
