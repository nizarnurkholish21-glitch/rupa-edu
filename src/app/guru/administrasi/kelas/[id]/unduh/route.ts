import { NextResponse } from 'next/server';
import { bahanKelas } from '@/lib/administrasi/data';
import { DOKUMEN, namaBerkas, semuaZip } from '@/lib/administrasi/docx';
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
  const doc = DOKUMEN.find((z) => z.kode === d);
  if (!doc) return new NextResponse('Dokumen tidak dikenal', { status: 404 });
  const bytes = await doc.buat(x.bahan);
  return new NextResponse(bytes as unknown as BodyInit, { headers: { 'content-type': DOCX, 'content-disposition': disp(namaBerkas(doc.nama, x.bahan)), 'cache-control': 'no-store' } });
}
