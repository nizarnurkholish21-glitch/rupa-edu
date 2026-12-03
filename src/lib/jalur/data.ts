/** Jalur belajar Desain Muda dan Seni Berdampak. Isi pedagogis ditulis RUPA EDU; perlu ditinjau guru. */
export interface Jalur {
  slug: 'desain-muda' | 'seni-berdampak'; judul: string; ringkas: string; pengantar: string[];
  kaitanCp: string; langkah: { judul: string; isi: string; aktivitas: string }[];
  proyek: { jenjang: 'SD' | 'SMP' | 'SMA/SMK'; judul: string; isi: string }[];
  lab: { slug: string; label: string }[]; karya: string[]; refleksi: string[]; etika: string[];
}

export const JALUR: Record<Jalur['slug'], Jalur> = {
  'desain-muda': {
    slug: 'desain-muda', judul: 'Desain Muda',
    ringkas: 'Belajar merancang solusi visual untuk masalah nyata di sekitar sekolah: poster, logo, kemasan, infografis, dan pola tekstil.',
    pengantar: [
      'Desain adalah seni rupa yang punya tugas: menyampaikan pesan, memudahkan orang, atau membuat benda lebih berguna. Desainer yang baik mulai dari orang yang akan memakai karyanya, bukan dari gambar yang ingin dibuat.',
      'Jalur ini memakai alur berpikir desain (design thinking) yang juga dipakai di perangkat ajar kelas X: berempati, mendefinisikan masalah, mencari ide, membuat purwarupa, lalu menguji ke orang lain.',
    ],
    kaitanCp: 'Elemen Berpikir dan Bekerja Artistik (merencanakan dan memilih alat, bahan, teknik) serta Menciptakan (membuat karya dengan unsur rupa dan prinsip desain).',
    langkah: [
      { judul: 'Berempati', isi: 'Kenali orang yang akan memakai desainmu. Apa yang mereka butuhkan, sukai, atau sulitkan?', aktivitas: 'Wawancarai 3 orang (teman, guru, pedagang kantin) dengan 3 pertanyaan yang sama. Catat jawabannya.' },
      { judul: 'Mendefinisikan', isi: 'Rumuskan masalah dalam satu kalimat: "[siapa] butuh [apa] karena [alasan]".', aktivitas: 'Tulis rumusan masalah di kartu dan tempel di jurnal visual.' },
      { judul: 'Mencari ide', isi: 'Buat sebanyak mungkin gagasan sebelum memilih. Jumlah dulu, kualitas kemudian.', aktivitas: 'Buat 8 sketsa kecil (thumbnail) dalam 8 menit. Pilih 2 terbaik bersama teman.' },
      { judul: 'Membuat purwarupa', isi: 'Wujudkan ide secara cepat dan murah: kertas, spidol, atau aplikasi desain.', aktivitas: 'Buat satu purwarupa ukuran sebenarnya. Perhatikan hierarki: apa yang dilihat pertama, kedua, ketiga.' },
      { judul: 'Menguji', isi: 'Tunjukkan ke pemakai sungguhan. Amati, jangan membela diri.', aktivitas: 'Uji keterbacaan dari jarak 3 meter. Catat 3 masukan, perbaiki, lalu presentasikan versi akhir.' },
    ],
    proyek: [
      { jenjang: 'SD', judul: 'Label kotak pensil kelas', isi: 'Merancang label bergambar untuk tempat alat tulis bersama agar mudah dikembalikan ke tempatnya.' },
      { jenjang: 'SMP', judul: 'Poster aturan laboratorium', isi: 'Merancang poster yang terbaca dalam 5 detik untuk aturan keselamatan di ruang praktik.' },
      { jenjang: 'SMA/SMK', judul: 'Identitas visual UMKM sekitar sekolah', isi: 'Bekerja dengan satu pedagang di sekitar sekolah: logo, kemasan sederhana, dan papan harga. Minta izin dan umpan balik pemilik usaha.' },
    ],
    lab: [{ slug: 'poster', label: 'Poster' }, { slug: 'komposisi', label: 'Komposisi' }, { slug: 'warna', label: 'Warna' }, { slug: 'pola', label: 'Pola' }],
    karya: ['poster', 'logo', 'kemasan', 'infografis', 'motif-tekstil', 'ilustrasi-digital'],
    refleksi: ['Siapa pemakai desainmu, dan apa yang berubah setelah kamu mendengarkan mereka?', 'Keputusan desain mana (warna, huruf, tata letak) yang paling sulit? Mengapa?', 'Apa yang akan kamu ubah bila punya satu minggu lagi?'],
    etika: ['Pakai gambar dan huruf milik sendiri atau yang lisensinya jelas; cantumkan sumbernya.', 'Jangan meniru logo atau merek yang sudah ada.', 'Minta izin sebelum memotret atau menampilkan orang dan usaha mereka.'],
  },
  'seni-berdampak': {
    slug: 'seni-berdampak', judul: 'Seni Berdampak',
    ringkas: 'Memakai karya seni rupa untuk mengajak orang peduli pada isu di sekitar: lingkungan, kebersihan, budaya lokal, atau kebaikan bersama.',
    pengantar: [
      'Karya seni dapat membuat orang berhenti, merasa, dan berpikir. Seni berdampak sengaja dibuat untuk menanggapi isu nyata dan mengajak penonton berbuat sesuatu.',
      'Dampak tidak harus besar. Mural yang membuat teman membuang sampah pada tempatnya, atau pameran kecil yang mengenalkan kriya daerah, sudah termasuk dampak.',
    ],
    kaitanCp: 'Elemen Berdampak: karya seni rupa yang merespons lingkungan dan masyarakat serta memberi dampak positif.',
    langkah: [
      { judul: 'Mengamati isu', isi: 'Cari masalah yang benar-benar terjadi di sekitar sekolah atau rumah.', aktivitas: 'Jalan keliling sekolah 15 menit. Foto atau sketsa 3 hal yang menurutmu perlu diperbaiki (tanpa memotret wajah orang).' },
      { judul: 'Memilih pesan', isi: 'Tentukan satu pesan yang ingin disampaikan dan siapa sasarannya.', aktivitas: 'Tulis pesan dalam satu kalimat ajakan, mis. "Bawa botol minum sendiri".' },
      { judul: 'Merancang karya', isi: 'Pilih medium yang paling cocok untuk tempat dan penontonnya.', aktivitas: 'Buat 2 rancangan dengan medium berbeda (poster, mural, instalasi, video). Pilih satu bersama kelompok.' },
      { judul: 'Berkarya bersama', isi: 'Bagi tugas, siapkan izin lokasi, dan kerjakan dengan aman.', aktivitas: 'Buat jadwal kerja dan daftar alat. Dokumentasikan proses tiap pertemuan.' },
      { judul: 'Menyebarkan dan mengukur', isi: 'Tampilkan karya dan amati tanggapan. Dampak perlu dicatat, bukan ditebak.', aktivitas: 'Kumpulkan tanggapan (buku tamu, 5 wawancara, atau hitung perubahan sederhana) selama satu minggu.' },
    ],
    proyek: [
      { jenjang: 'SD', judul: 'Tempat sampah bergambar', isi: 'Menghias tempat sampah kelas dengan gambar dan tulisan ajakan memilah sampah organik dan anorganik.' },
      { jenjang: 'SMP', judul: 'Instalasi botol plastik', isi: 'Membuat instalasi dari botol bekas yang terkumpul selama satu pekan untuk menunjukkan berapa banyak sampah yang dihasilkan kelas.' },
      { jenjang: 'SMA/SMK', judul: 'Mural nilai sekolah', isi: 'Merancang dan melukis mural kelompok di dinding yang diizinkan sekolah, dengan tema yang dipilih melalui survei warga sekolah.' },
    ],
    lab: [{ slug: 'poster', label: 'Poster' }, { slug: 'komposisi', label: 'Komposisi' }, { slug: 'mozaik', label: 'Mozaik' }, { slug: 'panggung', label: 'Panggung' }],
    karya: ['seni-berdampak', 'mural', 'instalasi', 'bahan-bekas', 'video', 'zine', 'pameran', 'land-art'],
    refleksi: ['Isu apa yang kamu pilih, dan mengapa penting bagi orang di sekitarmu?', 'Bukti apa yang menunjukkan karyamu memberi dampak?', 'Apa yang kamu pelajari dari bekerja dalam kelompok?'],
    etika: ['Minta izin pihak sekolah atau pemilik tempat sebelum memasang karya.', 'Jangan mempermalukan orang atau kelompok tertentu dalam karya.', 'Pakai bahan yang aman dan bersihkan lokasi setelah selesai.'],
  },
};
