import JSZip from 'jszip';
import { XMLValidator } from 'fast-xml-parser';
import { describe, expect, it } from 'vitest';
import { bookTexts, subbabStarts, type BookPage } from '../../src/lib/modul/booktext';
import { assessmentXml, courseExport, qtiZip, studentPageHtml, teacherPageHtml } from '../../src/lib/modul/canvas';
import { generatePlan } from '../../src/lib/modul/generate';
import { lessonBody, rupaKey } from '../../src/lib/modul/lesson';
import { canvaEmbed, completeness, isCanvaShort, normalizeCanva, extractJson, mergePaket, parsePaket, type Paket } from '../../src/lib/modul/paket';
import { planPrompt } from '../../src/lib/modul/prompt';

const soalPG = { jenis: 'pilihan_ganda', soal: 'Unsur rupa paling dasar adalah …', pilihan: ['Titik', 'Warna', 'Tekstur'], kunci: 'A', pembahasan: 'Titik adalah unsur paling dasar.' };
const one = (over: Record<string, unknown> = {}) => ({
  ke: 1, judul: 'Garis & arsir', tujuan: ['Murid mampu membuat arsir'],
  doa_pembuka: { judul: 'Doa sebelum belajar', latin: 'Rabbi zidnii ‘ilmaa', arti: 'Ya Tuhanku, tambahkanlah ilmuku', sumber: 'QS. Thaha: 114' },
  pretest: [soalPG, { jenis: 'benar_salah', soal: 'Arsir silang disebut cross hatching', kunci: true }, { jenis: 'isian', soal: 'Pensil paling lunak di antara 2B dan 6B?', kunci: '6B|6 B' }],
  aktivitas: { langkah: [{ nama: 'Pretest', menit: 5 }, { nama: 'Praktik arsir', menit: 30 }], alat: ['pensil 2B'] },
  video: [{ judul: 'Teknik arsir', kanal: 'Kanal X', url: 'https://www.youtube.com/watch?v=abc' }],
  slide_materi: [{ judul: 'Apa itu arsir?', poin: ['Garis berulang', 'Membentuk gelap-terang'], pertanyaan: 'Di mana kalian melihat arsir?', catatan_guru: 'Tunjukkan contoh.' }],
  referensi_karya: [{ pembuat: 'Albrecht Dürer', judul: 'Melencolia I', tahun: '1514', sumber: 'The Met' }],
  permainan: { nama: 'Tebak nada', cara: ['Bagi kelompok'], menit: 7, art_lab: 'gelap-terang' },
  instruksi: ['Buat 4 kotak skala nada'],
  posttest: Array.from({ length: 5 }, (_, i) => ({ ...soalPG, soal: `Soal ${i + 1}: <b>unsur</b> & "garis"` })),
  doa_penutup: { latin: 'Subhanakallahumma wa bihamdika', arti: 'Mahasuci Engkau ya Allah' },
  canva_url: 'https://www.canva.com/design/DAF123abc/XyZ987/view',
  ...over,
});
const wrap = (ps: unknown[]) => `Berikut ringkasannya.\n\n\`\`\`json\n${JSON.stringify({ rupa_paket: 1, pertemuan: ps })}\n\`\`\`\nSilakan periksa.`;
const ok = (t: string) => { const r = parsePaket(t); if ('error' in r) throw new Error(r.error); return r.ok; };

