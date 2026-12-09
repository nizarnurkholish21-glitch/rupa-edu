import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { responsBerkas } from '@/lib/http/stream';
import { Lkpd } from '@/lib/lkpd/lkpd';
import { lkpdDoc } from '@/lib/lkpd/docx';

/** Formulir Pembuat LKPD dikirim ke sini (POST, sesi yang sama) dan dibalas berkas Word. */
export async function POST(req: Request) {
  const db = await createServerSupabase();
  const { data: boleh } = await db.rpc('boleh_perangkat');
  if (boleh !== true) return new NextResponse('Tidak berwenang', { status: 403 });
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(req.url).host) return new NextResponse('Asal permintaan tidak sah', { status: 403 });
  const fd = await req.formData();
  const p = Lkpd.safeParse(Object.fromEntries([...fd.entries()].map(([k, v]) => [k, typeof v === 'string' ? v : ''])));
  if (!p.success) return new NextResponse(`Isian belum lengkap: ${p.error.issues[0]?.message ?? ''}`, { status: 400 });
  const bytes = await lkpdDoc(p.data);
  const file = `${p.data.judul}.docx`.replace(/[\\/:*?"<>|]/g, '').slice(0, 120);
  return responsBerkas(bytes, { 'content-type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'content-disposition': `attachment; filename="lkpd.docx"; filename*=UTF-8''${encodeURIComponent(file)}` });
}
