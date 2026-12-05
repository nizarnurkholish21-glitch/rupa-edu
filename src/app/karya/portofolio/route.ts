import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { karyaUntukPortofolio } from '@/lib/portofolio/ambil';
import { buatPortofolioPdf, namaBerkas } from '@/lib/portofolio/pdf';
import { formatDate } from '@/lib/lms/format';

export const maxDuration = 60;

/** Siswa (atau siapa pun) mengunduh portofolio PDF dari karyanya sendiri di Jejak Karya. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL('/masuk?lanjut=/karya', process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'));
  const karya = await karyaUntukPortofolio(user.id);
  const pdf = await buatPortofolioPdf({ nama: user.displayName, dibuat: formatDate(new Date().toISOString()), karya });
  return new NextResponse(Buffer.from(pdf), { headers: { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="portofolio-${namaBerkas(user.displayName)}.pdf"`, 'cache-control': 'no-store' } });
}
