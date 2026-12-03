import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { XMLValidator } from 'fast-xml-parser';
import { kisiDoc, naskahDoc, parseSoalSet, soalPrompt, soalQti, totalSkor } from '../../src/lib/administrasi/soal';
import type { Bahan } from '../../src/lib/administrasi/docx';

const set = (soal: unknown[], extra: object = {}) => '```json\n' + JSON.stringify({ rupa_soal: 1, jenis: 'sts', judul: 'STS Seni Rupa', semester: 1, alokasi_menit: 90, petunjuk: ['Berdoalah.'], soal, ...extra }) + '\n```';
const PG = { jenis: 'pilihan_ganda', tp: '10.1', level: 'L1', indikator: 'Menyebut unsur', soal: 'Unsur seni rupa yang paling dasar adalah …', pilihan: ['Titik', 'Warna', 'Ruang', 'Tekstur'], kunci: 'A', pembahasan: 'Titik adalah unsur paling dasar.' };
const UR = { jenis: 'uraian', tp: '10.2', level: 'L3', indikator: 'Menganalisis komposisi', soal: 'Jelaskan <keseimbangan> & beri contoh.', skor: 10, pedoman: 'Skor 10: definisi + contoh tepat; 5: salah satu; 0: kosong.' };
const bahan: Bahan = { kop: { nama: 'SMA Uji', logo: null }, kelas: { tahun_ajaran: '2026/2027', fase: 'E', tingkat: 'X', rombel: ['X-1'], jp_per_minggu: 2, menit_per_jp: 45, guru_nama: 'Guru Uji', guru_nip: null }, cp: null, rencana: null, kalender: null, tanggal: '2026-12-03' };
const xml = async (u8: Uint8Array, f = 'word/document.xml') => (await JSZip.loadAsync(u8)).file(f)!.async('string');

describe('Bank soal', () => {
  it('menerima set lengkap; skor bawaan per bentuk; TP asing dicatat', () => {
    const r = parseSoalSet(set([PG, { jenis: 'benar_salah', soal: 'Garis selalu lurus.', kunci: 'salah', tp: '9.9' }, { jenis: 'isian', soal: 'Warna primer ada …', kunci: ['tiga', '3'] }, UR]), ['10.1', '10.2']);
    if ('error' in r) throw new Error(r.error);
    expect(r.ok.soal.map((s) => s.skor)).toEqual([1, 1, 2, 10]);
    expect(totalSkor(r.ok)).toBe(14);
    expect(r.notes.join()).toMatch(/TP "9.9"/);
  });
  it('menolak kunci angka, kunci di luar pilihan, dan uraian tanpa pedoman', () => {
    expect(parseSoalSet(set([{ ...PG, kunci: 1 }]), [])).toMatchObject({ error: expect.stringMatching(/soal 1: kunci pilihan ganda harus huruf/) });
    expect(parseSoalSet(set([{ ...PG, kunci: 'E' }]), [])).toMatchObject({ error: expect.stringMatching(/huruf A–F yang ada/) });
    expect(parseSoalSet(set([{ ...UR, pedoman: '' }]), [])).toMatchObject({ error: expect.stringMatching(/wajib punya "pedoman"/) });
    expect(parseSoalSet('tidak ada json', [])).toMatchObject({ error: expect.stringMatching(/Tidak ditemukan blok JSON/) });
  });
  it('naskah tanpa kunci; kisi-kisi dengan kunci, level, pedoman; XML valid', async () => {
    const r = parseSoalSet(set([UR, PG]), ['10.1', '10.2']);
    if ('error' in r) throw new Error(r.error);
    const n = await xml(await naskahDoc(bahan, r.ok));
    expect(XMLValidator.validate(n)).toBe(true);
    expect(n).toContain('SUMATIF TENGAH SEMESTER (STS)');
    expect(n).not.toContain('Kunci');
    expect(n.indexOf('Pilihan Ganda')).toBeLessThan(n.indexOf('Uraian')); // PG lebih dulu walau ditulis kedua
    const k = await xml(await kisiDoc(bahan, r.ok, [{ kode: '10.1', semester: 1, elemen: [], tujuan: 'Murid mampu menyebut unsur', materi: 'Unsur', kegiatan: '', asesmen: '', karya: '', jp: 2, sumber: '' }]));
    expect(XMLValidator.validate(k)).toBe(true);
    for (const t of ['A. Titik', 'lihat pedoman', 'Murid mampu menyebut unsur', 'Skor 10: definisi', 'Jelaskan &lt;keseimbangan&gt; &amp;', '÷ 11']) expect(k).toContain(t);
  });
  it('QTI: PG dan uraian (essay) dengan poin sesuai skor; XML valid', async () => {
    const r = parseSoalSet(set([PG, UR]), []);
    if ('error' in r) throw new Error(r.error);
    const zip = await JSZip.loadAsync(await soalQti('kelas-1', r.ok));
    const f = Object.keys(zip.files).find((x) => x.endsWith('.xml') && x !== 'imsmanifest.xml')!;
    const q = await zip.file(f)!.async('string');
    expect(XMLValidator.validate(q)).toBe(true);
    expect(XMLValidator.validate(await zip.file('imsmanifest.xml')!.async('string'))).toBe(true);
    expect(q).toContain('essay_question');
    expect(q).toMatch(/points_possible<\/fieldlabel><fieldentry>10</);
    expect(q).toContain('cc_maxattempts</fieldlabel><fieldentry>1<');
  });
  it('prompt memuat TP terpilih, jumlah butir, dan aturan kunci huruf', () => {
    const t = soalPrompt({ sekolah: 'SMA Uji', kelas: bahan.kelas, r: { jenis: 'harian', semester: 1, tp: [{ kode: '10.1', semester: 1, elemen: [], tujuan: 'Murid mampu X', materi: 'M', kegiatan: '', asesmen: '', karya: '', jp: 2, sumber: '' }], pg: 10, bs: 5, isian: 0, uraian: 2, menit: 40 } });
    for (const s of ['10.1: Murid mampu X', '10 pilihan ganda', 'WAJIB huruf', '"rupa_soal": 1', 'Jangan mengarang']) expect(t).toContain(s);
  });
});
