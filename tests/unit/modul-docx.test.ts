import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { XMLValidator } from 'fast-xml-parser';
import { generatePlan } from '../../src/lib/modul/generate';
import { parsePaket } from '../../src/lib/modul/paket';
import { lkpdDoc, modulAjarDoc } from '../../src/lib/administrasi/modul';
import type { Bahan } from '../../src/lib/administrasi/docx';

const plan = generatePlan({ buku: 'Seni Rupa SMA Kelas X', bab: 'Menggambar Bentuk', halaman: '1–20', penerbit: 'Kemendikbudristek', tahun: '2021', karya: 'gambar', fase: 'E', kelas: 'X', semester: '1', mapel: 'Seni Rupa', sekolah: 'SMA Uji', penyusun: 'Guru', jp: 2, menit: 45, tahunAjaran: '2026/2027', pertemuan: 4, subbab: ['Pengertian', 'Teknik'] });
const bahan: Bahan = {
  kop: { nama: 'SMA Uji Nusantara', yayasan: 'Yayasan Uji', kota: 'Bandung', kepala_nama: 'Kepala Uji', kepala_nip: '123', logo: null },
  kelas: { tahun_ajaran: '2026/2027', fase: 'E', tingkat: 'X', rombel: ['X-1'], jp_per_minggu: 2, menit_per_jp: 45, guru_nama: 'Guru Uji', guru_nip: null },
  cp: null, rencana: null, kalender: null, tanggal: '2026-07-13',
};
const pk = parsePaket('```json\n' + JSON.stringify({ rupa_paket: 1, pertemuan: [{
  ke: 1, judul: 'Garis & bentuk <dasar>', tujuan: ['Murid mampu menggambar bentuk dasar.'],
  doa_pembuka: { judul: 'Doa belajar', arab: 'رَبِّ زِدْنِي عِلْمًا', latin: "Rabbi zidni 'ilma", arti: 'Ya Tuhanku, tambahkanlah ilmuku.', sumber: 'QS. Taha [20]:114' },
  aktivitas: { langkah: [{ nama: 'Pemanasan garis', menit: 10 }], alat: ['Pensil 2B'] },
  instruksi: ['Gambar tiga kubus.', 'Arsir sisi gelap.'],
  pretest: [{ jenis: 'pilihan_ganda', soal: 'Bentuk dasar kubus adalah …', pilihan: ['Segi empat', 'Lingkaran'], kunci: 'A', pembahasan: 'Sisi kubus persegi.' }],
}] }) + '\n```');
if ('error' in pk) throw new Error(pk.error);
const xml = async (u8: Uint8Array) => (await JSZip.loadAsync(u8)).file('word/document.xml')!.async('string');

describe('Modul Ajar & LKPD (Word)', () => {
  it('modul ajar: kop, bagian RPM, isi paket (doa Arab, langkah, alat, soal + kunci), XML valid', async () => {
    const x = await xml(await modulAjarDoc(bahan, { title: 'Menggambar Bentuk', plan, paket: pk.ok }));
    expect(XMLValidator.validate(x)).toBe(true);
    for (const t of ['SMA UJI NUSANTARA', 'MODUL AJAR', 'A. IDENTITAS', 'B. IDENTIFIKASI', 'C. DESAIN PEMBELAJARAN', 'D. PENGALAMAN BELAJAR', 'E. ASESMEN', 'Garis &amp; bentuk &lt;dasar&gt;', 'رَبِّ زِدْنِي عِلْمًا', 'Pemanasan garis', 'Pensil 2B', 'Kunci: A. Segi empat', 'Kepala Uji', 'LAMPIRAN']) expect(x).toContain(t);
  });
  it('tanpa paket: tetap jadi, bagian kosong diberi keterangan', async () => {
    const x = await xml(await modulAjarDoc(bahan, { title: 'Bab', plan, paket: null }));
    expect(XMLValidator.validate(x)).toBe(true);
    expect(x).toContain('soal pretest/posttest belum ada');
  });
  it('LKPD: satu bagian per pertemuan, isian nama, instruksi dari paket, ruang berkarya', async () => {
    const x = await xml(await lkpdDoc(bahan, { title: 'Bab', plan, paket: pk.ok }));
    expect(XMLValidator.validate(x)).toBe(true);
    expect(x.match(/LEMBAR KERJA PESERTA DIDIK/g)).toHaveLength(plan.pertemuan.length);
    for (const t of ['Nama', 'Gambar tiga kubus.', 'Ruang berkarya', 'Refleksi']) expect(x).toContain(t);
  });
});
