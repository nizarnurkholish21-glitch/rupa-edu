import { DPL, type Meeting, type Plan } from './types';
import { karyaById } from './karya';

/** Ambil subbab (A., B., C., …) berurutan dari teks halaman bab. */
export function extractSubbab(pages: string[]): string[] {
  const out: string[] = []; let next = 0;
  for (const page of pages) for (const raw of page.split('\n')) {
    const m = raw.trim().match(/^([A-H])\.\s+([A-Z0-9][^.?!]{2,90})$/);
    if (!m) continue;
    const idx = m[1]!.charCodeAt(0) - 65;
    if (idx !== next) continue;
    const title = m[2]!.replace(/\s+/g, ' ').trim();
    if (/^(Tujuan|Kata Kunci|Peta Konsep|Rangkuman|Refleksi|Asesmen|Latihan)/i.test(title)) continue;
    out.push(title); next++;
    if (next >= 8) return out;
  }
  return out;
}

/** Bagi menit satu pertemuan: pembukaan ±12,5%, inti ±75%, penutup ±12,5% (dibulatkan ke 5 menit, total tetap). */
export function splitMinutes(total: number): [number, number, number] {
  const open = Math.max(5, Math.round((total * 0.125) / 5) * 5), close = open;
  return [open, total - open - close, close];
}
/** Bagi daftar subbab ke k pertemuan materi secara merata dan berurutan. */
export function distribute<T>(items: T[], k: number): T[][] {
  const out: T[][] = Array.from({ length: k }, () => []);
  items.forEach((it, i) => out[Math.min(k - 1, Math.floor((i * k) / Math.max(items.length, 1)))]!.push(it));
  return out;
}

export interface GenInput {
  buku: string; bab: string; halaman: string; penerbit: string; tahun: string; subbab: string[];
  pertemuan: 4 | 5; karya: string; fase: string; kelas: string; semester: string; mapel: string; sekolah: string; penyusun: string;
  jp: number; menit: number; tahunAjaran: string;
}

const list = (xs: string[]) => xs.map((x, i) => `${i + 1}. ${x}`).join('\n');

/** Kerangka perangkat ajar satu pertemuan (slide, video, kuis, permainan). Isi rinci disempurnakan guru/Claude. */
function perangkat(topik: string, kind: 'materi' | 'rancang' | 'karya', karya: string, lab?: string) {
  return {
    pretest: `Kuis pretest 3–5 soal (pilihan ganda/benar-salah) tentang ${topik}, untuk mengetahui pengetahuan awal.`,
    slide_aktivitas: `Slide "Aktivitas hari ini": tujuan, urutan kegiatan (pembukaan → ${kind === 'materi' ? 'materi & latihan' : kind === 'rancang' ? 'merancang karya' : 'menyelesaikan & memamerkan karya'} → penutup), dan alat yang perlu disiapkan.`,
    video_pemantik: `Video pemantik 2–4 menit tentang ${topik} (cari dengan kata kunci "${topik} ${karya}"); cantumkan judul, kanal, dan tautan asli setelah diperiksa guru.`,
    slide_materi: kind === 'materi' ? `Slide materi ${topik}: pengertian, unsur/teknik, langkah, contoh visual, dan kaitannya dengan karya ${karya} yang akan dibuat.` : kind === 'rancang' ? `Slide langkah merancang karya ${karya}: tema, sketsa alternatif, pemilihan alat & bahan, rubrik penilaian.` : `Slide langkah penyelesaian karya ${karya}, tata cara pameran kelas (gallery walk), dan format presentasi.`,
    referensi_karya: `Contoh/referensi karya ${karya} yang relevan dengan ${topik}: sebutkan pembuat, judul, tahun, dan sumber yang sah (museum, buku, situs resmi).`,
    games: lab ? `Permainan/simulasi Art Lab RUPA EDU: /art-lab/${lab} (5–10 menit), atau permainan kartu/kuis kelompok tentang ${topik}.` : `Permainan kelompok singkat tentang ${topik} (tebak gambar, kartu pasangan istilah–contoh).`,
    posttest: `Kuis posttest 5–10 soal tentang ${topik} beserta kunci jawaban dan pembahasan singkat.`,
    instruksi: kind === 'karya' ? 'Instruksi pengumpulan: foto karya jadi + foto proses + cerita singkat diunggah ke tugas kelas RUPA EDU sebelum tenggat.' : 'Instruksi kerja kelompok/individu dan batas waktu setiap kegiatan ditampilkan di slide.',
  };
}

