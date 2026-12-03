import { NextResponse } from 'next/server';
import { bahanKelas } from '@/lib/administrasi/data';
import { DOKUMEN, namaBerkas, semuaZip } from '@/lib/administrasi/docx';
import { lkpdDoc, modulAjarDoc } from '@/lib/administrasi/modul';
import { readPaket } from '@/lib/modul/paket';
import { Plan } from '@/lib/modul/types';
import { createServerSupabase } from '@/lib/supabase/server';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const disp = (name: string) => `attachment; filename="${name.replace(/[^\x20-\x7e]/g, '')}"; filename*=UTF-8''${encodeURIComponent(name)}`;

/** Unduh dokumen perencanaan (pemilik Data Kelas atau admin sekolahnya; RLS). ?d=<kode>|semua, &per=rombel untuk satu set per rombel. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse('Tidak ditemukan', { status: 404 });
  const url = new URL(req.url);
  const d = url.searchParams.get('d') ?? 'semua';
  const db = await createServerSupabase();
  const x = await bahanKelas(db, id, true);
  if (!x) return new NextResponse('Tidak ditemukan atau tidak berwenang', { status: 404 });
  if (d === 'semua') {
    const per = url.searchParams.get('per') === 'rombel';
    const bytes = await semuaZip(x.bahan, per);
    const name = `Administrasi Seni Rupa ${x.kelas.tingkat} ${x.kelas.tahun_ajaran.replace('/', '-')}${per ? ' per rombel' : ''}.zip`;
    return new NextResponse(bytes as unknown as BodyInit, { headers: { 'content-type': 'application/zip', 'content-disposition': disp(name), 'cache-control': 'no-store' } });
  }
  if (d === 'modul' || d === 'lkpd') {
    // Modul ajar per bab milik guru (RLS: hanya pemilik), dicetak dengan kop & identitas Data Kelas ini.
    const planId = url.searchParams.get('plan') ?? '';
    if (!/^[0-9a-f-]{36}$/.test(planId)) return new NextResponse('Modul tidak ditemukan', { status: 404 });
    const { data: row } = await db.from('lesson_plans').select('title,data,paket').eq('id', planId).maybeSingle();
    if (!row) return new NextResponse('Modul tidak ditemukan atau tidak berwenang', { status: 404 });
    const plan = Plan.safeParse(row.data);
    if (!plan.success) return new NextResponse('Data modul tidak valid. Buka modul di Modul ajar per bab lalu simpan ulang.', { status: 422 });
    const src = { title: String(row.title), plan: plan.data, paket: readPaket(row.paket) };
    const bytes = d === 'modul' ? await modulAjarDoc(x.bahan, src) : await lkpdDoc(x.bahan, src);
    const nama = `${d === 'modul' ? 'Modul Ajar' : 'LKPD'} ${src.title}`.slice(0, 90);
    return new NextResponse(bytes as unknown as BodyInit, { headers: { 'content-type': DOCX, 'content-disposition': disp(namaBerkas(nama, x.bahan)), 'cache-control': 'no-store' } });
  }
  const doc = DOKUMEN.find((z) => z.kode === d);
  if (!doc) return new NextResponse('Dokumen tidak dikenal', { status: 404 });
  const bytes = await doc.buat(x.bahan);
  return new NextResponse(bytes as unknown as BodyInit, { headers: { 'content-type': DOCX, 'content-disposition': disp(namaBerkas(doc.nama, x.bahan)), 'cache-control': 'no-store' } });
}
