import { NextResponse } from 'next/server';
import { courseExport, qtiZip } from '@/lib/modul/canvas';
import { readPaket } from '@/lib/modul/paket';
import { Plan } from '@/lib/modul/types';
import { createServerSupabase } from '@/lib/supabase/server';

/** Unduh berkas impor Canvas dari paket Claude: ?f=imscc (modul utuh) atau ?f=qti (kuis saja). Hanya pemilik/pengawas modul (RLS). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse('Tidak ditemukan', { status: 404 });
  const url = new URL(req.url);
  const f = url.searchParams.get('f') === 'qti' ? 'qti' : 'imscc';
  const db = await createServerSupabase();
  const { data: row } = await db.from('lesson_plans').select('title,data,paket,applied').eq('id', id).maybeSingle();
  if (!row) return new NextResponse('Tidak ditemukan atau tidak berwenang', { status: 404 });
  const plan = Plan.safeParse(row.data), pk = readPaket(row.paket);
  if (!plan.success || !pk) return new NextResponse('Tempel paket dari Claude terlebih dahulu', { status: 422 });
  const bab = (plan.data.sumber.bab || String(row.title)).slice(0, 120);
  const applied = row.applied as { class_id?: string; kuis?: Record<string, { posttest?: string }> } | null;
  const ke = Number(url.searchParams.get('ke')), kind = url.searchParams.get('k');
  const only = Number.isInteger(ke) && ke >= 1 && (kind === 'pretest' || kind === 'posttest') ? { ke, kind } as const : undefined;
  if (only && !pk.pertemuan.find((m) => m.ke === only.ke)?.[only.kind].length) return new NextResponse('Kuis ini tidak punya soal', { status: 404 });
  const bytes = f === 'qti' ? await qtiZip(id, pk, bab, only) : await courseExport(pk, {
    planKey: id, babTitle: bab,
    slideUrl: (ke) => `${url.origin}/guru/modul/${id}/slide/${ke}`,
    rupaKuisUrl: (ke) => (applied?.class_id && applied.kuis?.[String(ke)]?.posttest ? `${url.origin}/kelas/${applied.class_id}/kuis/${applied.kuis[String(ke)]!.posttest}` : null),
  });
  const name = `${f === 'qti' ? (only ? `${only.kind}-P${only.ke}` : 'kuis') : 'modul'}-${bab.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'rupa'}.${f === 'qti' ? 'zip' : 'imscc'}`;
  return new NextResponse(bytes as unknown as BodyInit, { headers: { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' } });
}
