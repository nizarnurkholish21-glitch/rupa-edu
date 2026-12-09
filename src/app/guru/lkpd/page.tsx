import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { getCurrentUser } from '@/lib/auth';
import { supabaseConfig } from '@/lib/config';
import { createServerSupabase } from '@/lib/supabase/server';
import { bolehPerangkat, statusGuruTamu } from '@/lib/perangkat/akses';
import { BabSoal } from '@/lib/banksoal/schema';
import { templateLkpd } from '@/lib/lkpd/lkpd';

export const metadata: Metadata = { title: 'Pembuat LKPD', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function LkpdPage({ searchParams }: { searchParams: Promise<{ bab?: string }> }) {
  if (!supabaseConfig()) notFound();
  const user = await getCurrentUser();
  if (!user) redirect('/masuk?lanjut=/guru/lkpd');
  if (!(await bolehPerangkat())) redirect('/guru/bank-soal');
  const { bab } = await searchParams;
  const db = await createServerSupabase();
  const [{ data: babs }, tamu] = await Promise.all([db.from('bank_soal_bab').select('id,kelas,bab_nomor,bab_judul').order('kelas').order('bab_nomor'), statusGuruTamu()]);
  let t = { judul: 'LKPD Seni Rupa', bab: '', sumber: '', tujuan: '', petunjuk: 'Baca seluruh petunjuk sebelum mulai.\nGunakan alat dan bahan dengan aman.', langkah: '', kolom: 'No | Objek yang diamati | Temuan | Catatan', refleksi: 'Apa hal baru yang kamu pelajari?\nApa yang ingin kamu perbaiki?', rubrik: 'Ketepatan konsep\nKreativitas\nKerapian dan keselamatan kerja' };
  let kelas = '';
  if (bab && /^[0-9a-f-]{36}$/.test(bab)) {
    const { data: row } = await db.from('bank_soal_bab').select('data').eq('id', bab).maybeSingle();
    const d = row ? BabSoal.safeParse(row.data) : null;
    if (d?.success) {
      kelas = String(d.data.kelas);
      t = templateLkpd({ kelas: d.data.kelas, jenjang: d.data.jenjang, babNomor: d.data.bab.nomor, babJudul: d.data.bab.judul, tp: d.data.tp.map((x) => x.teks), materi: [...new Set(d.data.soal.map((s) => s.materi))], sumber: `${d.data.buku.judul} (${d.data.buku.penerbit}, ${d.data.buku.tahun}), hlm. ${d.data.bab.halaman.join('–')}` });
    }
  }
  const sekolah = tamu?.sekolah ?? user.memberships.find((m) => m.school_name)?.school_name ?? '';
  const F = ({ id, label, children, hint }: { id: string; label: string; children: React.ReactNode; hint?: string }) => <div className="field"><label htmlFor={id}>{label}</label>{children}{hint ? <span className="hint">{hint}</span> : null}</div>;
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48, paddingBottom: 48, maxWidth: 860 }}>
        <p className="t-body-sm"><Link href="/guru/bank-soal">Bank Soal</Link> / Pembuat LKPD</p>
        <h1 className="t-heading-1" style={{ marginTop: 8 }}>Pembuat LKPD</h1>
        <p className="muted" style={{ marginTop: 8 }}>Pilih bab untuk memakai template RUPA (tujuan dari TP bab), lalu sesuaikan semua isinya. Hasilnya berkas Word.</p>
        <form method="get" className="row" style={{ gap: 8, marginTop: 16, alignItems: 'flex-end' }}>
          <div className="field"><label htmlFor="bab">Template dari bab</label>
            <select id="bab" name="bab" defaultValue={bab ?? ''}><option value="">Template umum</option>{(babs ?? []).map((b) => <option key={b.id as string} value={b.id as string}>Kelas {b.kelas as number} · Bab {b.bab_nomor as string} {b.bab_judul as string}</option>)}</select></div>
          <button className="btn btn-secondary" type="submit">Pakai template</button>
        </form>
        <form method="post" action="/guru/lkpd/unduh" className="stack card" style={{ gap: 12, marginTop: 24 }} key={bab ?? 'umum'}>
          <h2 className="t-heading-2">A. Identitas</h2>
          <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
            <F id="sekolah" label="Satuan pendidikan"><input id="sekolah" name="sekolah" defaultValue={sekolah} maxLength={160} /></F>
            <F id="guru" label="Guru"><input id="guru" name="guru" defaultValue={user.displayName} maxLength={120} /></F>
            <F id="kelas" label="Kelas"><input id="kelas" name="kelas" defaultValue={kelas} maxLength={40} /></F>
            <F id="semester" label="Semester"><input id="semester" name="semester" maxLength={20} /></F>
            <F id="tahun" label="Tahun ajaran"><input id="tahun" name="tahun" defaultValue="2026/2027" maxLength={20} /></F>
            <F id="alokasi" label="Alokasi waktu"><input id="alokasi" name="alokasi" placeholder="mis. 2 × 35 menit" maxLength={60} /></F>
          </div>
          <F id="judul" label="Judul LKPD"><input id="judul" name="judul" defaultValue={t.judul} required maxLength={160} /></F>
          <F id="babteks" label="Bab / materi"><input id="babteks" name="bab" defaultValue={t.bab} maxLength={200} /></F>
          <F id="tujuan" label="B. Tujuan pembelajaran (satu per baris)"><textarea id="tujuan" name="tujuan" rows={3} defaultValue={t.tujuan} /></F>
          <F id="petunjuk" label="C. Petunjuk (satu per baris)"><textarea id="petunjuk" name="petunjuk" rows={4} defaultValue={t.petunjuk} /></F>
          <F id="langkah" label="D. Langkah kegiatan (satu per baris)"><textarea id="langkah" name="langkah" rows={6} defaultValue={t.langkah} /></F>
          <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
            <F id="kolom" label="E. Kolom tabel pengamatan" hint="Pisahkan dengan |, maks. 6 kolom."><input id="kolom" name="kolom" defaultValue={t.kolom} maxLength={400} style={{ minWidth: 420 }} /></F>
            <F id="baris" label="Jumlah baris"><input id="baris" name="baris" type="number" min={1} max={15} defaultValue={5} /></F>
          </div>
          <F id="refleksi" label="F. Pertanyaan refleksi (satu per baris)"><textarea id="refleksi" name="refleksi" rows={3} defaultValue={t.refleksi} /></F>
          <F id="rubrik" label="G. Kriteria rubrik (satu per baris)" hint="Tingkat: Perlu bimbingan · Cukup · Baik · Sangat baik."><textarea id="rubrik" name="rubrik" rows={4} defaultValue={t.rubrik} /></F>
          <input type="hidden" name="sumber" value={t.sumber} />
          <div><button className="btn btn-primary" type="submit">Unduh LKPD (Word)</button></div>
        </form>
      </main>
      <Footer />
    </>
  );
}
