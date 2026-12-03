import { shuffle, type Level, type Rand } from './common';

/**
 * Arena Permainan: tujuh permainan bawaan bergaya kuis kelas (kuis kilat, kartu memori, kelompokkan, urutkan,
 * teka-teki silang, cari kata, tebak motif). Isi berupa fakta seni rupa dasar dan entri Warna Nusantara yang bersumber.
 * Logika murni di sini agar bisa diuji; tampilan di components/artlab/Arena.tsx.
 */

const L = (...xs: Level[]) => xs;
const SEMUA = L('sd', 'smp', 'sma');
const ATAS = L('smp', 'sma');

/* ---------- Kuis kilat ---------- */
export interface Soal { q: string; opsi: string[]; jawab: number; level: Level[]; bahas: string }
export const BANK_SOAL: Soal[] = [
  { q: 'Warna primer pada cat adalah …', opsi: ['Merah, kuning, biru', 'Hijau, ungu, oranye', 'Hitam, putih, abu-abu', 'Merah, hijau, biru'], jawab: 0, level: SEMUA, bahas: 'Pada pigmen (cat), merah, kuning, dan biru disebut warna primer.' },
  { q: 'Kuning dicampur biru menghasilkan …', opsi: ['Hijau', 'Oranye', 'Ungu', 'Cokelat'], jawab: 0, level: SEMUA, bahas: 'Kuning + biru = hijau, salah satu warna sekunder.' },
  { q: 'Merah dicampur kuning menghasilkan …', opsi: ['Oranye', 'Ungu', 'Hijau', 'Merah muda'], jawab: 0, level: SEMUA, bahas: 'Merah + kuning = oranye.' },
  { q: 'Unsur seni rupa yang dapat dirasakan dengan meraba permukaan disebut …', opsi: ['Tekstur', 'Irama', 'Proporsi', 'Kesatuan'], jawab: 0, level: SEMUA, bahas: 'Tekstur adalah sifat permukaan: kasar, halus, licin, dan sebagainya.' },
  { q: 'Bidang yang memiliki panjang, lebar, dan tinggi (tebal) disebut …', opsi: ['Bentuk (tiga dimensi)', 'Garis', 'Titik', 'Bidang datar'], jawab: 0, level: SEMUA, bahas: 'Bentuk tiga dimensi memiliki volume.' },
  { q: 'Alat untuk menorehkan malam (lilin) pada batik tulis adalah …', opsi: ['Canting', 'Kuas', 'Pahat', 'Palet'], jawab: 0, level: SEMUA, bahas: 'Canting dipakai untuk menorehkan malam cair pada kain.' },
  { q: 'Noken, tas rajut atau anyam yang tercatat UNESCO pada 2012, berasal dari …', opsi: ['Papua', 'Bali', 'Aceh', 'Jawa Barat'], jawab: 0, level: SEMUA, bahas: 'Noken dibuat masyarakat Papua dari serat kayu atau daun.' },
  { q: 'Angklung terbuat dari …', opsi: ['Bambu', 'Logam', 'Kulit', 'Tanah liat'], jawab: 0, level: SEMUA, bahas: 'Angklung terdiri atas tabung bambu pada rangka bambu, diikat rotan.' },
  { q: 'Rumah adat Minangkabau dengan atap melengkung tinggi bernama …', opsi: ['Rumah gadang', 'Honai', 'Tongkonan', 'Huma betang'], jawab: 0, level: SEMUA, bahas: 'Rumah gadang memiliki atap bergonjong.' },
  { q: 'Honai, rumah bulat beratap kerucut jerami, berasal dari …', opsi: ['Pegunungan tengah Papua', 'Toraja', 'Minangkabau', 'Kalimantan Tengah'], jawab: 0, level: SEMUA, bahas: 'Honai dibangun suku Dani, Lani, dan Yali di sekitar Lembah Baliem.' },
  { q: 'Prinsip seni rupa yang berkaitan dengan perbandingan ukuran bagian dengan keseluruhan adalah …', opsi: ['Proporsi', 'Irama', 'Kontras', 'Tekstur'], jawab: 0, level: ATAS, bahas: 'Proporsi adalah perbandingan ukuran yang serasi.' },
  { q: 'Pengulangan unsur rupa secara teratur menghasilkan …', opsi: ['Irama', 'Keseimbangan', 'Penekanan', 'Kesatuan'], jawab: 0, level: ATAS, bahas: 'Irama (ritme) muncul dari pengulangan.' },
  { q: 'Warna yang letaknya berseberangan pada lingkaran warna disebut …', opsi: ['Komplementer', 'Analog', 'Monokromatik', 'Netral'], jawab: 0, level: ATAS, bahas: 'Contoh pasangan komplementer: merah–hijau, biru–oranye.' },
  { q: 'Pada seni grafis cukil, hasil cetak terhadap gambar di papan menjadi …', opsi: ['Terbalik (cermin)', 'Sama persis', 'Lebih besar', 'Hitam-putih terbalik'], jawab: 0, level: ATAS, bahas: 'Cetak tinggi menghasilkan gambar cermin dari klise.' },
  { q: 'Teknik melukis dengan cat air yang tipis dan transparan disebut …', opsi: ['Aquarel', 'Plakat', 'Pointilis', 'Impasto'], jawab: 0, level: ATAS, bahas: 'Aquarel memakai cat encer sehingga warna dasar kertas tetap tampak.' },
  { q: 'Tenun gringsing dari Tenganan, Bali, dibuat dengan teknik …', opsi: ['Ikat ganda (dobel ikat)', 'Songket', 'Batik cap', 'Sulam'], jawab: 0, level: ATAS, bahas: 'Pada gringsing, benang lungsi dan pakan sama-sama diikat dan dicelup.' },
  { q: 'Kain sasirangan dari Kalimantan Selatan dibuat dengan teknik …', opsi: ['Jelujur lalu celup', 'Songket benang emas', 'Tenun ikat ganda', 'Cetak saring'], jawab: 0, level: ATAS, bahas: 'Sirang berarti menjelujur; kain dijahit, ditarik, lalu dicelup.' },
  { q: 'Ukiran pada dinding rumah tongkonan Toraja disebut …', opsi: ["Passura'", 'Gorga', 'Kerawang', 'Sapundu'], jawab: 0, level: ATAS, bahas: "Passura' adalah ukiran khas Toraja yang tiap motifnya bernama dan bermakna." },
  { q: 'Gorga, ragam hias rumah adat Batak Toba, memakai tiga warna yaitu …', opsi: ['Merah, putih, hitam', 'Merah, kuning, biru', 'Hijau, kuning, putih', 'Emas, perak, hitam'], jawab: 0, level: ATAS, bahas: 'Tiga warna gorga: merah, putih, dan hitam.' },
  { q: 'Lukisan Penangkapan Pangeran Diponegoro (1857) dibuat oleh …', opsi: ['Raden Saleh', 'Affandi', 'S. Sudjojono', 'Basoeki Abdullah'], jawab: 0, level: L('sma'), bahas: 'Raden Saleh membuatnya sebagai tanggapan atas versi Nicolaas Pieneman.' },
  { q: 'Pelukis yang terkenal memencet cat langsung dari tube dan membentuknya dengan jari adalah …', opsi: ['Affandi', 'Raden Saleh', 'Basoeki Abdullah', 'Hendra Gunawan'], jawab: 0, level: ATAS, bahas: 'Teknik khas Affandi menghasilkan sapuan tebal dan ekspresif.' },
  { q: 'Gagasan "jiwa ketok" (jiwa yang tampak) dikemukakan oleh …', opsi: ['S. Sudjojono', 'Raden Saleh', 'Affandi', 'Basoeki Abdullah'], jawab: 0, level: L('sma'), bahas: 'Sudjojono, salah satu pendiri PERSAGI, menekankan kejujuran jiwa seniman.' },
  { q: 'Gaya lukisan pemandangan "Mooi Indie" ditentang PERSAGI karena dianggap …', opsi: ['Hanya menampilkan keindahan dan menutupi kehidupan rakyat', 'Terlalu abstrak', 'Memakai warna gelap', 'Meniru seni Tiongkok'], jawab: 0, level: L('sma'), bahas: 'PERSAGI ingin seni lukis menggambarkan keadaan nyata masyarakat.' },
  { q: 'Motif batik Cirebon berbentuk awan bergumpal disebut …', opsi: ['Mega mendung', 'Kawung', 'Parang', 'Truntum'], jawab: 0, level: ATAS, bahas: 'Mega mendung adalah awan yang digayakan (distilasi).' },
];

