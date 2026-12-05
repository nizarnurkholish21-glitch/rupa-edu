import { NextResponse } from 'next/server';
import JSZip from 'jszip';
import { getClass, roster } from '@/lib/lms/queries';
import { formatDate } from '@/lib/lms/format';
import { createServerSupabase } from '@/lib/supabase/server';
import { karyaUntukPortofolio } from '@/lib/portofolio/ambil';
import { buatPortofolioPdf, namaBerkas } from '@/lib/portofolio/pdf';

export const maxDuration = 60;

/** Guru kelas/admin sekolah: satu .zip berisi PDF portofolio tiap siswa kelas ini (maks. 3 foto per karya agar ringkas). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse('Tidak ditemukan', { status: 404 });
  const db = await createServerSupabase();
  const { data: ok } = await db.rpc('manages_class', { p_class: id });
  if (!ok) return new NextResponse('Tidak berwenang', { status: 403 });
  const [cls, people] = await Promise.all([getClass(id), roster(id)]);
  const kelas = cls?.name ?? 'Kelas';
  const dibuat = formatDate(new Date().toISOString());
  const zip = new JSZip();
  const dipakai = new Set<string>();
  for (const p of people) {
    const karya = await karyaUntukPortofolio(p.student_id, 3);
    let nama = `portofolio-${namaBerkas(p.display_name)}`;
    for (let n = 2; dipakai.has(nama); n++) nama = `portofolio-${namaBerkas(p.display_name)}-${n}`;
    dipakai.add(nama);
    zip.file(`${nama}.pdf`, await buatPortofolioPdf({ nama: p.display_name, kelas, dibuat, karya }));
  }
  if (!people.length) zip.file('BACA-SAYA.txt', 'Belum ada siswa yang bergabung di kelas ini.');
  const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'STORE' });
  return new NextResponse(new Uint8Array(buf), { headers: { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="portofolio-${namaBerkas(kelas)}.zip"`, 'cache-control': 'no-store' } });
}
