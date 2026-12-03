import { NextResponse } from 'next/server';
import { bahanKelas } from '@/lib/administrasi/data';
import { DOKUMEN, namaBerkas, semuaZip } from '@/lib/administrasi/docx';
import { lkpdDoc, modulAjarDoc } from '@/lib/administrasi/modul';
import { readPaket } from '@/lib/modul/paket';
import { daftarHadirDoc, daftarNilaiDoc, gabung, readImpor, type Matriks } from '@/lib/administrasi/nilai';
import { nilaiRupa } from '@/lib/administrasi/nilai-data';
import { classRecords, classSessions } from '@/lib/lms/attendance-queries';
import { roster } from '@/lib/lms/queries';
import { kisiDoc, naskahDoc, readSoalSets, soalQti } from '@/lib/administrasi/soal';
import { jurnalDoc, TEMPLATE_KELAS } from '@/lib/administrasi/kelasdoc';
import { jurnalRombel, paketSupervisi } from '@/lib/administrasi/paket';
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
  const zipRes = (bytes: Uint8Array, name: string) => new NextResponse(bytes as unknown as BodyInit, { headers: { 'content-type': 'application/zip', 'content-disposition': disp(name), 'cache-control': 'no-store' } });
  const docRes = (bytes: Uint8Array, name: string) => new NextResponse(bytes as unknown as BodyInit, { headers: { 'content-type': DOCX, 'content-disposition': disp(name), 'cache-control': 'no-store' } });
  const ta = x.kelas.tahun_ajaran.replace('/', '-');
  if (d === 'semua' && url.searchParams.get('per') === 'rombel') {
    return zipRes(await semuaZip(x.bahan, true), `Perencanaan Seni Rupa ${x.kelas.tingkat} ${ta} per rombel.zip`);
  }
  if (d === 'semua' || d === 'supervisi') {
    // Satu tombol: semua dokumen (perencanaan, modul & LKPD, asesmen, jurnal, hadir, nilai, template kelas) + Daftar Isi.
    return zipRes(await paketSupervisi(db, id, x.kelas.owner_id, x.bahan), `Paket Administrasi Seni Rupa ${x.kelas.tingkat} ${ta}.zip`);
  }
  if (d === 'jurnal') {
    const rombel = url.searchParams.get('rombel') ?? '';
    if (!x.kelas.rombel.includes(rombel)) return new NextResponse('Rombel tidak dikenal', { status: 404 });
    const { data: row } = await db.from('teaching_assignments').select('kelas_lms').eq('id', id).maybeSingle();
    const cls = ((row?.kelas_lms ?? {}) as Record<string, string>)[rombel];
    const bb = { ...x.bahan, rombel };
    const j = await jurnalRombel(bb, cls);
    return docRes(await jurnalDoc(x.bahan, rombel, j.rows, j.dariAbsensi), namaBerkas('Jurnal Mengajar', bb));
  }
  if (d.startsWith('tpl-')) {
    const t = TEMPLATE_KELAS.find((z) => `tpl-${z.kode}` === d);
    if (!t) return new NextResponse('Template tidak dikenal', { status: 404 });
    const rombel = url.searchParams.get('rombel') ?? undefined;
    if (rombel && !x.kelas.rombel.includes(rombel)) return new NextResponse('Rombel tidak dikenal', { status: 404 });
    return docRes(await t.buat(x.bahan, rombel), `${t.nama}${rombel ? ` ${rombel}` : ''}.docx`);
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
  if (d === 'nilai' || d === 'hadir') {
    const rombel = url.searchParams.get('rombel') ?? '';
    if (!x.kelas.rombel.includes(rombel)) return new NextResponse('Rombel tidak dikenal', { status: 404 });
    const { data: row, error } = await db.from('teaching_assignments').select('kelas_lms,nilai_canvas').eq('id', id).maybeSingle();
    if (error) return new NextResponse('Nilai & presensi belum aktif: jalankan SQL migrasi 14 di Supabase.', { status: 503 });
    const cls = ((row?.kelas_lms ?? {}) as Record<string, string>)[rombel];
    const nama = `${d === 'nilai' ? 'Daftar Nilai' : 'Daftar Hadir'} Seni Rupa ${rombel} ${x.kelas.tahun_ajaran.replace('/', '-')}.docx`;
    if (d === 'hadir') {
      const [sessions, records, people] = cls ? await Promise.all([classSessions(cls), classRecords(cls), roster(cls)]) : [[], [], []];
      const bytes = await daftarHadirDoc(x.bahan, rombel, sessions, records, people);
      return new NextResponse(bytes as unknown as BodyInit, { headers: { 'content-type': DOCX, 'content-disposition': disp(nama), 'cache-control': 'no-store' } });
    }
    const parts: Matriks[] = []; const sumber: string[] = [];
    if (cls) { parts.push(await nilaiRupa(cls)); sumber.push('kelas RUPA (tugas & kuis)'); }
    const cv = readImpor(row?.nilai_canvas).find((z) => z.rombel === rombel);
    if (cv) { parts.push({ kolom: cv.kolom, siswa: cv.siswa }); sumber.push(`Canvas (${cv.nama_berkas})`); }
    const bytes = await daftarNilaiDoc(x.bahan, rombel, gabung(...parts), sumber);
    return new NextResponse(bytes as unknown as BodyInit, { headers: { 'content-type': DOCX, 'content-disposition': disp(nama), 'cache-control': 'no-store' } });
  }
  if (d === 'naskah' || d === 'kisi' || d === 'qti') {
    const { data: row, error } = await db.from('teaching_assignments').select('asesmen').eq('id', id).maybeSingle();
    if (error) return new NextResponse('Bank soal belum aktif: jalankan SQL migrasi 14 di Supabase.', { status: 503 });
    const set = readSoalSets(row?.asesmen).find((z) => z.id === url.searchParams.get('set'));
    if (!set) return new NextResponse('Set soal tidak ditemukan', { status: 404 });
    if (d === 'qti') {
      const bytes = await soalQti(id, set);
      return new NextResponse(bytes as unknown as BodyInit, { headers: { 'content-type': 'application/zip', 'content-disposition': disp(`QTI ${set.judul}.zip`.replace(/[\\/:*?"<>|]/g, '')), 'cache-control': 'no-store' } });
    }
    const bytes = d === 'naskah' ? await naskahDoc(x.bahan, set) : await kisiDoc(x.bahan, set, x.bahan.rencana?.tp ?? []);
    return new NextResponse(bytes as unknown as BodyInit, { headers: { 'content-type': DOCX, 'content-disposition': disp(namaBerkas(`${d === 'naskah' ? 'Naskah' : 'Kisi-kisi dan Kunci'} ${set.judul}`.slice(0, 100), x.bahan)), 'cache-control': 'no-store' } });
  }
  const doc = DOKUMEN.find((z) => z.kode === d);
  if (!doc) return new NextResponse('Dokumen tidak dikenal', { status: 404 });
  const bytes = await doc.buat(x.bahan);
  return new NextResponse(bytes as unknown as BodyInit, { headers: { 'content-type': DOCX, 'content-disposition': disp(namaBerkas(doc.nama, x.bahan)), 'cache-control': 'no-store' } });
}
