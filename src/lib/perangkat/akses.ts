import 'server-only';
import { createServerSupabase } from '@/lib/supabase/server';

/** Super admin, guru/admin sekolah, atau guru tamu aktif boleh memakai Bank Soal dan Pembuat LKPD (diputuskan database). */
export async function bolehPerangkat(): Promise<boolean> {
  const db = await createServerSupabase();
  const { data } = await db.rpc('boleh_perangkat');
  return data === true;
}

export async function statusGuruTamu(): Promise<{ sekolah: string; jenjang: string; aktif: boolean } | null> {
  const db = await createServerSupabase();
  const { data } = await db.from('guru_tamu').select('sekolah,jenjang,aktif').maybeSingle();
  return (data as { sekolah: string; jenjang: string; aktif: boolean } | null) ?? null;
}
