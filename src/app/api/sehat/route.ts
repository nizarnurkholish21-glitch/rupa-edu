import { NextResponse } from 'next/server';
import { supabaseConfig } from '@/lib/config';
import { createServerSupabase } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** Cek kesehatan ringan; dipanggil terjadwal agar proyek Supabase gratis tidak dijeda karena tidak aktif. */
export async function GET() {
  if (!supabaseConfig()) return NextResponse.json({ ok: false, db: 'belum dikonfigurasi' }, { status: 503 });
  const db = await createServerSupabase();
  const { error } = await db.from('public_items').select('slug', { head: true, count: 'exact' }).eq('published', true);
  return NextResponse.json({ ok: !error, db: error ? 'gagal' : 'ok' }, { status: error ? 503 : 200, headers: { 'cache-control': 'no-store' } });
}
