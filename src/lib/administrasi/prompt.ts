import { PERENCANAAN_CONTOH } from './perencanaan';

export interface CpRow { fase: string; kelas: string; capaian_umum: string; elemen: { nama: string; deskripsi: string }[]; sumber: string; halaman: string | null; diperiksa: boolean; rasional?: string | null }
export interface KelasRow { tahun_ajaran: string; fase: string; tingkat: string; rombel: string[]; jp_per_minggu: number; menit_per_jp: number }
export interface SemesterInfo { ke: number; mingguEfektif: number; jp: number }

/** Paket Claude untuk menyusun TP + ATP satu tahun dari CP resmi dan minggu efektif. */
export function perencanaanPrompt(o: { sekolah: string; kelas: KelasRow; cp: CpRow | null; semester: SemesterInfo[]; buku: string[] }): string {
  const k = o.kelas;
  const cp = o.cp
    ? `CAPAIAN PEMBELAJARAN RESMI (sumber: ${o.cp.sumber}${o.cp.halaman ? `, hlm. ${o.cp.halaman}` : ''})\nFase ${o.cp.fase} (${o.cp.kelas})\n\nCapaian umum:\n"""\n${o.cp.capaian_umum}\n"""\n\nCapaian per elemen:\n${o.cp.elemen.map((e) => `- ${e.nama}: ${e.deskripsi}`).join('\n')}`
    : 'CAPAIAN PEMBELAJARAN: belum dimuat di RUPA. JANGAN menulis CP dari ingatan. Hentikan pekerjaan dan beri tahu saya bahwa CP resmi perlu dimuat dulu.';
  const sem = o.semester.length
    ? o.semester.map((s) => `- Semester ${s.ke}: ${s.mingguEfektif} minggu efektif × ${k.jp_per_minggu} JP = ${s.jp} JP`).join('\n')
    : '- Kalender akademik belum dikonfirmasi; anggap 18 minggu efektif per semester dan tandai bahwa angka ini perlu disesuaikan.';
  return `Assalamu'alaikum. Kamu membantu saya, guru Seni Rupa di ${o.sekolah} (SMA, sekolah Islam, Kurikulum Merdeka), menyusun Tujuan Pembelajaran (TP) dan Alur Tujuan Pembelajaran (ATP) untuk satu tahun ajaran. Hasilnya akan saya tempel ke RUPA EDU, yang otomatis membuat dokumen CP & TP, ATP, Prota, Promes, dan Silabus dalam format Word.

DATA KELAS
- Tahun ajaran ${k.tahun_ajaran}; Fase ${k.fase}; kelas ${k.tingkat} (rombel: ${k.rombel.join(', ')})
- ${k.jp_per_minggu} JP per minggu, 1 JP = ${k.menit_per_jp} menit
${sem}
${o.buku.length ? `- Buku yang tersedia: ${o.buku.join('; ')}` : ''}

${cp}

LANGKAH KERJA
1. Bila ada hal penting yang belum jelas, tanyakan paling banyak 3 pertanyaan singkat. Bila sudah jelas, langsung kerjakan.
2. Turunkan TP HANYA dari CP di atas. Setiap TP memuat kompetensi, konten, dan variasi; dapat dicapai dan diukur. Cantumkan elemen CP yang dirujuk dengan nama PERSIS seperti di CP.
3. Susun urutan TP sebagai ATP: dari yang mendasar ke yang kompleks, dan setiap semester bermuara pada karya.
4. Bagi JP: jumlah JP semua TP di satu semester TIDAK BOLEH melebihi JP semester itu. Sisakan sekitar 10% untuk asesmen sumatif, remedial, dan pengayaan.
5. Kode TP: ${k.tingkat === 'X' ? '10' : k.tingkat === 'XI' ? '11' : '12'}.1, ${k.tingkat === 'X' ? '10' : k.tingkat === 'XI' ? '11' : '12'}.2, dan seterusnya.
6. Untuk setiap TP isi materi pokok, kegiatan pembelajaran singkat yang berpusat pada murid (mindful, meaningful, joyful), asesmen (formatif dan sumatif), karya bila ada, dan sumber belajar. Jangan mengarang judul buku, halaman, atau tautan; bila tidak yakin, tulis sumbernya secara umum.
7. Tunjukkan ringkasan tabel TP per semester dengan total JP, lalu TERAKHIR tulis SATU blok \`\`\`json berisi RUPA-PERENCANAAN persis seperti contoh:

\`\`\`json
${PERENCANAAN_CONTOH}
\`\`\`

Saya yang memutuskan isi akhir.`;
}
