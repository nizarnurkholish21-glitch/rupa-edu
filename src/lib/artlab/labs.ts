export const LABS = [
  { slug: 'warna', title: 'Lab Warna', desc: 'Roda warna, warna primer–sekunder–tersier, campur warna, dan harmoni (komplementer, analog, triadik, split-komplementer).', topics: 'Teori warna' },
  { slug: 'perspektif', title: 'Lab Perspektif', desc: 'Garis horizon dan titik hilang. Geser, amati, lalu tebak letak titik hilang pada perspektif satu dan dua titik.', topics: 'Menggambar' },
  { slug: 'komposisi', title: 'Lab Komposisi', desc: 'Susun bentuk untuk mencapai keseimbangan asimetris, penekanan di titik sepertiga, dan irama.', topics: 'Prinsip seni rupa' },
  { slug: 'pola', title: 'Lab Pola', desc: 'Gambar motif di kotak 5×5 dan susun menjadi pola berulang, berselang-seling, simetris, memancar, atau setengah turun.', topics: 'Ragam hias' },
  { slug: 'gelap-terang', title: 'Lab Gelap-Terang', desc: 'Skala nada, arah cahaya, bayangan inti, cahaya pantul, dan bayangan jatuh untuk gambar bentuk.', topics: 'Menggambar' },
  { slug: 'racik-warna', title: 'Tebak Warna', desc: 'Permainan meracik cat merah, kuning, biru, putih, dan hitam sampai sama dengan warna contoh.', topics: 'Permainan' },
  { slug: 'batik', title: 'Lab Membatik', desc: 'Nyorek, nyanting, nyelup, nglorod: proses batik tulis dan tutup-celup untuk beberapa warna.', topics: 'Kriya tekstil' },
  { slug: 'cetak', title: 'Lab Cetak Cukil', desc: 'Cukil papan lalu cetak. Pahami kenapa hasil cetak terbalik dan buat huruf yang terbaca benar.', topics: 'Seni grafis' },
  { slug: 'anyaman', title: 'Lab Anyaman', desc: 'Lungsin dan pakan: anyaman tunggal, kepang, dan silang. Rancang pola sendiri dan uji kekuatannya.', topics: 'Kriya' },
  { slug: 'mozaik', title: 'Mozaik & Simetri', desc: 'Susun kepingan mozaik dan gambar ragam hias simetris dengan cermin 2, 4, atau 8 arah.', topics: 'Praktik' },
] as const;
export type LabSlug = (typeof LABS)[number]['slug'];
