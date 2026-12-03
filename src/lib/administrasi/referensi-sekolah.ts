import type { Tp } from './perencanaan';

/**
 * Referensi perangkat ajar Seni Rupa SMA dari dokumen sekolah (ZIP "Seni Budaya 10/11/12", diterima 3 Des 2026):
 * ATP, Prota, Prosem, KKTP, dan daftar Modul Ajar per kelas. TP di bawah disusun dari tabel Prota (satu baris/unit = satu TP),
 * kalimat TP disalin dari dokumen dengan perbaikan ejaan kecil. Elemen CP dikosongkan karena Prota tidak memetakan elemen.
 * JP mengikuti angka di Prota; guru menyesuaikan dengan JP per minggu sekolah.
 * Catatan: dokumen-dokumen itu mengacu pada CP Keputusan Kepala BSKAP 032/H/KR/2024, yang sudah diganti 046/H/KR/2025.
 */
export type TingkatSma = 'X' | 'XI' | 'XII';
export const TP_SEKOLAH: Record<TingkatSma, Tp[]> = {
  "X": [
    {
      "kode": "10.1",
      "semester": 1,
      "elemen": [],
      "tujuan": "Murid mampu: Mendefinisikan seni rupa dan eksistensinya dalam kehidupan manusia; Menganalisis fungsi seni rupa dalam kehidupan manusia; Pengelompokan perkembangan seni rupa berdasarkan masa perkembangannya (tradisional, modern, kontemporer); Memberi contoh karya-karya seni rupa berdasarkan masa perkembangannya.",
      "materi": "Pengenalan Seni Rupa di Sekitar Kita: Definisi Seni Rupa; Fungsi Seni Rupa dalam Kehidupan Manusia.; Klasifikasi Karya Seni Rupa Berdasarkan Waktu Perkembangannya; Contoh Karya Seni Rupa Berdasarkan Waktu Perkembangannya",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 1,
      "sumber": "ATP dan Prota Seni Rupa Fase E kelas X, dokumen perangkat sekolah"
    },
    {
      "kode": "10.2",
      "semester": 1,
      "elemen": [],
      "tujuan": "Murid mampu: Mendeskripsikan karya seni rupa yang diamati dengan tepat; Menganalisis karya seni rupa menggunakan metode apresiasi seni berdasarkan hasil pengamatan dengan baik; Menginterpretasi karya seni rupa berdasarkan pengetahuan dan pengalaman yang dimilikinya; Menilai karya seni rupa berdasarkan kriteria kualitas karya yang telah dipelajarinya; Mempresentasikan hasil pengamatan berdasarkan tahapan pembelajaran kritik dengan tepat; Menguraikan contoh ruang publikasi karya seni yang ada di lingkungan sekitarnya.",
      "materi": "Mengamati dan Mendeskripsikan Karya Seni Rupa: Pengalaman Mengamati Karya Seni Rupa; Mendeskripsikan dan Menganalisis Karya Seni Rupa; Tempat Mengapresiasi Karya Seni Rupa; Cara Mengapresiasi Karya Seni Rupa",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 1,
      "sumber": "ATP dan Prota Seni Rupa Fase E kelas X, dokumen perangkat sekolah"
    },
    {
      "kode": "10.3",
      "semester": 1,
      "elemen": [],
      "tujuan": "Murid mampu: Mendefinisikan fungsi, unsur dan ragam karya dua dimensi; Mengenal bahan dan teknik dalam pembuatan karya dua dimensi; Menganalisis potensi bahan dari sekitar yang bisa digunakan untuk membuat karya dua dimensi; Membuat karya percobaan menggunakan bahan dari sekitar; Mengevaluasi hasil karya percobaan.",
      "materi": "Pengenalan Bahan dan Aneka Teknik Berkarya: Definisi, Fungsi, Unsur dan Ragam Karya Dua Dimensi; Bahan dan Alat Dalam Karya Dua Dimensi; Membuat Karya Dua Dimensi dari Bahan Sekitar",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 3,
      "sumber": "ATP dan Prota Seni Rupa Fase E kelas X, dokumen perangkat sekolah"
    },
    {
      "kode": "10.4",
      "semester": 1,
      "elemen": [],
      "tujuan": "Murid mampu: Mengkonsepsikan eksplorasi dan eksperimentasi dalam berkarya seni rupa; Memilih aktivitas untuk mengenal alat, teknik, proses dan teknologi yang akan dipakai dalam berkarya.",
      "materi": "Konsep Eksplorasi dan Eksperimentasi Karya Seni Rupa: Konsep Eksperimentasi dan Eksplorasi dalam Membuat Karya Seni Rupa; Penggunaan Alat dan Bahan dalam Membuat Karya Seni Rupa; Penggunaan Elemen Seni Rupa dalam Membuat Karya Seni Rupa",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 2,
      "sumber": "ATP dan Prota Seni Rupa Fase E kelas X, dokumen perangkat sekolah"
    },
    {
      "kode": "10.5",
      "semester": 1,
      "elemen": [],
      "tujuan": "Murid mampu: Mampu memilih bahan dan teknik berkarya dua dimensi; Mampu merealisasikan konsep karya dua dimensi; Mampu menyelesaikan pembuatan karya dua dimensi sebagai tugas akhir untuk semester ganjil.",
      "materi": "Kreasi Karya Seni Rupa Dua Dimensi: Menentukan Alat, Bahan dan Teknik untuk Membuat Karya Dua Dimensi; Merealisasikan Konsep Karya Dua Dimensi dengan Bahan,Alat dan Teknik yang Dipilih; Penilaian dan Evaluasi Akhir Semester Ganjil",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 2,
      "sumber": "ATP dan Prota Seni Rupa Fase E kelas X, dokumen perangkat sekolah"
    },
    {
      "kode": "10.6",
      "semester": 2,
      "elemen": [],
      "tujuan": "Murid mampu: Menjelaskan konsep dokumentasi jurnal visual; Menguraikan tujuan dokumentasi berkarya dalam jurnal visual; Memilih teknik dokumentasi yang dibutuhkan dalam mendokumentasikan karya seni rupa dengan tepat; Mendokumentasikan proses produksi berkarya menggunakan kosa kata seni rupa yang sesuai.",
      "materi": "Merekam Pengalaman, Proses Kreatif, dan Referensi Karyanya dalam Jurnal Visual: Konsep Dokumentasi dan Jurnal Visual; Tujuan Mendokumentasi Karya Seni Rupa; Teknik Dokumentasi Karya Seni Rupa; Ragam dan Bentuk Informasi untuk Dokumentasi",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 2,
      "sumber": "ATP dan Prota Seni Rupa Fase E kelas X, dokumen perangkat sekolah"
    },
    {
      "kode": "10.7",
      "semester": 2,
      "elemen": [],
      "tujuan": "Murid mampu: Menjelaskan konsep Design Thinking berdasarkan isu yang diamati; Menguraikan tahapan berpikir kritis untuk mengatasi permasalahan; Memberikan contoh implementasi berpikir kritis melalui pendekatan Design Thinking; Mempresentasikan isu dan kondisi permasalahan yang ada di lingkungan sekitar.",
      "materi": "Aplikasi Seni dan Desain dalam Kehidupan Sehari-hari: Konsep Design Thinking; Tahapan Berpikir Kritis Untuk Mengatasi Permasalahan; Implementasi Berpikir Kritis Melalui Pendekatan Design Thinking; Mempresentasikan Isu dan Kondisi Permasalahan di Lingkungan Sekitar",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 2,
      "sumber": "ATP dan Prota Seni Rupa Fase E kelas X, dokumen perangkat sekolah"
    },
    {
      "kode": "10.8",
      "semester": 2,
      "elemen": [],
      "tujuan": "Murid mampu: Menyusun konsep berkarya berdasarkan isu-isu yang dihadapi dengan menggunakan konsep dan tahapan Design Thinking; Menguraikan implementasi tahapan Design Thinking (berempati, definisi, Ideasi, Prototipe dan Uji Publik) dalam proses pembuatan mockup/prototipe/sketsa awal; Merancang mockup/prototipe/sketsa awal berdasarkan isu-isu yang dipilih untuk diatasi melalui penerapan Design Thinking.",
      "materi": "Membuat Mockup/Prototipe/Sketsa Awal: Implementasi Tahapan Design Thinking dalam Proses PembuatanMockup/Prototipe/Sketsa; Praktek Pembuatan Mockup/Prototipe/Sketsa Awal; Uji Publik",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 2,
      "sumber": "ATP dan Prota Seni Rupa Fase E kelas X, dokumen perangkat sekolah"
    },
    {
      "kode": "10.9",
      "semester": 2,
      "elemen": [],
      "tujuan": "Murid mampu: Mendefinisikan seni terpadu melalui kegiatan tanya jawab; Menjelaskan tujuan pembelajaran terpadu melalui berkarya seni; Menjelaskan konsep pembelajaran seni terpadu connected, webbed, integreted; Menganalisis karya seni rupa dengan menggunakan disiplin ilmu lain yang relevan; Menghubungkan isu dengan disiplin ilmu lain melalui karya seni terpadu.",
      "materi": "Model Pembelajaran Seni Terpadu: Definisi Seni Terpadu; Tujuan Implementasi Seni Terpadu; Konsep dan Model Pembelajaran Seni Terpadu; Contoh Karya Seni Terpadu; Menganalisis Karya Seni Rupa dengan Model Pembelajaran Terpadu",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 1,
      "sumber": "ATP dan Prota Seni Rupa Fase E kelas X, dokumen perangkat sekolah"
    },
    {
      "kode": "10.10",
      "semester": 2,
      "elemen": [],
      "tujuan": "Murid mampu: Mendefinisikan publikasi karya seni rupa; Menjelaskan fungsi publikasi karya seni rupa bagi masyarakat; Membandingkan jenis publikasi seni rupa luar jaringan dan dalam jaringan; Merancang persiapan publikasi karya seni rupa; Memilih media untuk melaksanakan publikasi karya seni rupa kepada publik dengan tepat.",
      "materi": "Publikasi Karya Seni Rupa: Definisi Publikasi Karya Seni Rupa; Fungsi Publikasi Karya Seni Rupa; Jenis Publikasi Karya Seni Rupa; Merancang Persiapan Publikasi Karya Seni Rupa; Memilih Media untuk Melaksanakan Publikasi Karya Seni Rupa",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa Fase E kelas X, dokumen perangkat sekolah"
    }
  ],
  "XI": [
    {
      "kode": "11.1",
      "semester": 1,
      "elemen": [],
      "tujuan": "Murid mampu: Menemukan sebuah permasalahan sosial atau lingkungan di sekolahnya; Mengumpulkan informasi yang dibutuhkan untuk memahami masalah tersebut; Mengidentifikasi masalah menggunakan teknik peta konsep (mind mapping); Menunjukkan kerjasama kelompok dalam melakukan kegiatan ; Mendokumentasikan permasalahan tersebut.",
      "materi": "Memahami Masalah di Lingkungan Sekitar Sekolah",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XI, dokumen perangkat sekolah"
    },
    {
      "kode": "11.2",
      "semester": 1,
      "elemen": [],
      "tujuan": "Murid mampu: Merancang karya seni rupa untuk mengatasi masalah yang sudah diidentifikasi sebelumnya; Menunjukan kerjasama kelompok dalam melakukan kegiatan ; Mendokumentasikan permasalahan tersebut.",
      "materi": "Perancangan Karya Seni Rupa",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XI, dokumen perangkat sekolah"
    },
    {
      "kode": "11.3",
      "semester": 1,
      "elemen": [],
      "tujuan": "Murid mampu: Menunjukkan kemampuan menggunakan alat dan media dengan baik dan benar, tanpa ada kecelakaan kerja; Menghasilkan karya yang sesuai dengan perencanaan minimal 90% (toleransi penyimpangan 10 % untuk menyesuaikan dengan perkembangan kreatifitas pada saat pengerjaan); Menunjukan kerjasama kelompok dalam melakukan kegiatan ; Menunjukkan tertib kerja meliputi persiapan, pelaksanaan, dan pengakhiran dengan menjaga kebersihan lingkungan kerja.",
      "materi": "Membuat Karya Seni Rupa",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XI, dokumen perangkat sekolah"
    },
    {
      "kode": "11.4",
      "semester": 1,
      "elemen": [],
      "tujuan": "Murid mampu: Menyusun materi presentasi dari seluruh proses kreatif berkarya dengan susunan materi yang baik dengan menggunakan kosa kata seni rupa dengan tepat; Mempresentasikan proyek berkarya seni rupa dengan susunan yang baik dan menggunakan kosa kata seni rupa yang benar; Memberikan argumentasi dengan logis tentang proyek karyanya.",
      "materi": "Menyusun Bahan Presentasi Proses Kreatif Berkarya; Presentasi Proses Kreatif Berkarya",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 8,
      "sumber": "ATP dan Prota Seni Rupa kelas XI, dokumen perangkat sekolah"
    },
    {
      "kode": "11.5",
      "semester": 1,
      "elemen": [],
      "tujuan": "Murid mampu: Menyatakan secara lisan atau tertulis tentang apa yang dialami dan dirasakan ketika mengapresiasi sebuah karya seni rupa; Mempraktikan salah satu jenis apresiasi karya seni rupa.",
      "materi": "Apresiasi Seni Rupa",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XI, dokumen perangkat sekolah"
    },
    {
      "kode": "11.6",
      "semester": 1,
      "elemen": [],
      "tujuan": "Murid mampu: Menunjukkan keanekaragaman budaya Indonesia melalui wujud visualnya; Menjelaskan salah satu peninggalan budaya dari periode jaman tertentu; Menerangkan pengertian budaya visual melalui contoh yang diambil dari lingkungan sekitarnya; Mengidentifikasi elemen rupa, bahan, dan teknik pada karya rupa dari khazanah tradisi; Menjelaskan pengertian seni rupa modern Indonesia dengan benar; Menginterpretasikan karya berdasarkan pengamatan pada elemen rupa, tema, dan pesan pada karya; Menentukan pilihan karya yang akan dijadikan inspirasi berkarya.",
      "materi": "Apresiasi Seni Rupa Indonesia",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XI, dokumen perangkat sekolah"
    },
    {
      "kode": "11.7",
      "semester": 1,
      "elemen": [],
      "tujuan": "Murid mampu: Mengeksplorasi gagasan berkarya berdasarkan apresiasi karya seni rupa Indonesia sebagai rujukan; Mengkombinasikan gagasan sendiri dengan karya rujukan; Memilih dan menyiapkan media berkarya dengan baik.",
      "materi": "Membuat Karya Seni Rupa yang Dikembangkan dari Hasil Apresiasi",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XI, dokumen perangkat sekolah"
    },
    {
      "kode": "11.8",
      "semester": 1,
      "elemen": [],
      "tujuan": "Murid mampu: Menunjukkan sikap apresiatif ditandai dengan mencari tahu tentang gagasan karya; Memberikan penilaian pada karya teman.",
      "materi": "Apresiasi Karya Seni Rupa Teman Sekelas",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XI, dokumen perangkat sekolah"
    },
    {
      "kode": "11.9",
      "semester": 2,
      "elemen": [],
      "tujuan": "Murid mampu: Menjelaskan tentang Teori Kreativitas; Mengkategorikan minimal 3 ciri perilaku/sikap kreatif; Menguraikan tahapan proses kreatif dengan urutan yang benar.",
      "materi": "Mengenal Proses Kreatif",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XI, dokumen perangkat sekolah"
    },
    {
      "kode": "11.10",
      "semester": 2,
      "elemen": [],
      "tujuan": "Murid mampu: Mengidentifikasi jenis jenis karya seni rupa dua dimensi; Mengeksplorasi gagasan, media dan teknik seni rupa sesuai proses kreatif berkarya; Menunjukan hasil eksplorasi ide, teknik dan media karya dua dimensi; Menganalisis konsep ide hasil eksplorasi menjadi sebuah acuan untuk berkarya seni rupa dua dimensi ekspresi personal.",
      "materi": "Eksplorasi Ide, Teknik, dan Media Dua Dimensi",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XI, dokumen perangkat sekolah"
    },
    {
      "kode": "11.11",
      "semester": 2,
      "elemen": [],
      "tujuan": "Murid mampu: Mengembangkan gagasan berkarya dengan membuat 3 (tiga) buah sketsa alternatif; Menentukan karya sketsa terpilih untuk dibuat karya dua dimensi sebagai karya ekspresif personal; Merealisasikan konsep karya dua dimensi ekspresif personal; Menyelesaikan karya dua dimensi ekspresif personal; Membuat portofolio proses pembuatan karya.",
      "materi": "Membuat Karya Dua Dimensi",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XI, dokumen perangkat sekolah"
    },
    {
      "kode": "11.12",
      "semester": 2,
      "elemen": [],
      "tujuan": "Murid mampu: Melakukan presentasi karya sesuai dengan tahapan teknik presentasi proses karya seni rupa dua dimensi; Mengkomunikasikan karya seni rupa dua dimensi yang telah dibuat nya melalui presentasi karya, sehingga peserta didik dapat berargumentasi terhadap pertanyaan yang bersandar pada teknik apresiasi yang baik dan benar.",
      "materi": "Presentasi Karya",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XI, dokumen perangkat sekolah"
    },
    {
      "kode": "11.13",
      "semester": 2,
      "elemen": [],
      "tujuan": "Murid mampu: Mendeskripsikan bagan proses komunikasi gambar dengan benar; Mengidentifikasi pesan dalam karya ilustrasi; Menjelaskan fungsi seni rupa sebagai sarana praktik komunikasi.",
      "materi": "Komunikasi Gambar",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XI, dokumen perangkat sekolah"
    },
    {
      "kode": "11.14",
      "semester": 2,
      "elemen": [],
      "tujuan": "Murid mampu: Menemukan manfaat atas kehadiran seni rupa dalam menunjang mata pelajaran lain yang sedang atau pernah dipelajari; Menentukan topik/ materi mata pelajaran lain untuk dibuat karya penunjangnya.",
      "materi": "Memilih Materi Mata Pelajaran Lain",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XI, dokumen perangkat sekolah"
    },
    {
      "kode": "11.15",
      "semester": 2,
      "elemen": [],
      "tujuan": "Murid mampu: Mengenal ilustrasi deskriptif; Mengidentifikasi karya ilustrasi deskriptif; Membuat karya ilustrasi deskriftif yang menunjang keilmuan lain; Mendokumentasikan seluruh proses pembuatan karya ilustrasi deskriptif yang menunjang keilmuan lain; Melakukan uji public dengan mengundang guru mata pelajaran yang bersangkutan untuk melakukan review.",
      "materi": "Membuat Ilustrasi Deskriptif",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XI, dokumen perangkat sekolah"
    },
    {
      "kode": "11.16",
      "semester": 2,
      "elemen": [],
      "tujuan": "Murid mampu: Mempublikasikan karyanya dalam 2 (dua) pilihan , yaitu Publikasi offline dan Publikasi online melalui media sosial; Membuat Poster Publikasi Karya.",
      "materi": "Publikasi Karya",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XI, dokumen perangkat sekolah"
    }
  ],
  "XII": [
    {
      "kode": "12.1",
      "semester": 1,
      "elemen": [],
      "tujuan": "Murid mampu: Mendefinisikan seni rupa dalam kehidupan sehari hari; Menganalisis fungsi seni rupa terapan dalam kehidupan manusia; Mengelompokkan karya seni rupa terapan dalam kehidupan sehari-hari berdasarkan macamnya; Menjelaskan contoh karya-karya seni rupa terapan yang terdapat dalam kehidupan sehari-hari.",
      "materi": "Pengenalan Seni dan Keseharian",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XII, dokumen perangkat sekolah"
    },
    {
      "kode": "12.2",
      "semester": 1,
      "elemen": [],
      "tujuan": "Murid mampu: Mengenal berbagai alat, bahan dan para seniman (perajin) dalam penciptaan karya seni rupa terapan; Mengelompokan dan menganalisis karya seni rupa terapan dalam kehidupan sehari-hari berdasarkan macamnya; Membuat jurnal visual dalam bentuk moodboard tentang seni rupa terapan menggunakan berbagai sumber dan pengetahuan yang dialami sehari-hari.",
      "materi": "Pengelompokan Karya Seni Kriya Terapan",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XII, dokumen perangkat sekolah"
    },
    {
      "kode": "12.3",
      "semester": 1,
      "elemen": [],
      "tujuan": "Murid mampu: Membuat gambar rancangan tentang gagasan ciptaannya; Menentukan, memilih dan menemukan secara mandiri alat dan bahan yang sesuai kebutuhan kegiatan penciptaannya; Mengeksplorasi dan bereksperimen dengan alat dan bahan untuk mencapai ekspektasi gagasan penciptaannya.",
      "materi": "Penciptaan Karya Kriya",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 6,
      "sumber": "ATP dan Prota Seni Rupa kelas XII, dokumen perangkat sekolah"
    },
    {
      "kode": "12.4",
      "semester": 1,
      "elemen": [],
      "tujuan": "Murid mampu: Menjelaskan tujuan penciptaan, alat dan bahan, serta proses pembuatan karyanya di depan kelas atau umum; Mampu mengevaluasi proses penciptaan yang dilaksanakan; Merefleksikan kembali pemahaman konsep dan hasil akhir karya; Mendapat inspirasi konsep, bentuk, cara pengolahan alat dan bahan dari karya teman-teman lain yang dipresentasikan.",
      "materi": "Apresiasi Karya",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XII, dokumen perangkat sekolah"
    },
    {
      "kode": "12.5",
      "semester": 1,
      "elemen": [],
      "tujuan": "Murid mampu: Menjelaskan, mengelompokkan dan menganalisis manfaat desain dalam kehidupan sehari-hari; Mengenal desainer-desainer Indonesia dan karyanya; Menganalisis perkembangan desain berdasarkan jenis, konsep, dan latar belakang terciptanya desain; Merancang dan membuat infografis.",
      "materi": "Dasar dan Fungsi Desain dalam Kehidupan Sehari-hari",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 2,
      "sumber": "ATP dan Prota Seni Rupa kelas XII, dokumen perangkat sekolah"
    },
    {
      "kode": "12.6",
      "semester": 2,
      "elemen": [],
      "tujuan": "Murid mampu: Membuat gambar rancangan tentang gagasan ciptaannya dalam bentuk gambar desain; Menentukan, memilih dan menemukan secara mandiri alat dan bahan yang sesuai kebutuhan kegiatan penciptaannya; Mengeksplorasi dan bereksperimen dengan alat dan bahan untuk mencapai ekspektasi gagasan penciptaannya; Mengevaluasi hasil karya ciptaannya untuk membuat karya ciptaan yang lebih baik di kemudian hari.",
      "materi": "Penciptaan Desain",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 2,
      "sumber": "ATP dan Prota Seni Rupa kelas XII, dokumen perangkat sekolah"
    },
    {
      "kode": "12.7",
      "semester": 2,
      "elemen": [],
      "tujuan": "Murid mampu: Memahami konsep dasar ilustrasi naratif; Merancang konsep ilustrasi yang dikolaborasikan dengan materi dari mata pelajaran lain yang sedang berlangsung; Merancang sketsa ilustrasi sesuai konsep; Merealisasikan konsep sketsa ilustrasi.",
      "materi": "Penciptaan Seni Ilustrasi",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XII, dokumen perangkat sekolah"
    },
    {
      "kode": "12.8",
      "semester": 2,
      "elemen": [],
      "tujuan": "Murid mampu: Memahami konsep dasar karya terapan tiga dimensi; Merancang konsep karya tiga dimensi yang dikolaborasikan dengan mata pelajaran lain; Merancang desain karya tiga dimensi sesuai konsep; Merealisasikan konsep karya terapan tiga dimensi.",
      "materi": "Penciptaan Karya Seni Rupa Terapan Tiga Dimensi",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XII, dokumen perangkat sekolah"
    },
    {
      "kode": "12.9",
      "semester": 2,
      "elemen": [],
      "tujuan": "Murid mampu: Mengetahui proses publikasi karya; Mengetahui jenis-jenis publikasi karya; Membuat katalog publikasi karya.",
      "materi": "Publikasi Karya Seni Rupa",
      "kegiatan": "",
      "asesmen": "",
      "karya": "",
      "jp": 4,
      "sumber": "ATP dan Prota Seni Rupa kelas XII, dokumen perangkat sekolah"
    }
  ]
};