export const POIN = { dasar: 100, kecepatanMaks: 50, streak: 25 };
/** Skor satu jawaban: dasar + bonus kecepatan (sisa waktu) + bonus beruntun. Salah = 0 dan beruntun kembali 0. */
export function nilaiJawaban(benar: boolean, sisaDetik: number, batasDetik: number, beruntun: number): { poin: number; beruntun: number } {
  if (!benar) return { poin: 0, beruntun: 0 };
  const cepat = batasDetik > 0 ? Math.round(POIN.kecepatanMaks * Math.max(0, Math.min(1, sisaDetik / batasDetik))) : 0;
  const b = beruntun + 1;
  return { poin: POIN.dasar + cepat + POIN.streak * (b - 1), beruntun: b };
}
export function paketSoal(r: Rand, level: Level, n = 8, bank: Soal[] = BANK_SOAL): { q: string; opsi: string[]; jawab: number; bahas: string }[] {
  return shuffle(r, bank.filter((s) => s.level.includes(level))).slice(0, n).map((s) => {
    const urut = shuffle(r, s.opsi.map((o, i) => ({ o, i })));
    return { q: s.q, opsi: urut.map((x) => x.o), jawab: urut.findIndex((x) => x.i === s.jawab), bahas: s.bahas };
  });
}

