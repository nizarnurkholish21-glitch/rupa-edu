import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { loadClass } from '@/lib/lms/load';
import { daftarSiswa } from '@/components/lms/DaftarSiswa';
import { CetakButton } from '@/components/legal/CetakButton';

export const metadata: Metadata = { title: 'Kartu kode siswa', robots: { index: false } };
export const dynamic = 'force-dynamic';

/** Kartu kode + PIN siswa, siap cetak, hanya untuk guru kelas/admin. Tanpa nama asli siswa. */
export default async function KartuKode({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { cls, isTeacher, role } = await loadClass(id);
  if (!isTeacher && role !== 'admin') notFound();
  const rows = (await daftarSiswa(id)).filter((r) => r.kode_login);
  return (
    <main id="konten" className="container" style={{ paddingTop: 24, paddingBottom: 24 }}>
      <div className="no-print stack" style={{ gap: 8, marginBottom: 16 }}>
        <p className="t-body-sm"><Link href={`/kelas/${id}?tab=anggota`}>← Kembali ke Anggota</Link></p>
        <h1 className="t-heading-2">Kartu kode siswa · {cls.name}</h1>
        <p className="t-body-sm muted">{rows.length} kartu, urut nomor absen. Gunting per kartu dan berikan langsung kepada siswa sesuai nomor absennya. Bila kartu hilang, buat PIN baru di tab Anggota lalu cetak ulang.</p>
        <p><CetakButton label="Cetak kartu" /></p>
      </div>
      {rows.length === 0 ? <p>Tidak ada kartu untuk dicetak.</p> : (
        <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
          {rows.map((r) => (
            <li key={r.id} style={{ border: '1.5px dashed var(--line-strong)', borderRadius: 12, padding: 14, breakInside: 'avoid' }}>
              <p className="t-body-sm" style={{ margin: 0 }}>RUPA EDU · {cls.name}</p>
              <p className="t-body-sm" style={{ margin: '6px 0 0' }}>Kode siswa</p>
              <p style={{ margin: 0, fontFamily: 'ui-monospace, monospace', fontSize: 22, fontWeight: 700, letterSpacing: 2 }}>{r.kode_login ?? r.nama}</p>
              <p className="t-body-sm" style={{ margin: '6px 0 0' }}>PIN</p>
              <p style={{ margin: '0 0 6px', fontFamily: 'ui-monospace, monospace', fontSize: 22, fontWeight: 700, letterSpacing: 4 }}>{r.pin ?? '—'}</p>
              <p className="t-body-sm" style={{ margin: 0 }}>Buka <strong>rupa-edu.vercel.app/masuk-siswa</strong>, tulis kode dan PIN. Simpan kartu ini; jangan berikan PIN kepada siapa pun.</p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
