import { meetingMinutes } from './generate';
import { LABS } from '@/lib/artlab/labs';
import type { BookTexts } from './booktext';
import type { Meeting, Plan } from './types';

/**
 * Paket untuk Claude (claude.ai). RUPA tidak memanggil AI: guru menyalin paket ini ke Claude,
 * Claude menyempurnakan dan mengembalikan blok JSON RUPA-PAKET yang ditempel guru kembali ke RUPA.
 * Teks bab buku disertakan agar soal dan slide bersumber dari buku yang dipakai, bukan dikarang.
 */

const meetingText = (m: Meeting, ke: number, teks: string) => [
  `### Pertemuan ke-${ke}: ${m.judul} (${meetingMinutes(m)} menit)`,
  `Tujuan: ${m.tujuan}`, m.halaman ? `Halaman buku: ${m.halaman}` : '',
  `Pembukaan (${m.pembukaan.menit} menit):\n${m.pembukaan.isi}`, `Kegiatan inti (${m.inti.menit} menit):\n${m.inti.isi}`, `Penutup (${m.penutup.menit} menit):\n${m.penutup.isi}`,
  `Catatan perangkat dari guru:\n- Pretest: ${m.perangkat.pretest}\n- Slide aktivitas: ${m.perangkat.slide_aktivitas}\n- Video pemantik: ${m.perangkat.video_pemantik}\n- Slide materi: ${m.perangkat.slide_materi}\n- Referensi karya: ${m.perangkat.referensi_karya}\n- Permainan: ${m.perangkat.games}\n- Posttest: ${m.perangkat.posttest}\n- Instruksi: ${m.perangkat.instruksi}`,
  `Asesmen: ${m.asesmen}`, m.lkpd ? `LKPD:\n${m.lkpd}` : '',
  teks,
].filter(Boolean).join('\n\n');

export const SKEMA_CONTOH = `{
  "rupa_paket": 1,
  "pertemuan": [
    {
      "ke": 1,
      "judul": "Judul singkat pertemuan",
      "tujuan": ["Murid mampu ..."],
      "doa_pembuka": { "judul": "Doa sebelum belajar", "arab": "", "latin": "...", "arti": "...", "sumber": "..." },
      "pretest": [
        { "jenis": "pilihan_ganda", "soal": "...", "pilihan": ["...", "...", "...", "..."], "kunci": "B", "pembahasan": "..." },
        { "jenis": "benar_salah", "soal": "...", "kunci": "salah", "pembahasan": "..." },
        { "jenis": "isian", "soal": "...", "kunci": ["jawaban utama", "ejaan lain yang diterima"], "pembahasan": "..." }
      ],
      "aktivitas": { "langkah": [ { "nama": "Doa & pretest", "menit": 5 } ], "alat": ["pensil 2B", "kertas A4"] },
      "video": [ { "judul": "...", "kanal": "...", "durasi": "3:20", "url": "https://...", "kata_kunci": "" } ],
      "slide_materi": [ { "judul": "...", "poin": ["...", "..."], "pertanyaan": "...", "catatan_guru": "...", "saran_gambar": "..." } ],
      "referensi_karya": [ { "pembuat": "...", "judul": "...", "tahun": "...", "sumber": "Nama museum/buku/situs resmi", "url": "https://..." } ],
      "permainan": { "nama": "...", "cara": ["...", "..."], "menit": 7, "art_lab": "warna" },
      "instruksi": ["..."],
      "posttest": [ { "jenis": "pilihan_ganda", "soal": "...", "pilihan": ["...", "...", "..."], "kunci": "A", "pembahasan": "..." } ],
      "doa_penutup": { "judul": "Doa penutup majelis", "arab": "", "latin": "...", "arti": "...", "sumber": "..." },
      "canva_url": "https://www.canva.com/design/.../view"
    }
  ]
}`;

