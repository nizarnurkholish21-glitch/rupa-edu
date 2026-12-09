import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { responsBerkas } from '@/lib/http/stream';
import { BabSoal } from '@/lib/banksoal/schema';
import { IDENTITAS_KOSONG, kisiGuruDoc, kisiSiswaDoc, kunciDoc, naskahDoc, type Identitas } from '@/lib/banksoal/docx';

export const maxDuration = 60;
const DOK = { naskah: ['Naskah Soal', naskahDoc], 'kisi-guru': ['Kisi-kisi Guru', kisiGuruDoc], 'kisi-siswa': ['Kisi-kisi Siswa', kisiSiswaDoc], kunci: ['Kunci dan Pembahasan', kunciDoc] } as const;

/** Unduh satu dokumen Word dari bank soal bab ini. RLS: hanya super admin, guru/admin sekolah, dan guru tamu aktif. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse('Tidak ditemukan', { status: 404 });
  const u = new URL(req.url);
  const d = (u.searchParams.get('d') ?? 'naskah') as keyof typeof DOK;
  if (!DOK[d]) return new NextResponse('Dokumen tidak dikenal', { status: 400 });
  const db = await createServerSupabase();
  const { data: row } = await db.from('bank_soal_bab').select('data').eq('id', id).maybeSingle();
  if (!row) return new NextResponse('Tidak ditemukan atau tidak berwenang', { status: 404 });
  const bab = BabSoal.safeParse(row.data);
  if (!bab.success) return new NextResponse('Data bab tidak valid. Hubungi pengelola.', { status: 422 });
  const q = (k: keyof Identitas, max = 120) => (u.searchParams.get(k) ?? '').trim().slice(0, max) || IDENTITAS_KOSONG[k];
  const ident: Identitas = { sekolah: q('sekolah', 160), penyusun: q('penyusun'), nip: q('nip', 40), semester: q('semester', 20), tahun: q('tahun', 20) };
  const [nama, buat] = DOK[d];
  const bytes = await buat(bab.data, ident);
  const file = `${nama} Seni Rupa Kelas ${bab.data.kelas} Bab ${bab.data.bab.nomor}.docx`.replace(/[\\/:*?"<>|]/g, '');
  return responsBerkas(bytes, { 'content-type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'content-disposition': `attachment; filename="${encodeURIComponent(file)}"; filename*=UTF-8''${encodeURIComponent(file)}` });
}
