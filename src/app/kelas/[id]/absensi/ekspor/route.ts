import { NextResponse } from 'next/server';
import { attendanceCsv } from '@/lib/lms/attendance';
import { classRecords, classSessions } from '@/lib/lms/attendance-queries';
import { getClass, roster } from '@/lib/lms/queries';
import { formatDate } from '@/lib/lms/format';
import { createServerSupabase } from '@/lib/supabase/server';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse('Tidak ditemukan', { status: 404 });
  const db = await createServerSupabase();
  const { data: ok } = await db.rpc('manages_class', { p_class: id });
  if (!ok) return new NextResponse('Tidak berwenang', { status: 403 });
  const [cls, sessions, records, people] = await Promise.all([getClass(id), classSessions(id), classRecords(id), roster(id)]);
  const csv = attendanceCsv(sessions, records, people, (iso) => formatDate(iso));
  const name = `absensi-${(cls?.name ?? 'kelas').replace(/[^A-Za-z0-9-]+/g, '-')}.csv`;
  return new NextResponse(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' } });
}