/* ---------- Kartu memori (istilah ↔ arti) ---------- */
export const PASANGAN: { a: string; b: string; level: Level[] }[] = [
  { a: 'Canting', b: 'Alat menorehkan malam pada batik', level: SEMUA },
  { a: 'Noken', b: 'Tas rajut serat kayu dari Papua', level: SEMUA },
  { a: 'Angklung', b: 'Alat musik tabung bambu', level: SEMUA },
  { a: 'Ulos', b: 'Kain tenun Batak, Sumatera Utara', level: SEMUA },
  { a: 'Tekstur', b: 'Sifat permukaan benda', level: SEMUA },
  { a: 'Gerabah', b: 'Kriya dari tanah liat dibakar', level: SEMUA },
  { a: 'Songket', b: 'Tenun dengan sisipan benang tambahan', level: ATAS },
  { a: 'Gringsing', b: 'Tenun ikat ganda dari Tenganan', level: ATAS },
  { a: 'Sasirangan', b: 'Kain jelujur-celup suku Banjar', level: ATAS },
  { a: "Passura'", b: 'Ukiran rumah tongkonan Toraja', level: ATAS },
  { a: 'Gorga', b: 'Ragam hias Batak Toba tiga warna', level: ATAS },
  { a: 'Karawo', b: 'Sulaman iris-cabut dari Gorontalo', level: ATAS },
  { a: 'Komplementer', b: 'Pasangan warna berseberangan', level: ATAS },
  { a: 'Proporsi', b: 'Perbandingan ukuran yang serasi', level: ATAS },
];
export function kartuMemori(r: Rand, level: Level, pasang: number, bank: { a: string; b: string; level: Level[] }[] = PASANGAN) {
  const ps = shuffle(r, bank.filter((p) => p.level.includes(level))).slice(0, pasang);
  return shuffle(r, ps.flatMap((p, k) => [{ id: k * 2, pair: k, teks: p.a, sisi: 'istilah' as const }, { id: k * 2 + 1, pair: k, teks: p.b, sisi: 'arti' as const }]));
}