export function generatePlan(g: GenInput): Plan {
  const k = karyaById(g.karya);
  const total = g.jp * g.menit;
  const [mo, mi, mc] = splitMinutes(total);
  const theory = g.pertemuan - 2;
  const topics = g.subbab.length ? g.subbab : ['Pengertian dan konsep dasar', 'Unsur, prinsip, dan teknik', 'Contoh karya dan apresiasi'];
  const groups = distribute(topics, theory);
  const pembukaan = (extra: string) => list(['Salam, doa sebelum belajar, dan mengecek kehadiran (absensi kode RUPA EDU).', 'Kuis pretest singkat (3–5 soal).', 'Menayangkan slide "Aktivitas hari ini" dan video pemantik; apersepsi dengan pengalaman murid.', extra, 'Guru menyampaikan tujuan pembelajaran.']);
  const penutup = (next: string) => list(['Kuis posttest 5–10 soal.', 'Refleksi singkat dan kesimpulan bersama.', next, 'Doa penutup dan salam.']);
  const meetings: Meeting[] = [];
  groups.forEach((grp, i) => {
    const t = grp.join('; ');
    meetings.push({
      judul: `Pertemuan ${i + 1}: ${grp.length === 1 ? grp[0] : t}`.slice(0, 160),
      tujuan: `Murid mampu menjelaskan dan mencontohkan ${t.toLowerCase()} pada ${g.bab}.`,
      halaman: '', pengalaman: i === 0 ? ['memahami'] : ['memahami', 'mengaplikasi'],
      pembukaan: { menit: mo, isi: pembukaan(i === 0 ? `Pertanyaan pemantik: menunjukkan contoh karya/benda nyata terkait "${g.bab}" lalu bertanya "Apa yang kalian perhatikan? Bagaimana cara membuatnya?"` : 'Pertanyaan pemantik terkait materi hari ini.') },
      inti: { menit: mi, isi: list([
        `Memahami: murid membaca buku "${g.buku}" bagian ${t} (berpasangan), lalu mencatat kata kunci.`,
        'Guru menjelaskan dengan slide materi dan mendemonstrasikan contoh; menampilkan contoh/referensi karya.',
        i === 0 ? 'Diskusi kelompok kecil: mengamati 2–3 contoh karya dan mengidentifikasi unsur rupa, teknik, dan bahannya.' : 'Mengaplikasi: latihan singkat (studi/eksperimen kecil) menerapkan konsep pada kertas latihan.',
        k.lab ? `Permainan/simulasi: Art Lab RUPA EDU (/art-lab/${k.lab}) selama 5–10 menit.` : 'Permainan kelompok singkat terkait materi.',
      ]) },
      penutup: { menit: mc, isi: penutup(i === theory - 1 ? `Tugas persiapan: setiap murid mengumpulkan ide/referensi karya ${k.label.toLowerCase()} dan menyiapkan alat & bahan.` : 'Informasi kegiatan pertemuan berikutnya.') },
      asesmen: i === 0 ? 'Asesmen awal (diagnostik): pertanyaan lisan/kuis singkat tentang pengalaman murid. Formatif: tiket keluar.' : 'Formatif: observasi latihan dan tiket keluar.',
      perangkat: perangkat(t, 'materi', k.label.toLowerCase(), k.lab),
      lkpd: `LKPD ${i + 1}\n${list([`Tuliskan 3 kata kunci tentang ${t}.`, 'Amati satu contoh karya: sebutkan unsur rupa, teknik, dan bahannya.', 'Buat sketsa/latihan singkat sesuai petunjuk guru.'])}`,
    });
  });
  meetings.push({
    judul: `Pertemuan ${theory + 1}: Merancang karya ${k.label.toLowerCase()}`,
    tujuan: `Murid mampu merancang karya ${k.label.toLowerCase()} dengan menerapkan konsep ${g.bab}.`,
    halaman: '', pengalaman: ['mengaplikasi'],
    pembukaan: { menit: mo, isi: pembukaan('Menampilkan contoh karya dan rubrik penilaian agar murid tahu kriteria keberhasilan.') },
    inti: { menit: mi, isi: list([`Murid menentukan tema dan membuat 2–3 sketsa alternatif (thumbnail).`, 'Konsultasi singkat dengan guru/teman sebaya, lalu memilih satu rancangan.', `Mulai berkarya: ${k.langkah[0]}; ${k.langkah[1]}.`, 'Guru berkeliling memberi bimbingan individual.']) },
    penutup: { menit: mc, isi: penutup('Murid memfoto proses (sketsa) untuk Jejak Karya. Menyimpan alat dan karya dengan rapi.') },
    asesmen: 'Formatif: observasi proses dan lembar rancangan (sketsa).',
    perangkat: perangkat(`merancang karya ${k.label.toLowerCase()}`, 'rancang', k.label.toLowerCase(), k.lab),
    lkpd: `Lembar rancangan karya\n${list(['Tema/judul karya:', 'Sketsa alternatif 1–3:', 'Rancangan terpilih dan alasannya:', 'Alat dan bahan yang akan dipakai:'])}`,
  });
  meetings.push({
    judul: `Pertemuan ${theory + 2}: Berkarya, presentasi, dan apresiasi`,
    tujuan: `Murid mampu menyelesaikan karya ${k.label.toLowerCase()}, mempresentasikan, dan memberi apresiasi terhadap karya teman.`,
    halaman: '', pengalaman: ['mengaplikasi', 'merefleksi'],
    pembukaan: { menit: mo, isi: pembukaan('Mengingatkan kriteria rubrik dan waktu pengerjaan.') },
    inti: { menit: mi, isi: list([`Menyelesaikan karya: ${k.langkah.slice(2).join('; ')}.`, 'Pameran kelas singkat (gallery walk): murid memajang karya dan memberi komentar dengan pola "Saya suka…, Saya bertanya…, Saran saya…".', 'Beberapa murid mempresentasikan proses dan makna karyanya.', 'Murid mengunggah foto karya dan cerita proses ke tugas kelas/Jejak Karya RUPA EDU.']) },
    penutup: { menit: mc, isi: penutup('Refleksi akhir bab dan penilaian diri.') },
    asesmen: 'Sumatif: penilaian karya dengan rubrik, presentasi, dan penilaian diri/teman sebaya.',
    perangkat: perangkat(`penyelesaian dan apresiasi karya ${k.label.toLowerCase()}`, 'karya', k.label.toLowerCase(), k.lab),
    lkpd: `Lembar refleksi & apresiasi\n${list(['Judul dan cerita proses karyaku:', 'Bagian yang paling berhasil:', 'Kesulitan dan cara mengatasinya:', 'Komentar untuk karya teman (Saya suka… / Saya bertanya… / Saran saya…):'])}`,
  });

  const per = Math.floor(100 / k.kriteria.length), rest = 100 - per * k.kriteria.length;
  return {
    versi: 1,
    identitas: { penyusun: g.penyusun, sekolah: g.sekolah, mapel: g.mapel, fase: g.fase, kelas: g.kelas, semester: g.semester, tahun: g.tahunAjaran, jp_per_pertemuan: g.jp, menit_per_jp: g.menit },
    sumber: { buku: g.buku, bab: g.bab, halaman: g.halaman, penerbit: g.penerbit, tahun: g.tahun },
    identifikasi: {
      kesiapan: 'Isi hasil asesmen awal: pengetahuan awal murid tentang materi, minat, dan kebutuhan belajar (mis. murid yang sudah terbiasa berkarya, yang perlu pendampingan, kebutuhan khusus).',
      karakteristik_materi: `Materi "${g.bab}" memuat pengetahuan konseptual (${topics.slice(0, 3).join(', ')}) dan keterampilan prosedural berkarya ${k.label.toLowerCase()}. Relevan dengan kehidupan murid melalui benda dan karya di lingkungan sekitar.`,
      dpl: [DPL[3], DPL[2], DPL[5]],
    },
    desain: {
      cp: `Tuliskan Capaian Pembelajaran ${g.mapel} Fase ${g.fase || '…'} (elemen mengalami, merefleksikan, berpikir & bekerja artistik, menciptakan, berdampak) sesuai keputusan resmi yang berlaku.`,
      tujuan: list([...meetings.map((m) => m.tujuan)]),
      topik_kontekstual: `Mengaitkan ${g.bab.toLowerCase()} dengan karya/benda di rumah, sekolah, dan budaya daerah murid.`,
      lintas_disiplin: 'Contoh: Bahasa Indonesia (menulis cerita proses), IPAS/Matematika (bahan, ukuran, pola), Pendidikan Agama (adab berkarya dan menghargai karya).',
      praktik_pedagogis: 'Pembelajaran berbasis proyek (PjBL) berujung karya, dengan demonstrasi, diskusi kelompok, dan galeri karya.',
      kemitraan: 'Orang tua/wali (mendukung bahan dan melihat karya di Jejak Karya), perajin/seniman lokal (opsional sebagai narasumber).',
      lingkungan: 'Kelas ditata berkelompok; sudut pajang karya; budaya saling menghargai karya.',
      digital: `RUPA EDU: perpustakaan buku (bab ${g.bab}), ${k.lab ? `Art Lab (/art-lab/${k.lab}), ` : ''}tugas dan pengumpulan foto karya, Jejak Karya.`,
      pemahaman_bermakna: `Karya ${k.label.toLowerCase()} lahir dari pengamatan, gagasan, dan teknik yang dilatih; setiap karya punya cerita proses yang patut dihargai.`,
      pemantik: list([`Benda atau karya apa di sekitarmu yang berkaitan dengan ${g.bab.toLowerCase()}?`, 'Bagaimana seniman/perajin membuatnya?', 'Pesan apa yang ingin kamu sampaikan lewat karyamu?']),
    },
    karya: { jenis: k.id, judul: `${/^karya\b/i.test(k.label) ? k.label : `Karya ${k.label.charAt(0).toLowerCase()}${k.label.slice(1)}`} bertema ${g.bab}`.slice(0, 160), deskripsi: `Setiap murid membuat satu ${/^karya\b/i.test(k.label) ? '' : 'karya '}${k.label.toLowerCase()} yang menerapkan konsep bab ${g.bab}, lengkap dengan foto proses dan cerita/refleksi singkat.\nLangkah: ${k.langkah.join(' → ')}.`, alat_bahan: k.alat },
    pertemuan: meetings,
    asesmen: {
      awal: 'Asesmen diagnostik non-kognitif dan kognitif singkat (pertanyaan lisan/kuis 3–5 soal) pada pertemuan 1.',
      proses: 'Observasi diskusi dan latihan, tiket keluar, lembar rancangan karya, umpan balik guru dan teman sebaya.',
      akhir: `Penilaian karya ${k.label.toLowerCase()} dengan rubrik (skor 0–100), presentasi, penilaian diri, dan portofolio di Jejak Karya.`,
    },
    rubrik: k.kriteria.map(([nama, ket], i) => ({ kriteria: nama, skor_maks: per + (i === 0 ? rest : 0), sangat_baik: `Sangat baik: ${ket} sangat tepat dan menonjol.`, baik: `Baik: ${ket} tepat dengan sedikit kekurangan.`, cukup: `Cukup: ${ket} sebagian tepat.`, perlu_bimbingan: `Perlu bimbingan: ${ket} belum tampak.` })),
    diferensiasi: {
      konten: 'Bacaan bergambar/ringkas dan video demonstrasi untuk murid yang memerlukan; bacaan tambahan untuk murid yang siap.',
      proses: 'Kelompok berdasarkan kesiapan; murid yang perlu bantuan didampingi guru/teman sejawat; tahapan kerja dipecah lebih kecil.',
      produk: 'Ukuran dan kerumitan karya boleh disesuaikan; pilihan bahan alternatif yang mudah didapat.',
      bantuan: 'Templat sketsa, contoh langkah bergambar, dan waktu tambahan.',
      pengayaan: 'Menambah kerumitan teknik, membuat seri karya, atau menulis ulasan karya seniman/perajin.',
    },
    remedial: 'Pendampingan ulang pada langkah yang belum dikuasai dan kesempatan memperbaiki karya sesuai umpan balik.',
    refleksi: {
      murid: list(['Apa yang paling kamu sukai dari proses berkarya?', 'Kesulitan apa yang kamu hadapi dan bagaimana mengatasinya?', 'Apa yang akan kamu perbaiki pada karya berikutnya?']),
      guru: list(['Apakah tujuan pembelajaran tercapai? Bukti apa yang menunjukkannya?', 'Murid mana yang perlu pendampingan lanjutan?', 'Apa yang perlu diubah pada alur pertemuan berikutnya?']),
    },
    lampiran: {
      bahan_bacaan: `Guru dan murid: "${g.buku}", bab ${g.bab}${g.halaman ? `, hlm. ${g.halaman}` : ''}.`,
      glosarium: 'Tambahkan istilah penting dari bab ini beserta artinya.',
      pustaka: `${g.penerbit ? `${g.penerbit}. ` : ''}${g.tahun ? `(${g.tahun}). ` : ''}${g.buku}.`,
    },
  };
}

export const meetingMinutes = (m: Meeting) => m.pembukaan.menit + m.inti.menit + m.penutup.menit;

/** Fase Kurikulum Merdeka dari kelas (1–12). */
export function faseOf(grade: number | null | undefined): string {
  if (!grade) return '';
  return grade <= 2 ? 'A' : grade <= 4 ? 'B' : grade <= 6 ? 'C' : grade <= 9 ? 'D' : grade === 10 ? 'E' : 'F';
}
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
export const romanGrade = (g: number | null | undefined) => (g ? ROMAN[g] ?? String(g) : '');
