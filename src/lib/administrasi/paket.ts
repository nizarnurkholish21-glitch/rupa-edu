import 'server-only';
import JSZip from 'jszip';
import type { SupabaseClient } from '@supabase/supabase-js';
import { DOKUMEN, namaBerkas, type Bahan } from './docx';
import { barisJurnal, daftarIsiDoc, jurnalDoc, TEMPLATE_KELAS, type IsiPaket } from './kelasdoc';
import { lkpdDoc, modulAjarDoc } from './modul';
import { daftarHadirDoc, daftarNilaiDoc, gabung, readImpor, type Matriks } from './nilai';
import { nilaiRupa } from './nilai-data';
import { kisiDoc, naskahDoc, readSoalSets } from './soal';
import { classRecords, classSessions } from '../lms/attendance-queries';
import { roster } from '../lms/queries';
import { readPaket } from '../modul/paket';
import { Plan } from '../modul/types';
import { modulCocokKelas } from './rapikan';

const bersih = (s: string) => s.replace(/[\\/:*?"<>|()]/g, '').replace(/\s+/g, ' ').trim();

/** Jurnal mengajar satu rombel: dari absensi kelas RUPA bila tertaut, selain itu kerangka per minggu efektif. */
export async function jurnalRombel(b: Bahan, kelasLms: string | undefined) {
  const [sessions, records] = kelasLms ? await Promise.all([classSessions(kelasLms), classRecords(kelasLms)]) : [[], []];
  return { rows: barisJurnal(b, sessions, records), dariAbsensi: sessions.length > 0 };
}

/**
 * Paket supervisi: semua dokumen dalam satu ZIP berfolder bernomor, diawali Daftar Isi.
 * Hanya data yang bisa dibaca pengguna ini (RLS). Dokumen yang datanya belum ada tetap dibuat dengan penanda "(belum ...)".
 */
export async function paketSupervisi(db: SupabaseClient, assignmentId: string, ownerId: string, b: Bahan): Promise<Uint8Array> {
  const zip = new JSZip();
  const isi: IsiPaket[] = [];
  const catatan: string[] = [];
  const tambah = (folder: string, berkas: string, data: Uint8Array, keterangan: string) => { zip.folder(folder)!.file(berkas, data); isi.push({ folder, berkas, keterangan }); };

  const F1 = '01 Perencanaan';
  for (const d of DOKUMEN) tambah(F1, namaBerkas(d.nama, b), await d.buat(b), d.nama);
  if (!b.cp) catatan.push('CP resmi belum dimuat untuk fase ini.');
  if (!b.kalender) catatan.push('Kalender akademik belum dikonfirmasi admin; minggu efektif, Prota, Promes, dan jurnal belum terisi tanggal.');
  if (!b.rencana?.tp.length) catatan.push('TP dan ATP belum disusun.');

  const F2 = '02 Modul Ajar dan LKPD';
  const { data: plans } = await db.from('lesson_plans').select('id,title,data,paket').eq('owner_id', ownerId).order('updated_at');
  let nModul = 0;
  for (const row of plans ?? []) {
    const plan = Plan.safeParse(row.data);
    if (!plan.success || !modulCocokKelas(plan.data.identitas.kelas, b.kelas.tingkat)) continue;
    const src = { title: String(row.title), plan: plan.data, paket: readPaket(row.paket) };
    const t = bersih(src.title).slice(0, 70);
    tambah(F2, namaBerkas(`Modul Ajar ${t}`, b), await modulAjarDoc(b, src), `Modul ajar: ${src.title}`);
    tambah(F2, namaBerkas(`LKPD ${t}`, b), await lkpdDoc(b, src), `LKPD: ${src.title}`);
    nModul += 1;
  }
  if (!nModul) catatan.push('Belum ada modul ajar per bab yang tersimpan.');

  const { data: ta, error: taErr } = await db.from('teaching_assignments').select('asesmen,kelas_lms,nilai_canvas').eq('id', assignmentId).maybeSingle();
  const lanjut = !taErr;
  if (!lanjut) catatan.push('Bank soal, nilai, dan presensi belum aktif: jalankan SQL migrasi 14.');

  const F3 = '03 Asesmen';
  const sets = lanjut ? readSoalSets(ta?.asesmen) : [];
  for (const s of sets) {
    const t = bersih(s.judul).slice(0, 80);
    tambah(F3, namaBerkas(`Naskah ${t}`, b), await naskahDoc(b, s), `Naskah soal (tanpa kunci): ${s.judul}`);
    tambah(F3, namaBerkas(`Kisi-kisi dan Kunci ${t}`, b), await kisiDoc(b, s, b.rencana?.tp ?? []), `Kisi-kisi, kunci, pedoman: ${s.judul}`);
  }
  if (lanjut && !sets.length) catatan.push('Belum ada set soal (harian/sumatif/STS/SAS).');

  const F4 = '04 Pelaksanaan dan Penilaian';
  const kelasLms = (lanjut ? (ta?.kelas_lms ?? {}) : {}) as Record<string, string>;
  const impor = lanjut ? readImpor(ta?.nilai_canvas) : [];
  for (const rombel of b.kelas.rombel) {
    const bb = { ...b, rombel };
    const cls = kelasLms[rombel];
    const j = await jurnalRombel(bb, cls);
    tambah(F4, namaBerkas('Jurnal Mengajar', bb), await jurnalDoc(b, rombel, j.rows, j.dariAbsensi), `Jurnal mengajar ${rombel}${j.dariAbsensi ? ' (dari absensi)' : ' (kerangka per minggu)'}`);
    const [sessions, records, people] = cls ? await Promise.all([classSessions(cls), classRecords(cls), roster(cls)]) : [[], [], []];
    tambah(F4, namaBerkas('Daftar Hadir', bb), await daftarHadirDoc(b, rombel, sessions, records, people), `Daftar hadir ${rombel}`);
    const parts: Matriks[] = []; const sumber: string[] = [];
    if (cls) { parts.push(await nilaiRupa(cls)); sumber.push('kelas RUPA (tugas & kuis)'); }
    const cv = impor.find((z) => z.rombel === rombel);
    if (cv) { parts.push({ kolom: cv.kolom, siswa: cv.siswa }); sumber.push(`Canvas (${cv.nama_berkas})`); }
    tambah(F4, namaBerkas('Daftar Nilai', bb), await daftarNilaiDoc(b, rombel, gabung(...parts), sumber), `Daftar nilai ${rombel}`);
    if (!cls) catatan.push(`Rombel ${rombel} belum ditautkan ke kelas RUPA; jurnal berupa kerangka dan daftar hadir kosong.`);
  }

  const F5 = '05 Administrasi Kelas';
  for (const t of TEMPLATE_KELAS) tambah(F5, `${t.nama}.docx`, await t.buat(b), `${t.nama} (template kosong)`);

  zip.file('00 Daftar Isi.docx', await daftarIsiDoc(b, isi, catatan));
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
