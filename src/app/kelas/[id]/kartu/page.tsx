import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { loadClass } from '@/lib/lms/load';
import { prettyKodeSiswa } from '@/lib/lms/format';
import { daftarSiswa } from '@/components/lms/DaftarSiswa';
import { CetakButton } from '@/components/legal/CetakButton';

export const metadata: Metadata = { title: 'Kartu kode siswa', robots: { index: false } };
export const dynamic = 'force-dynamic';

/** Kartu kode pribadi siswa, siap cetak (10 per halaman A4), hanya untuk guru kelas/admin. Kartu siswa yang sudah bergabung tidak dicetak. */
export default async function KartuKode({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { cls, isTeacher, role } = await loadClass(id);
  if (!isTeacher && role !== 'admin') notFound();
  const rows = (await daftarSiswa(id)).filter((r) => !r.claimed_by);
  return (
    <main id="konten" className="container" style={{ paddingTop: 24, paddingBottom: 24 }}>
      <div className="no-print stack" style={{ gap: 8, marginBottom: 16 }}>
        <p className="t-body-sm"><Link href={`/kelas/${id}?tab=anggota`}>← Kembali ke Anggota</Link></p>
        <h1 className="t-heading-2">Kartu kode siswa · {cls.name}</h1>
        <p className="t-body-sm muted">{rows.length} kartu (siswa yang belum bergabung). Gunting per kartu dan berikan langsung kepada siswa yang namanya tertera. Kode bersifat pribadi; bila hilang, buat kode baru di tab Anggota.</p>
        <p><CetakButton label="Cetak kartu" /></p>
      </div>
      {rows.length === 0 ? <p>Tidak ada kartu untuk dicetak.</p> : (
        <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
          {rows.map((r) => (
            <li key={r.id} style={{ border: '1.5px dashed var(--line-strong)', borderRadius: 12, padding: 14, breakInside: 'avoid' }}>
              <p className="t-body-sm" style={{ margin: 0 }}>RUPA EDU · {cls.name}</p>
              <p className="t-title" style={{ margin: '4px 0' }}>{r.nama}{r.rombel ? ` · ${r.rombel}` : ''}</p>
              <p style={{ margin: '6px 0', fontFamily: 'ui-monospace, monospace', fontSize: 22, fontWeight: 700, letterSpacing: 2 }}>{prettyKodeSiswa(r.kode)}</p>
              <p className="t-body-sm" style={{ margin: 0 }}>1. Buka <strong>rupa-edu.vercel.app/daftar</strong> 2. Isi surel dan kata sandimu 3. Masukkan kode di atas. Jangan berikan kode ini kepada orang lain.</p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
