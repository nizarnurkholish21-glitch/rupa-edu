import type { Metadata } from 'next';
import Link from 'next/link';
import { HalamanPanduan } from '@/components/legal/Halaman';

export const metadata: Metadata = { title: 'Panduan', description: 'Panduan singkat RUPA EDU untuk guru, siswa, dan orang tua/wali.', alternates: { canonical: '/panduan' } };

export default function Panduan() {
  return (
    <HalamanPanduan judul="Panduan" jejak={false}>
      <h1 className="t-heading-1">Panduan</h1>
      <p>Panduan singkat untuk uji coba RUPA EDU di kelas.</p>
      <ul className="grid-3" style={{ listStyle: 'none', padding: 0 }}>
        <li className="card"><h2 className="t-title"><Link href="/panduan/guru">Untuk guru</Link></h2><p className="t-body-sm muted">Membuat kelas, tugas, absensi, penilaian, kode wali, dan kurasi karya.</p></li>
        <li className="card"><h2 className="t-title"><Link href="/panduan/siswa">Untuk siswa</Link></h2><p className="t-body-sm muted">Bergabung ke kelas, absen, mengumpulkan karya, dan bermain di Arena.</p></li>
        <li className="card"><h2 className="t-title"><Link href="/panduan/persetujuan-wali">Formulir persetujuan wali</Link></h2><p className="t-body-sm muted">Lembar siap cetak untuk ditandatangani orang tua/wali sebelum siswa ikut.</p></li>
      </ul>
      <p className="t-body-sm">Baca juga <Link href="/privasi">kebijakan privasi</Link>.</p>
    </HalamanPanduan>
  );
}
