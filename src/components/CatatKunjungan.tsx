'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { browserSupabase } from '@/lib/supabase/browser';
import { bagianDariJalur } from '@/lib/kunjungan/bagian';

/**
 * Hitungan pengunjung umum (yang tidak masuk): sekali per hari per bagian per peramban. Tanpa nama, tanpa alamat IP,
 * tanpa cookie pelacak; penanda "sudah dihitung" hanya di localStorage peramban ini.
 */
export function CatatKunjungan({ url, anonKey }: { url: string; anonKey: string }) {
  const path = usePathname();
  useEffect(() => {
    const hari = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
    const catat = (bagian: string) => {
      const k = `rupa-kunjungan-${hari}-${bagian}`;
      try { if (localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch { return; }
      void browserSupabase(url, anonKey).rpc('catat_kunjungan', { p_bagian: bagian }).then(() => undefined, () => undefined);
    };
    catat('semua');
    catat(bagianDariJalur(path ?? '/'));
  }, [path, url, anonKey]);
  return null;
}