const INSTRUKSI = (scope: string, sekolah: string) => `Assalamu'alaikum. Kamu membantu saya, guru Seni Rupa${sekolah ? ` di ${sekolah}` : ''} (sekolah Islam, Kurikulum Merdeka), menyiapkan ${scope}. Rancangan dan teks bab buku ada di bawah. Hasil akhirmu akan saya tempel ke RUPA EDU, yang otomatis membuat slide interaktif untuk saya, kuis latihan untuk murid, dan berkas impor Canvas (halaman + New Quizzes).

LANGKAH KERJA
1. Bila ada hal penting yang belum jelas (jumlah murid, fasilitas kelas, kebiasaan doa sekolah), tanyakan dulu paling banyak 3 pertanyaan singkat. Bila sudah jelas, langsung kerjakan.
2. Untuk setiap pertemuan, sempurnakan isinya BERDASARKAN TEKS BUKU yang disertakan dan kebutuhan pembuatan karya bab ini:
   - doa sebelum belajar dan doa penutup: doa yang lazim di sekolah Islam di Indonesia. Tulis teks Arab hanya bila kamu yakin benar; selalu sertakan latin, arti, dan sumber. Saya akan memeriksanya;
   - pretest 3–5 soal untuk mengetahui pengetahuan awal;
   - "aktivitas hari ini": langkah dan menitnya (jumlah menit = durasi pertemuan) serta alat yang disiapkan;
   - video pemantik 1–2 buah: HANYA video nyata yang bisa kamu pastikan ada (judul, kanal, durasi, tautan). Bila tidak bisa memastikan, tulis topik videonya di "judul", kosongkan "url", dan isi "kata_kunci" pencarian. JANGAN mengarang tautan;
   - slide materi 5–12 buah: ringkas dengan kata-katamu sendiri (jangan menyalin buku secara panjang), satu gagasan per slide, ada pertanyaan pemantik di beberapa slide, catatan guru untuk penjelasan lisan, dan saran gambar;
   - referensi karya 2–5 buah dengan pembuat, judul, tahun, dan sumber yang bisa dicek. Jangan mengarang karya, tahun, atau sumber;
   - permainan pembelajaran yang relevan, 5–10 menit (boleh memakai Art Lab RUPA EDU; isi "art_lab" dengan salah satu nama lab berikut atau kosongkan: ${LABS.map((l) => `${l.slug} (${l.title.replace('Lab ', '')})`).join(', ')});
   - instruksi kegiatan untuk murid yang jelas dan bertahap;
   - posttest 5–10 soal yang mengukur tujuan pertemuan.
   Semua soal harus bisa dijawab dari teks buku/materi slide. Bahasa sesuai jenjang murid, ramah, bermakna, dan menggembirakan.
3. Slide Canva (statis, bukan interaktif): bila Canva terhubung di percakapan ini, buat satu desain presentasi per pertemuan dengan isi yang sama dengan slide materi (ditambah slide doa, aktivitas hari ini, dan instruksi). Desain bersih, huruf besar terbaca di proyektor, tanpa animasi berlebihan. Setelah jadi, WAJIB baca ulang setiap desain dan cocokkan teksnya satu per satu dengan JSON: doa (persis teks sekolah di atas, jangan diganti doa lain), tujuan, poin, pertanyaan, menit aktivitas, dan instruksi. Pembuat desain Canva sering mengubah atau menghilangkan teks; perbaiki setiap perbedaan dan slide yang kosong sebelum memberi tautan. Gambar buatan AI tidak boleh disebut sebagai karya asli seniman: beri keterangan "ilustrasi". Lalu bagikan sebagai tautan LIHAT dari Bagikan → Salin tautan (bentuk canva.com/design/…/view) dan isi "canva_url". Bila Canva tidak terhubung, kosongkan "canva_url" dan beri tahu saya.
4. Tunjukkan ringkasan per pertemuan dan tandai bagian yang perlu saya periksa (doa, kunci jawaban, tautan).
5. TERAKHIR, tulis SATU blok kode \`\`\`json berisi RUPA-PAKET dengan format persis seperti contoh di bawah. Aturan format:
   - "rupa_paket": 1; "ke" = nomor pertemuan sesuai rancangan;
   - pilihan ganda: 2–6 pilihan, "kunci" berupa HURUF (A, B, C, ...). Benar/salah: "kunci" "benar" atau "salah". Isian: "kunci" berupa daftar jawaban yang diterima;
   - "url" hanya diawali https://, atau kosong; jangan menulis null;
   - setiap video dan referensi wajib punya "judul" (referensi juga "pembuat" dan "sumber"); butir yang tidak lengkap akan dilewati RUPA;
   - JSON harus valid (tanda kutip ganda, tanpa komentar, tanpa koma berlebih).

CONTOH FORMAT RUPA-PAKET:
\`\`\`json
${SKEMA_CONTOH}
\`\`\`

Saya yang memutuskan isi akhir.`;

