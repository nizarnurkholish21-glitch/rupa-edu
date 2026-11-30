import { NextResponse } from 'next/server';
import { planDocx } from '@/lib/modul/docx';
import { Plan } from '@/lib/modul/types';
import { createServerSupabase } from '@/lib/supabase/server';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse('Tidak ditemukan', { status: 404 });
  const db = await createServerSupabase();
  const { data: row } = await db.from('lesson_plans').select('title,data').eq('id', id).maybeSingle();
  if (!row) return new NextResponse('Tidak ditemukan atau tidak berwenang', { status: 404 });
  const p = Plan.safeParse(row.data);
  if (!p.success) return new NextResponse('Data modul tidak valid', { status: 422 });
  const buf = await planDocx(p.data, String(row.title));
  const name = `modul-ajar-${String(row.title).replace(/[^A-Za-z0-9]+/g, '-').slice(0, 60)}.docx`;
  return new NextResponse(new Uint8Array(buf), { headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' } });
}
