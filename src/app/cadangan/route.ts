import { NextResponse } from 'next/server';
import JSZip from 'jszip';
import { getCurrentUser } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { responsBerkas } from '@/lib/http/stream';
import { BACA_SAYA, TABEL_CADANGAN } from '@/lib/cadangan/tabel';

export const maxDuration = 60;

/** Cadangan manual (paket Supabase gratis tanpa backup otomatis): semua baris yang boleh dilihat pengguna ini, lewat RLS. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse('Silakan masuk terlebih dahulu.', { status: 401 });
  if (!user.memberships.some((m) => ['teacher', 'school_admin', 'super_admin'].includes(m.role))) return new NextResponse('Cadangan hanya untuk guru dan admin.', { status: 403 });
  const db = await createServerSupabase();
  const zip = new JSZip();
  const ringkas: string[] = [];
  for (const t of TABEL_CADANGAN) {
    const rows: unknown[] = [];
    for (let dari = 0; ; dari += 1000) {
      const { data, error } = await db.from(t).select('*').range(dari, dari + 999);
      if (error) { ringkas.push(`${t}: tidak terbaca (${error.message})`); break; }
      rows.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    zip.file(`${t}.json`, JSON.stringify(rows, null, 1));
    ringkas.push(`${t}: ${rows.length} baris`);
  }
  const waktu = new Date().toISOString();
  zip.file('BACA-SAYA.txt', `${BACA_SAYA}\nDibuat: ${waktu}\nOleh: ${user.displayName}\n\n${ringkas.join('\n')}\n`);
  const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  await db.rpc('log_event', { p_action: 'cadangan.unduh', p_school: null, p_target_table: 'cadangan', p_target_id: waktu, p_meta: {} }).then(() => undefined, () => undefined);
  return responsBerkas(bytes, { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="cadangan-rupa-edu-${waktu.slice(0, 10)}.zip"` });
}
