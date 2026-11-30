import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';

/** Tandai dibaca lalu arahkan ke tautannya (hanya jalur internal yang tersimpan di database). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await createServerSupabase();
  const { data } = /^\d{1,18}$/.test(id) ? await db.from('notifications').select('link').eq('id', id).maybeSingle() : { data: null };
  if (!data) return NextResponse.redirect(new URL('/notifikasi', req.url));
  await db.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id).is('read_at', null);
  const link = String(data.link);
  return NextResponse.redirect(new URL(link.startsWith('/') && !link.startsWith('//') ? link : '/notifikasi', req.url));
}