/* ---------- Kelompokkan ---------- */
export interface SetKelompok { judul: string; kelompok: string[]; item: { t: string; k: number }[]; level: Level[] }
export const SET_KELOMPOK: SetKelompok[] = [
  { judul: 'Warna primer atau sekunder (pada cat)?', kelompok: ['Primer', 'Sekunder'], level: SEMUA,
    item: [{ t: 'Merah', k: 0 }, { t: 'Kuning', k: 0 }, { t: 'Biru', k: 0 }, { t: 'Hijau', k: 1 }, { t: 'Oranye', k: 1 }, { t: 'Ungu', k: 1 }] },
  { judul: 'Karya dua dimensi atau tiga dimensi?', kelompok: ['Dua dimensi', 'Tiga dimensi'], level: SEMUA,
    item: [{ t: 'Lukisan', k: 0 }, { t: 'Poster', k: 0 }, { t: 'Batik', k: 0 }, { t: 'Patung', k: 1 }, { t: 'Gerabah', k: 1 }, { t: 'Ondel-ondel', k: 1 }] },
  { judul: 'Kain ini dibuat dengan teknik apa?', kelompok: ['Tenun', 'Rintang warna (malam/jelujur/ikat-celup)', 'Sulam'], level: ATAS,
    item: [{ t: 'Ulos', k: 0 }, { t: 'Songket Palembang', k: 0 }, { t: 'Batik besurek', k: 1 }, { t: 'Sasirangan', k: 1 }, { t: 'Jumputan', k: 1 }, { t: 'Karawo', k: 2 }, { t: 'Kain tapis (hiasan)', k: 2 }] },
  { judul: 'Dari pulau mana karya ini?', kelompok: ['Sumatera', 'Kalimantan', 'Sulawesi', 'Papua'], level: ATAS,
    item: [{ t: 'Rumah gadang', k: 0 }, { t: 'Ulos', k: 0 }, { t: 'Sasirangan', k: 1 }, { t: 'Huma betang', k: 1 }, { t: 'Tongkonan', k: 2 }, { t: 'Perahu sandeq', k: 2 }, { t: 'Noken', k: 3 }, { t: 'Ukiran Asmat', k: 3 }] },
  { judul: 'Unsur atau prinsip seni rupa?', kelompok: ['Unsur', 'Prinsip'], level: ATAS,
    item: [{ t: 'Garis', k: 0 }, { t: 'Warna', k: 0 }, { t: 'Tekstur', k: 0 }, { t: 'Irama', k: 1 }, { t: 'Keseimbangan', k: 1 }, { t: 'Proporsi', k: 1 }] },
];

/* ---------- Urutkan ---------- */
export interface SetUrut { judul: string; urutan: string[]; level: Level[]; bahas: string }
export const SET_URUT: SetUrut[] = [
  { judul: 'Urutkan proses batik tulis', urutan: ['Membuat pola (nyorek)', 'Menorehkan malam (nyanting)', 'Mencelup warna (nyelup)', 'Meluruhkan malam (nglorod)'], level: SEMUA, bahas: 'Malam menutup bagian yang tidak ingin terkena warna, lalu dilepas di akhir.' },
  { judul: 'Urutkan dari paling terang ke paling gelap', urutan: ['Putih', 'Abu-abu muda', 'Abu-abu tua', 'Hitam'], level: SEMUA, bahas: 'Ini adalah skala nada (gelap-terang).' },
  { judul: 'Urutkan proses cetak cukil', urutan: ['Membuat rancangan gambar', 'Memindahkan gambar ke papan (terbalik)', 'Mencukil bagian yang tidak dicetak', 'Meratakan tinta dengan rol', 'Menekan kertas di atas papan'], level: ATAS, bahas: 'Bagian yang tidak dicukil menerima tinta; hasilnya gambar cermin.' },
  { judul: 'Urutkan tahun pencatatan UNESCO (paling awal ke terbaru)', urutan: ['Wayang (2008)', 'Batik (2009)', 'Angklung (2010)', 'Saman (2011)', 'Noken (2012)'], level: ATAS, bahas: 'Tahun pencatatan dari situs UNESCO Intangible Cultural Heritage.' },
  { judul: 'Urutkan proses tenun ikat', urutan: ['Merentang benang', 'Mengikat benang sesuai pola', 'Mencelup benang', 'Membuka ikatan', 'Menenun'], level: ATAS, bahas: 'Pola sudah terbentuk pada benang sebelum ditenun.' },
];
/** Berapa posisi yang sudah benar. */
export const cekUrut = (jawab: string[], kunci: string[]) => jawab.reduce((n, x, i) => n + (x === kunci[i] ? 1 : 0), 0);