describe('RUPA-PAKET: tempel balik hasil Claude', () => {
  it('membaca blok ```json di tengah penjelasan, menormalkan kunci', () => {
    const pk = ok(wrap([one()]));
    const m = pk.pertemuan[0]!;
    expect(m.pretest.map((s) => s.kunci)).toEqual([0, 'benar', ['6B', '6 B']]);
    expect(m.posttest).toHaveLength(5);
    expect(m.permainan.art_lab).toBe('gelap-terang');
    expect(completeness(m)).toEqual([]);
  });
  it('menolak kunci pilihan ganda berupa angka (0 atau 1 sama-sama lazim) dan menunjuk letaknya', () => {
    const r = parsePaket(wrap([one({ pretest: [{ ...soalPG, kunci: 1 }] })]));
    expect('error' in r && r.error).toMatch(/pertemuan #1 › pretest › soal 1: kunci pilihan ganda harus huruf/);
  });
  it('menerima kunci berupa teks pilihan yang persis sama', () => {
    expect(ok(wrap([one({ pretest: [{ ...soalPG, kunci: 'warna' }] })])).pertemuan[0]!.pretest[0]!.kunci).toBe(1);
  });
  it('pesan jelas untuk JSON rusak, tanpa blok, nomor ganda, dan tautan bukan https', () => {
    expect(parsePaket('halo')).toMatchObject({ error: expect.stringMatching(/Tidak menemukan blok JSON/) });
    expect(parsePaket('```json\n{"rupa_paket": 1, "pertemuan": [,]}\n```')).toMatchObject({ error: expect.stringMatching(/JSON tidak terbaca/) });
    expect(parsePaket(wrap([one(), one()]))).toMatchObject({ error: expect.stringMatching(/ganda/) });
    expect(parsePaket(wrap([one({ judul: '' })]))).toMatchObject({ error: 'Isi belum sesuai format di pertemuan › #1 › judul: minimal 2 karakter.' });
    expect(parsePaket(wrap([one({ pretest: 'tiga soal' })]))).toMatchObject({ error: expect.stringMatching(/pretest: harus berupa daftar/) });
  });
  it('merapikan kekurangan kecil dari Claude (uji pemilik 1 Des: video tanpa judul) dan mencatatnya', () => {
    const r = parsePaket(wrap([one({
      ke: '1', tujuan: ['A', '', null], doa_pembuka: { judul: null, latin: 'x', arab: null },
      aktivitas: { langkah: [{ nama: 'Pretest', menit: '5' }, { nama: '' }], alat: [] },
      video: [{ judul: '', kata_kunci: 'teknik arsir', url: '' }, { judul: 'Bahaya', url: 'javascript:alert(1)' }, { judul: '' }],
      referensi_karya: [{ pembuat: 'X', judul: 'Y', sumber: '' }, { pembuat: 'Dürer', judul: 'Melencolia I', sumber: 'The Met', url: 'http://x' }],
      canva_url: 'canva.com/abc',
    })]));
    if ('error' in r) throw new Error(r.error);
    const m = r.ok.pertemuan[0]!;
    expect(m.tujuan).toEqual(['A']);
    expect(m.aktivitas.langkah).toEqual([{ nama: 'Pretest', menit: 5 }]);
    expect(m.video.map((v) => [v.judul, v.url])).toEqual([['Cari: teknik arsir', undefined], ['Bahaya', undefined]]);
    expect(m.referensi_karya.map((x) => [x.judul, x.url])).toEqual([['Melencolia I', undefined]]);
    expect(m.canva_url).toBeUndefined();
    expect(r.notes.join(' | ')).toMatch(/video 2 bukan https.*referensi karya 1 dilewati.*Canva tidak dipakai/);
  });
  it('teks keterangan panjang dipotong, angka diterima sebagai teks, daftar panjang dipotong (uji pemilik 1 Des: tahun)', () => {
    const tahun = 'Sekitar abad ke-8 sampai ke-9 Masehi, masa Dinasti Syailendra (pembangunan bertahap)';
    const m = ok(wrap([one({
      referensi_karya: [{ pembuat: 'Wangsa Syailendra', judul: 'Relief Borobudur', tahun, sumber: 'UNESCO' }, { pembuat: 'Dürer', judul: 'Melencolia I', tahun: 1514, sumber: 'The Met' }],
      tujuan: Array.from({ length: 12 }, (_, i) => `T${i}`), aktivitas: { langkah: [{ nama: 'Praktik', menit: '500' }, { nama: 'Refleksi', menit: 'lima' }] },
    })])).pertemuan[0]!;
    expect(m.referensi_karya.map((r) => r.tahun)).toEqual([tahun, '1514']);
    expect(ok(wrap([one({ referensi_karya: [{ pembuat: 'X', judul: 'Y', sumber: 'Z', tahun: 'a'.repeat(300) }] })])).pertemuan[0]!.referensi_karya[0]!.tahun).toHaveLength(120);
    expect(m.tujuan).toHaveLength(8);
    expect(m.aktivitas.langkah.map((l) => l.menit)).toEqual([240, 0]);
  });
  it('soal tetap ketat: pilihan lebih dari 6 ditolak (memotong bisa membuang kunci)', () => {
    expect(parsePaket(wrap([one({ pretest: [{ ...soalPG, pilihan: ['1', '2', '3', '4', '5', '6', '7'] }] })]))).toMatchObject({ error: expect.stringMatching(/pretest › #1 › pilihan: maksimal 6 butir/) });
  });
  it('nama Art Lab yang tidak dikenal dikosongkan', () => {
    expect(ok(wrap([one({ permainan: { nama: 'X', art_lab: 'tidak-ada' } })])).pertemuan[0]!.permainan.art_lab).toBe('');
  });
  it('extractJson memilih blok terakhir yang berisi rupa_paket', () => {
    expect(extractJson('```json\n{"a":1}\n```\n```json\n{"rupa_paket":1}\n```')).toBe('{"rupa_paket":1}');
  });
  it('menggabungkan per nomor pertemuan dan menolak nomor di luar modul', () => {
    const a = ok(wrap([one()])), b = ok(wrap([one({ ke: 2, judul: 'Karya' }), one({ judul: 'Baru' })]));
    const r = mergePaket(a, b, 4);
    expect('paket' in r && r.paket.pertemuan.map((p) => `${p.ke}:${p.judul}`)).toEqual(['1:Baru', '2:Karya']);
    expect('paket' in r && [r.added, r.replaced]).toEqual([[2], [1]]);
    expect(mergePaket(a, ok(wrap([one({ ke: 6 })])), 4)).toMatchObject({ error: expect.stringMatching(/hanya punya 4/) });
  });
  it('tautan Canva disematkan hanya bila tautan "view"', () => {
    expect(canvaEmbed('https://www.canva.com/design/DAF1/abc/view?utm=x')).toBe('https://www.canva.com/design/DAF1/abc/view?embed');
    expect(canvaEmbed('https://www.canva.com/design/DAF1/edit')).toBeNull();
    // tautan dari menu Sematkan (tanpa token) dan kode iframe utuh: kasus yang tadinya tidak tersemat
    expect(canvaEmbed('https://www.canva.com/design/DAGx9/view?embed')).toBe('https://www.canva.com/design/DAGx9/view?embed');
    expect(normalizeCanva('<div><iframe loading="lazy" src="https://www.canva.com/design/DAGx9/view?embed" allowfullscreen></iframe></div>')).toEqual({ url: 'https://www.canva.com/design/DAGx9/view' });
    expect(normalizeCanva('https://www.canva.com/design/DAGx9/tok3n/watch?utm_content=x')).toEqual({ url: 'https://www.canva.com/design/DAGx9/tok3n/view' });
    expect(normalizeCanva('https://www.canva.com/d/BpPZuOcv9TLU6uR')).toEqual({ url: 'https://www.canva.com/d/BpPZuOcv9TLU6uR' });
    expect(canvaEmbed('https://www.canva.com/d/BpPZuOcv9TLU6uR')).toBeNull();
    expect(isCanvaShort('https://www.canva.com/d/BpPZuOcv9TLU6uR')).toBe(true);
    expect(isCanvaShort('https://canva.link/n8b1iu7zsfka3r6')).toBe(true);
    expect(isCanvaShort('https://www.canva.com/design/DAGx9/view')).toBe(false);
    expect(normalizeCanva('https://www.canva.com/design/DAGx9/tok3n/edit')).toMatchObject({ error: expect.stringMatching(/EDIT/) });
    expect(normalizeCanva('https://canva.link/abc123')).toEqual({ url: 'https://canva.link/abc123' });
    expect(canvaEmbed('https://canva.link/abc123')).toBeNull();
    expect(ok(wrap([one({ canva_url: 'https://www.canva.com/design/DAGx9/tok3n/edit' })])).pertemuan[0]!.canva_url).toBeUndefined();
    expect(canvaEmbed('https://evil.example/design/DAF1/abc/view')).toBeNull();
  });
});

const pages: BookPage[] = [
  { page_index: 10, printed_label: '1', content: 'BAB 1\nMenggambar\nA. Unsur Rupa\nTitik dan garis adalah unsur.' },
  { page_index: 11, printed_label: '2', content: 'Garis dapat lurus atau lengkung.' },
  { page_index: 12, printed_label: '3', content: 'B. Teknik Arsir\nArsir adalah garis berulang.' },
  { page_index: 13, printed_label: '4', content: 'Rangkuman\nC. Rangkuman Bab\nSelesai.' },
];
const plan = generatePlan({ buku: 'Seni Rupa X', bab: 'Bab 1 Menggambar', halaman: '1–4', penerbit: 'Kemendikbudristek', tahun: '2021', subbab: ['Unsur Rupa', 'Teknik Arsir'], pertemuan: 4, karya: 'gambar', fase: 'E', kelas: 'X', semester: '1', mapel: 'Seni Rupa', sekolah: 'SMA Alfa Centauri', penyusun: 'Guru', jp: 1, menit: 40, tahunAjaran: '2026/2027' });

describe('Teks bab untuk paket Claude', () => {
  it('menemukan subbab dan memetakan halaman ke pertemuan materi', () => {
    expect(subbabStarts(pages).map((s) => s.title)).toEqual(['Unsur Rupa', 'Teknik Arsir']);
    const b = bookTexts(pages, plan);
    expect(b.halamanBab).toBe('1–4');
    expect(b.pertemuan[0]!.halaman).toBe('1–3');
    expect(b.pertemuan[0]!.teks).toContain('[hlm. 2]\nGaris dapat lurus');
    expect(b.pertemuan[1]!.teks).toContain('Arsir adalah garis berulang');
    expect(b.pertemuan[3]).toBeUndefined(); // pertemuan karya
  });
  it('memotong teks panjang dan memberi tanda', () => {
    expect(bookTexts(pages, plan, 80).bab).toMatch(/teks dipotong; lanjutan di buku mulai hlm\./);
  });
  it('paket satu bab memuat teks bab sekali; paket per pertemuan memuat bagiannya', () => {
    const b = bookTexts(pages, plan);
    const all = planPrompt(plan, 'Bab 1', undefined, b), p2 = planPrompt(plan, 'Bab 1', 1, b), p4 = planPrompt(plan, 'Bab 1', 3, b);
    expect(all.match(/Titik dan garis adalah unsur/g)).toHaveLength(1);
    expect(all).toContain('"rupa_paket": 1');
    expect(all).toContain('JANGAN mengarang tautan');
    expect(all).toMatch(/gelap-terang \(Gelap-Terang\)/);
    expect(p2).toContain('Arsir adalah garis berulang');
    expect(p2).not.toContain('Titik dan garis adalah unsur');
    expect(p4).toContain('berfokus pada pembuatan karya');
    expect(planPrompt(plan, 'Bab 1')).toContain('Teks buku tidak tersedia');
  });
});

const pk: Paket = ok(wrap([one(), one({ ke: 2, judul: 'Karya <script>', canva_url: '' , posttest: [] })]));
const valid = (xml: string) => expect(XMLValidator.validate(xml)).toBe(true);

describe('Ekspor Canvas', () => {
  it('QTI 1.2: tipe soal Canvas, kunci benar, pembahasan, XML valid', () => {
    const xml = assessmentXml('gabc', 'Pretest', pk.pertemuan[0]!.pretest, -1);
    valid(xml);
    expect(xml).toContain('<fieldentry>multiple_choice_question</fieldentry>');
    expect(xml).toContain('<fieldentry>true_false_question</fieldentry>');
    expect(xml).toContain('<fieldentry>short_answer_question</fieldentry>');
    expect(xml).toMatch(/<varequal respident="response1">1000<\/varequal>/); // A = pilihan pertama
    expect(xml).toMatch(/<varequal respident="response1">6B<\/varequal><varequal respident="response1">6 B<\/varequal>/);
    expect(xml).toContain('itemfeedback ident="general_fb"');
  });
  it('QTI .zip: manifest merujuk setiap kuis', async () => {
    const z = await JSZip.loadAsync(await qtiZip('plan-1', pk, 'Bab 1'));
    const files = Object.keys(z.files).filter((f) => !f.endsWith('/'));
    expect(files.filter((f) => f.endsWith('.xml') && f !== 'imsmanifest.xml')).toHaveLength(3); // P1 pre+post, P2 pre
    const man = await z.file('imsmanifest.xml')!.async('string');
    valid(man);
    for (const f of files.filter((x) => x !== 'imsmanifest.xml')) { expect(man).toContain(`href="${f}"`); valid(await z.file(f)!.async('string')); }
    const single = await JSZip.loadAsync(await qtiZip('plan-1', pk, 'Bab 1', { ke: 1, kind: 'posttest' }));
    const xs = Object.keys(single.files).filter((f) => f.endsWith('.xml') && f !== 'imsmanifest.xml');
    expect(xs).toHaveLength(1);
    expect(await single.file(xs[0]!)!.async('string')).toContain('title="Posttest P1 · Bab 1"');
  });
  it('.imscc format ekspor Canvas: modul, halaman, kuis; semua belum dipublikasikan; id stabil', async () => {
    const make = () => courseExport(pk, { planKey: 'plan-1', babTitle: 'Bab 1 & Menggambar', slideUrl: (k) => `https://rupa.example/guru/modul/x/slide/${k}`, rupaKuisUrl: () => null });
    const z = await JSZip.loadAsync(await make());
    const names = Object.keys(z.files).filter((n) => !n.endsWith('/'));
    expect(names).toContain('course_settings/canvas_export.txt');
    expect(names).not.toContain('course_settings/course_settings.xml'); // tidak mengubah pengaturan course guru
    expect(names.filter((n) => n.startsWith('wiki_content/'))).toHaveLength(4);
    expect(names.filter((n) => n.startsWith('non_cc_assessments/'))).toHaveLength(3);
    for (const n of names.filter((x) => /\.(xml|qti)$/.test(x))) valid(await z.file(n)!.async('string'));
    const mod = await z.file('course_settings/module_meta.xml')!.async('string');
    expect(mod.match(/<workflow_state>unpublished<\/workflow_state>/g)!.length).toBe(1 + 2 + 2 * 2 + 3); // modul + 2 subjudul + 4 halaman + 3 kuis
    expect(mod).toContain('<title>Bab 1 &amp; Menggambar</title>');
    const man = await z.file('imsmanifest.xml')!.async('string');
    for (const ref of [...mod.matchAll(/<identifierref>(\w+)<\/identifierref>/g)].map((m) => m[1]!)) expect(man).toContain(`identifier="${ref}"`);
    const pages = await Promise.all(names.filter((n) => n.startsWith('wiki_content/')).map((n) => z.file(n)!.async('string')));
    expect(pages.every((h) => h.includes('<meta name="workflow_state" content="unpublished"/>'))).toBe(true);
    const meta = await Promise.all(names.filter((n) => n.endsWith('assessment_meta.xml')).map((n) => z.file(n)!.async('string')));
    expect(meta.some((x) => x.includes('<quiz_type>practice_quiz</quiz_type>') && x.includes('<points_possible>0</points_possible>'))).toBe(true);
    expect(meta.some((x) => x.includes('<quiz_type>assignment</quiz_type>') && x.includes('<points_possible>5</points_possible>'))).toBe(true);
    const again = await JSZip.loadAsync(await make());
    expect(await again.file('imsmanifest.xml')!.async('string')).toBe(man);
  });
  it('halaman murid: teks di-escape, tanpa skrip, Canva tersemat; halaman guru berisi kunci dan tautan slide', () => {
    const s = studentPageHtml(pk.pertemuan[1]!, 'https://rupa.example/kelas/1/kuis/2');
    expect(s).not.toMatch(/<script/i);
    const s1 = studentPageHtml(pk.pertemuan[0]!, null);
    expect(s1).toContain('<iframe src="https://www.canva.com/design/DAF123abc/XyZ987/view?embed"');
    expect(s1).not.toContain('Kunci');
    expect(s).toContain('Kerjakan kuis latihan di RUPA EDU');
    const g = teacherPageHtml(pk.pertemuan[0]!, 'https://rupa.example/guru/modul/x/slide/1');
    expect(g).toContain('href="https://rupa.example/guru/modul/x/slide/1"');
    expect(g).toContain('<strong>Kunci:</strong> A. Titik');
    expect(g).toContain('Soal 1: &lt;b&gt;unsur&lt;/b&gt; &amp; &quot;garis&quot;');
  });
});

describe('Kelas RUPA dari paket', () => {
  it('materi murid tanpa kunci/catatan guru; kunci kuis dalam bentuk RUPA', () => {
    const body = lessonBody(plan, plan.pertemuan[0]!, pk.pertemuan[0]);
    expect(body).toContain('Slide materi (Canva): https://www.canva.com/design/DAF123abc/XyZ987/view');
    expect(body).toContain('Art Lab: /art-lab/gelap-terang');
    expect(body).not.toContain('Tunjukkan contoh');
    expect(body).not.toMatch(/Kunci/);
    expect(pk.pertemuan[0]!.pretest.map(rupaKey)).toEqual(['0', 'benar', '6B|6 B']);
    expect(lessonBody(plan, plan.pertemuan[0]!)).toContain('Yang akan kita lakukan');
  });
});
