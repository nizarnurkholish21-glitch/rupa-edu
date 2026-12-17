'use server';
// Soal Main Bersama dari Bank Soal: hanya guru yang berhak (RLS bank_soal_bab), hanya butir pilihan ganda.
import { z } from 'zod';
import { createServerSupabase } from '@/lib/supabase/server';
import type { SoalMain } from '@/lib/artlab/bersama';

export interface SoalBab extends SoalMain { stimulus: string; gambar: string[] }

export async function soalDariBab(id: string): Promise<{ soal?: SoalBab[]; error?: string }> {
  if (!z.string().uuid().safeParse(id).success) return { error: 'Bab tidak valid.' };
  const db = await createServerSupabase();
  const { data } = await db.from('bank_soal_bab').select('data').eq('id', id).maybeSingle();
  if (!data) return { error: 'Bab tidak ditemukan atau Anda belum punya akses Bank Soal.' };
  const butir = ((data.data as { soal?: unknown[] }).soal ?? []) as {
    bentuk: string; pertanyaan: string; opsi?: string[]; kunci?: number; pembahasan: string; stimulus?: { teks?: string; gambar?: { svg: string }[] };
  }[];
  const soal = butir.filter((b) => b.bentuk === 'pg' && Array.isArray(b.opsi) && typeof b.kunci === 'number').map((b) => ({
    q: b.pertanyaan, opsi: b.opsi!, jawab: b.kunci!, bahas: b.pembahasan,
    stimulus: (b.stimulus?.teks ?? '').slice(0, 900), gambar: (b.stimulus?.gambar ?? []).map((g) => g.svg).slice(0, 2),
  }));
  return soal.length ? { soal } : { error: 'Bab ini belum punya soal pilihan ganda.' };
}