/* ---------- Teka-teki silang ---------- */
export interface KataTts { kata: string; petunjuk: string; level: Level[] }
export const KATA_TTS: KataTts[] = [
  { kata: 'GARIS', petunjuk: 'Unsur seni rupa: titik yang bergerak', level: SEMUA },
  { kata: 'WARNA', petunjuk: 'Merah, kuning, dan biru termasuk …', level: SEMUA },
  { kata: 'BATIK', petunjuk: 'Kain yang dihias dengan malam lalu dicelup', level: SEMUA },
  { kata: 'CANTING', petunjuk: 'Alat menorehkan malam', level: SEMUA },
  { kata: 'NOKEN', petunjuk: 'Tas rajut serat kayu dari Papua', level: SEMUA },
  { kata: 'ULOS', petunjuk: 'Kain tenun Batak', level: SEMUA },
  { kata: 'ANGKLUNG', petunjuk: 'Alat musik tabung bambu dari tanah Sunda', level: SEMUA },
  { kata: 'TEKSTUR', petunjuk: 'Sifat permukaan, kasar atau halus', level: SEMUA },
  { kata: 'IRAMA', petunjuk: 'Prinsip seni rupa dari pengulangan', level: ATAS },
  { kata: 'PROPORSI', petunjuk: 'Perbandingan ukuran yang serasi', level: ATAS },
  { kata: 'SONGKET', petunjuk: 'Tenun dengan sisipan benang emas atau perak', level: ATAS },
  { kata: 'MALAM', petunjuk: 'Lilin untuk merintang warna pada batik', level: ATAS },
  { kata: 'AQUAREL', petunjuk: 'Teknik cat air yang transparan', level: ATAS },
  { kata: 'GORGA', petunjuk: 'Ragam hias Batak Toba tiga warna', level: ATAS },
];
export interface Penempatan { kata: string; petunjuk: string; x: number; y: number; arah: 'mendatar' | 'menurun'; no: number }

/** Susun teka-teki silang sederhana: setiap kata (setelah yang pertama) harus bersilang dengan kata yang sudah ada. */
export function susunTts(r: Rand, kata: KataTts[], maks = 7): { kotak: Penempatan[]; lebar: number; tinggi: number } {
  const pilih = shuffle(r, kata).sort((a, b) => b.kata.length - a.kata.length);
  const grid = new Map<string, string>();
  const at = (x: number, y: number) => grid.get(`${x},${y}`);
  const placed: Omit<Penempatan, 'no'>[] = [];
  const bisa = (w: string, x: number, y: number, d: 'mendatar' | 'menurun') => {
    const dx = d === 'mendatar' ? 1 : 0, dy = 1 - dx;
    if (at(x - dx, y - dy) || at(x + dx * w.length, y + dy * w.length)) return false;
    let silang = 0;
    for (let i = 0; i < w.length; i++) {
      const cx = x + dx * i, cy = y + dy * i, c = at(cx, cy);
      if (c) { if (c !== w[i]) return false; silang++; continue; }
      if (at(cx + dy, cy + dx) || at(cx - dy, cy - dx)) return false; // tidak menempel sejajar
    }
    return placed.length === 0 || silang > 0;
  };
  const taruh = (w: KataTts, x: number, y: number, d: 'mendatar' | 'menurun') => {
    for (let i = 0; i < w.kata.length; i++) grid.set(`${x + (d === 'mendatar' ? i : 0)},${y + (d === 'menurun' ? i : 0)}`, w.kata[i]!);
    placed.push({ kata: w.kata, petunjuk: w.petunjuk, x, y, arah: d });
  };
  for (const w of pilih) {
    if (placed.length >= maks) break;
    if (!placed.length) { taruh(w, 0, 0, 'mendatar'); continue; }
    let done = false;
    for (const p of shuffle(r, placed)) {
      const d = p.arah === 'mendatar' ? 'menurun' : 'mendatar';
      for (let i = 0; i < p.kata.length && !done; i++) for (let j = 0; j < w.kata.length && !done; j++) {
        if (p.kata[i] !== w.kata[j]) continue;
        const cx = p.x + (p.arah === 'mendatar' ? i : 0), cy = p.y + (p.arah === 'menurun' ? i : 0);
        const x = d === 'mendatar' ? cx - j : cx, y = d === 'menurun' ? cy - j : cy;
        if (bisa(w.kata, x, y, d)) { taruh(w, x, y, d); done = true; }
      }
      if (done) break;
    }
  }
  const minX = Math.min(...placed.map((p) => p.x)), minY = Math.min(...placed.map((p) => p.y));
  const norm = placed.map((p) => ({ ...p, x: p.x - minX, y: p.y - minY }));
  const lebar = Math.max(...norm.map((p) => p.x + (p.arah === 'mendatar' ? p.kata.length : 1)));
  const tinggi = Math.max(...norm.map((p) => p.y + (p.arah === 'menurun' ? p.kata.length : 1)));
  const awal = [...new Set(norm.map((p) => `${p.y},${p.x}`))].sort((a, b) => { const [ay, ax] = a.split(',').map(Number); const [by, bx] = b.split(',').map(Number); return ay! - by! || ax! - bx!; });
  return { kotak: norm.map((p) => ({ ...p, no: awal.indexOf(`${p.y},${p.x}`) + 1 })), lebar, tinggi };
}