const quote = (t: string) => `"""\n${t}\n"""`;

/** Paket lengkap (satu bab) atau satu pertemuan (only = indeks 0-based). Tanpa `buku`, paket tetap jadi tanpa teks buku. */
export function planPrompt(p: Plan, title: string, only?: number, buku?: BookTexts): string {
  const id = p.identitas;
  const head = [`# Modul ajar: ${title}`,
    `Identitas: ${id.mapel}, Fase ${id.fase}, Kelas ${id.kelas}, Semester ${id.semester}, ${id.sekolah}. ${p.pertemuan.length} pertemuan × ${id.jp_per_pertemuan} JP × ${id.menit_per_jp} menit.`,
    `Sumber: ${p.sumber.buku}, bab ${p.sumber.bab}${p.sumber.halaman ? `, hlm. ${p.sumber.halaman}` : ''}${p.sumber.penerbit ? ` (${p.sumber.penerbit}${p.sumber.tahun ? `, ${p.sumber.tahun}` : ''})` : ''}.`,
    p.desain.cp ? `Capaian pembelajaran:\n${p.desain.cp}` : '',
    `Tujuan pembelajaran:\n${p.desain.tujuan}`, `Pertanyaan pemantik:\n${p.desain.pemantik}`,
    `Karya akhir bab: ${p.karya.judul}\n${p.karya.deskripsi}\nAlat & bahan: ${p.karya.alat_bahan}`,
    `Rubrik: ${p.rubrik.map((r) => `${r.kriteria} (${r.skor_maks})`).join('; ')}`,
    `Diferensiasi: konten — ${p.diferensiasi.konten}; proses — ${p.diferensiasi.proses}; produk — ${p.diferensiasi.produk}.`].filter(Boolean).join('\n\n');
  const karyaNote = 'Teks buku: pertemuan ini berfokus pada pembuatan karya; gunakan deskripsi karya, rubrik, dan teks bab bila perlu.';
  const noBook = 'Teks buku tidak tersedia di paket ini; gunakan rancangan di atas dan tandai bagian yang perlu saya cocokkan dengan buku.';
  let body: string, babBlock = '';
  if (only === undefined) {
    if (buku?.bab) babBlock = `\n\n## Teks bab dari buku (hlm. ${buku.halamanBab}; sumber utama materi dan soal)\n${quote(buku.bab)}`;
    body = p.pertemuan.map((m, i) => meetingText(m, i + 1, buku?.pertemuan[i] ? `Bagian buku: hlm. ${buku.pertemuan[i]!.halaman} (lihat teks bab di bawah).` : buku?.bab ? karyaNote : noBook)).join('\n\n');
  } else {
    const own = buku?.pertemuan[only];
    const teks = own ? `Teks buku untuk pertemuan ini (hlm. ${own.halaman}; sumber utama materi dan soal):\n${quote(own.teks)}`
      : buku?.bab ? `${karyaNote}\n\nTeks bab (hlm. ${buku.halamanBab}):\n${quote(buku.bab)}` : noBook;
    body = meetingText(p.pertemuan[only]!, only + 1, teks);
  }
  const scope = only === undefined ? `perangkat ajar untuk ${p.pertemuan.length} pertemuan satu bab` : `perangkat ajar untuk pertemuan ke-${only + 1} dari satu bab`;
  return `${INSTRUKSI(scope, id.sekolah)}\n\n---\n\n${head}\n\n## Alur pertemuan\n\n${body}${babBlock}`;
}