/** Judul Modul Ajar (Deep Learning) dari dokumen sekolah per kelas. */
export const MODUL_SEKOLAH: Record<TingkatSma, string[]> = {
  "X": [
    "Unit 1 Pengenalan Seni Rupa di Sekitar Kita",
    "Unit 2 Mengamati dan Mendeskripsikan Karya Seni Rupa",
    "Unit 3 Pengenalan Bahan dan Aneka Teknik Berkarya",
    "Unit 4 Konsep Eksplorasi dan Eksperimentasi Karya Seni Rupa",
    "Unit 5 Kreasi Karya Seni Rupa Dua Dimensi",
    "Unit 6 Merekam Pengalaman, Proses Kreatif, dan Referensi Karyanya dalam Jurnal Visual",
    "Unit 7 Aplikasi Seni dan Desain dalam Kehidupan Sehari-hari",
    "Unit 8 Membuat Mockup/Prototipe/Sketsa Awal",
    "Unit 9 Model Pembelajaran Seni Terpadu",
    "Unit 10 Publikasi Karya Seni Rupa"
  ],
  "XI": [
    "Unit 1 Menciptakan Karya Seni Rupa",
    "Unit 2 Apresiasi Seni Rupa",
    "Unit 3 Membuat Karya Seni Rupa",
    "Unit 4 Membuat Karya Ekspresi Personal",
    "Unit 5 Ilustrasi Deskriptif"
  ],
  "XII": [
    "Unit 1 Pengenalan Seni dan Keseharian",
    "Unit 2 Pengelompokan Karya Seni Kriya Terapan",
    "Unit 3 Penciptaan Karya Kriya",
    "Unit 4 Apresiasi Karya",
    "Unit 5 Dasar dan Fungsi Desain dalam Kehidupan Sehari-hari",
    "Unit 6 Desain dalam Kehidupan Sehari-hari",
    "Unit 7 Penciptaan Seni Ilustrasi",
    "Unit 8 Penciptaan Karya Seni Rupa Terapan",
    "Unit 9 Publikasi Karya Seni Rupa"
  ]
};

export const DOKUMEN_SEKOLAH: Record<TingkatSma, string[]> = {
  X: ['CP Fase E (BSKAP 032/H/KR/2024)', 'ATP Fase E', 'Prota Fase E', 'Prosem Fase E', 'KKTP Fase E', '10 Modul Ajar', 'Buku Panduan Guru Seni Rupa X (2021)'],
  XI: ['CP Fase F (BSKAP 032/H/KR/2024)', 'ATP kelas XI', 'Program Tahunan kelas XI', 'KKTP kelas XI', '5 Modul Ajar', 'Buku Panduan Guru Seni Rupa XI (2021)'],
  XII: ['CP Fase F (BSKAP 032/H/KR/2024)', 'ATP Fase F', 'Prota', 'Prosem', 'KKTP', '9 Modul Ajar'],
};

export const isTingkatSma = (t: string): t is TingkatSma => t === 'X' || t === 'XI' || t === 'XII';