/* ---------- Cari kata ---------- */
const ARAH: [number, number][] = [[1, 0], [0, 1], [1, 1], [1, -1]];
export function susunCariKata(r: Rand, kata: string[], ukuran = 10): { grid: string[][]; letak: { kata: string; x: number; y: number; dx: number; dy: number }[] } {
  const g: (string | null)[][] = Array.from({ length: ukuran }, () => Array<string | null>(ukuran).fill(null));
  const letak: { kata: string; x: number; y: number; dx: number; dy: number }[] = [];
  for (const w of [...kata].sort((a, b) => b.length - a.length)) {
    for (let t = 0; t < 200; t++) {
      const [dx, dy] = ARAH[Math.floor(r() * ARAH.length)]!;
      const x = Math.floor(r() * ukuran), y = Math.floor(r() * ukuran);
      const ex = x + dx * (w.length - 1), ey = y + dy * (w.length - 1);
      if (ex < 0 || ex >= ukuran || ey < 0 || ey >= ukuran) continue;
      let ok = true;
      for (let i = 0; i < w.length && ok; i++) { const c = g[y + dy * i]![x + dx * i]; if (c && c !== w[i]) ok = false; }
      if (!ok) continue;
      for (let i = 0; i < w.length; i++) g[y + dy * i]![x + dx * i] = w[i]!;
      letak.push({ kata: w, x, y, dx, dy });
      break;
    }
  }
  const HURUF = 'AABCDEGIIKLMNNOPRRSTTUW';
  return { grid: g.map((row) => row.map((c) => c ?? HURUF[Math.floor(r() * HURUF.length)]!)), letak };
}
/** Kata yang terbentuk dari sel awal ke sel akhir (garis lurus mendatar/menurun/diagonal), atau null. */
export function kataDariPilihan(grid: string[][], a: [number, number], b: [number, number]): string | null {
  const dx = Math.sign(b[0] - a[0]), dy = Math.sign(b[1] - a[1]);
  const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
  if (!(a[0] + dx * n === b[0] && a[1] + dy * n === b[1])) return null;
  let s = '';
  for (let i = 0; i <= n; i++) s += grid[a[1] + dy * i]![a[0] + dx * i];
  return s;
}

/* ---------- Tebak motif ---------- */
export const MOTIF = ['kawung', 'parang', 'tumpal', 'mega-mendung', 'pilin'] as const;
export type Motif = (typeof MOTIF)[number];
export const MOTIF_LABEL: Record<Motif, string> = { kawung: 'Kawung', parang: 'Parang', tumpal: 'Tumpal / pucuk rebung', 'mega-mendung': 'Mega mendung', pilin: 'Pilin (spiral)' };
export const MOTIF_CIRI: Record<Motif, string> = {
  kawung: 'Empat bentuk elips mengelilingi satu titik, diulang ke segala arah.',
  parang: 'Deretan bentuk menyerupai huruf S yang miring dan bersambung secara diagonal.',
  tumpal: 'Segitiga berjajar seperti tunas bambu, biasanya di kepala atau tepi kain.',
  'mega-mendung': 'Awan bergumpal dengan garis lengkung berlapis-lapis.',
  pilin: 'Garis melingkar seperti spiral yang berulang.',
};
