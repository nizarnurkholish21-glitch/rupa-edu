import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { SlideDeck } from '@/components/modul/SlideDeck';
import { getCurrentUser } from '@/lib/auth';
import { readPaket } from '@/lib/modul/paket';
import { Plan } from '@/lib/modul/types';
import { createServerSupabase } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Slide interaktif', robots: { index: false } };

/** Khusus guru: modul ajar hanya terbaca pemiliknya, admin sekolahnya, dan super admin (RLS). Murid dan wali mendapat 404. */
export default async function Slide({ params }: { params: Promise<{ id: string; ke: string }> }) {
  const { id, ke } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/masuk?lanjut=${encodeURIComponent(`/guru/modul/${id}/slide/${ke}`)}`);
  if (!/^[0-9a-f-]{36}$/.test(id) || !/^[1-8]$/.test(ke)) notFound();
  const db = await createServerSupabase();
  const { data: row } = await db.from('lesson_plans').select('id,data,paket').eq('id', id).maybeSingle();
  if (!row) notFound();
  const plan = Plan.safeParse(row.data), pk = readPaket(row.paket);
  const m = pk?.pertemuan.find((x) => x.ke === Number(ke));
  if (!plan.success || !m) notFound();
  return (
    <main id="konten">
      <SlideDeck m={m} bab={plan.data.sumber.bab} kelas={plan.data.identitas.kelas} backHref={`/guru/modul/${id}/claude`} total={plan.data.pertemuan.length} />
    </main>
  );
}
