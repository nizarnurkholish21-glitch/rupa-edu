'use client';
// Klien Supabase di browser, hanya untuk unggah foto karya ke Storage (dibatasi RLS storage.objects).
// URL dan anon key (publik) diterima dari server sebagai props; tidak ada kunci rahasia di sini.
import { createBrowserClient } from '@supabase/ssr';

let client: ReturnType<typeof createBrowserClient> | null = null;
export function browserSupabase(url: string, anonKey: string) {
  client ??= createBrowserClient(url, anonKey);
  return client;
}
