import { z } from 'zod';

/** LKPD buatan guru: identitas, tujuan, petunjuk, langkah kegiatan, tabel pengamatan, refleksi, rubrik. */
const Baris = (max: number, n: number) => z.string().max(max * n).transform((s) => s.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, n));
export const Lkpd = z.object({
  sekolah: z.string().trim().max(160).default(''), guru: z.string().trim().max(120).default(''), kelas: z.string().trim().max(40).default(''),
  semester: z.string().trim().max(20).default(''), tahun: z.string().trim().max(20).default(''), alokasi: z.string().trim().max(60).default(''),
  judul: z.string().trim().min(3, 'Isi judul LKPD').max(160), bab: z.string().trim().max(200).default(''), sumber: z.string().trim().max(300).default(''),
  tujuan: Baris(400, 8), petunjuk: Baris(300, 10), langkah: Baris(500, 12),
  kolom: z.string().max(400).transform((s) => s.split(/[|,]/).map((x) => x.trim()).filter(Boolean).slice(0, 6)),
  baris: z.coerce.number().int().min(1).max(15).default(5),
  refleksi: Baris(300, 8), rubrik: Baris(300, 6),
});
export type Lkpd = z.infer<typeof Lkpd>;

export const TINGKAT_RUBRIK = ['Perlu bimbingan (1)', 'Cukup (2)', 'Baik (3)', 'Sangat baik (4)'];

/** Template RUPA bila guru memilih bab dari Bank Soal; guru bebas mengubah semuanya. */
const kecil = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

export function templateLkpd(o: { kelas: number; jenjang: string; babNomor: string; babJudul: string; tp: string[]; materi: string[]; sumber: string }) {
  const rendah = o.kelas <= 3;
  return {
    judul: `LKPD Bab ${o.babNomor}: ${o.babJudul}`,
    bab: `Bab ${o.babNomor} ${o.babJudul}`,
    sumber: o.sumber,
    tujuan: o.tp.map((t) => `Peserta didik mampu ${t.charAt(0).toLowerCase()}${t.slice(1)}`).join('\n'),
    petunjuk: (rendah
      ? ['Dengarkan penjelasan guru.', 'Kerjakan bersama teman sebangku bila diminta.', 'Gunakan alat dengan aman.', 'Tanyakan kepada guru bila belum paham.']
      : ['Baca seluruh petunjuk sebelum mulai.', 'Kerjakan secara mandiri atau berkelompok sesuai arahan guru.', 'Gunakan alat dan bahan dengan aman dan hemat.', 'Catat hasil pengamatan pada tabel.', 'Kumpulkan LKPD beserta hasil karya.']).join('\n'),
    langkah: [
      `Amati contoh karya/benda terkait ${kecil(o.materi[0] ?? o.babJudul)}.`,
      `Ceritakan atau tuliskan apa yang kamu temukan (${o.materi.slice(1, 3).map(kecil).join(', ') || 'unsur rupa, alat, dan bahan'}).`,
      'Siapkan alat dan bahan yang tersedia di sekitarmu.',
      'Coba (eksplorasi) teknik yang dipelajari pada selembar kertas latihan.',
      'Buat karya sesuai gagasanmu sendiri.',
      'Tunjukkan karyamu dan ceritakan proses membuatnya.',
    ].join('\n'),
    kolom: rendah ? 'No | Benda/karya yang aku amati | Yang aku temukan | Gambar kecil' : 'No | Objek/karya yang diamati | Unsur rupa/teknik yang ditemukan | Alat dan bahan | Catatan',
    refleksi: (rendah
      ? ['Bagian mana yang paling kamu sukai?', 'Bagian mana yang paling sulit?', 'Apa yang ingin kamu coba lagi?']
      : ['Apa hal baru yang kamu pelajari hari ini?', 'Kesulitan apa yang kamu alami dan bagaimana kamu mengatasinya?', 'Apa yang akan kamu perbaiki pada karya berikutnya?']).join('\n'),
    rubrik: [...o.tp.slice(0, 3).map((t) => t.length > 140 ? `${t.slice(0, 137)}…` : t), 'Keselamatan dan kerapian kerja', 'Kemampuan menceritakan proses berkarya'].slice(0, 5).join('\n'),
  };
}
