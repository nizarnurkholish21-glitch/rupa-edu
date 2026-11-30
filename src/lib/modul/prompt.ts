import { meetingMinutes } from './generate';
import type { Meeting, Plan } from './types';

const meetingText = (m: Meeting) => [
  `### ${m.judul} (${meetingMinutes(m)} menit)`,
  `Tujuan: ${m.tujuan}`, m.halaman ? `Halaman buku: ${m.halaman}` : '',
  `Pembukaan (${m.pembukaan.menit} menit):\n${m.pembukaan.isi}`, `Kegiatan inti (${m.inti.menit} menit):\n${m.inti.isi}`, `Penutup (${m.penutup.menit} menit):\n${m.penutup.isi}`,
  `Perangkat:\n- Pretest: ${m.perangkat.pretest}\n- Slide aktivitas: ${m.perangkat.slide_aktivitas}\n- Video pemantik: ${m.perangkat.video_pemantik}\n- Slide materi: ${m.perangkat.slide_materi}\n- Referensi karya: ${m.perangkat.referensi_karya}\n- Permainan: ${m.perangkat.games}\n- Posttest: ${m.perangkat.posttest}\n- Instruksi: ${m.perangkat.instruksi}`,
  `Asesmen: ${m.asesmen}`, `LKPD:\n${m.lkpd}`,
].filter(Boolean).join('\n\n');

const INSTRUKSI = (scope: string) => `Kamu membantu saya (guru ${'Seni Rupa'}) menyempurnakan ${scope} di bawah, lalu membuat perangkat ajar yang siap disematkan (embed) ke Canvas LMS.

Untuk SETIAP pertemuan, buat satu halaman HTML mandiri (satu berkas, tanpa pustaka eksternal, ramah HP, huruf besar terbaca di proyektor) berisi bagian berurutan:
1. Doa sebelum belajar (sesuai kebiasaan sekolah saya; tulis teks Arab hanya bila yakin benar, sertakan latin dan artinya).
2. Kuis pretest 3–5 soal interaktif dengan umpan balik.
3. Slide "Aktivitas hari ini" (tujuan, alur, waktu, alat).
4. Video pemantik: JANGAN mengarang tautan. Cari video nyata yang relevan, sebutkan judul, kanal, durasi, dan tautan; bila tidak bisa memastikan, tulis kata kunci pencarian dan tempat untuk saya menempelkan tautan.
5. Slide materi dari bab yang dibahas, disesuaikan dengan kebutuhan pembuatan karya bab ini. Ringkas dengan kata-kata sendiri, jangan menyalin isi buku secara panjang.
6. Contoh/referensi karya dengan nama pembuat, judul, tahun, dan sumber yang bisa dicek. Jangan mengarang karya atau sumber.
7. Permainan pembelajaran yang relevan (boleh merujuk Art Lab RUPA EDU yang disebut di rancangan).
8. Instruksi kegiatan/tugas yang jelas untuk murid.
9. Kuis posttest 5–10 soal interaktif, lengkap kunci dan pembahasan.
10. Doa penutup.

Aturan: bahasa Indonesia yang sesuai jenjang; tanyakan dulu hal yang belum jelas (jumlah murid, fasilitas, kebiasaan doa sekolah); tunjukkan rancangan per pertemuan untuk saya setujui sebelum membuat semua halaman; tandai bagian yang perlu saya periksa. Saya yang memutuskan isi akhir.`;

export function planPrompt(p: Plan, title: string, only?: number): string {
  const id = p.identitas;
  const head = [`# Modul ajar: ${title}`,
    `Identitas: ${id.mapel}, Fase ${id.fase}, Kelas ${id.kelas}, Semester ${id.semester}, ${id.sekolah}. ${p.pertemuan.length} pertemuan × ${id.jp_per_pertemuan} JP × ${id.menit_per_jp} menit.`,
    `Sumber: ${p.sumber.buku}, bab ${p.sumber.bab}${p.sumber.halaman ? `, hlm. ${p.sumber.halaman}` : ''}.`,
    `Tujuan pembelajaran:\n${p.desain.tujuan}`, `Pertanyaan pemantik:\n${p.desain.pemantik}`,
    `Karya akhir bab: ${p.karya.judul}\n${p.karya.deskripsi}\nAlat & bahan: ${p.karya.alat_bahan}`,
    `Rubrik: ${p.rubrik.map((r) => `${r.kriteria} (${r.skor_maks})`).join('; ')}`,
    `Diferensiasi: konten — ${p.diferensiasi.konten}; proses — ${p.diferensiasi.proses}; produk — ${p.diferensiasi.produk}.`].join('\n\n');
  const ms = only === undefined ? p.pertemuan : [p.pertemuan[only]!];
  return `${INSTRUKSI(only === undefined ? 'rancangan modul ajar satu bab' : 'satu pertemuan dari modul ajar')}\n\n---\n\n${head}\n\n## Alur pertemuan\n\n${ms.map(meetingText).join('\n\n')}`;
}
