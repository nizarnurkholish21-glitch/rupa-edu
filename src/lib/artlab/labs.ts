export const LABS = [
  { slug: 'warna', title: 'Lab Warna', desc: 'Roda warna, warna primer–sekunder–tersier, campur warna, dan harmoni (komplementer, analog, triadik, split-komplementer).', topics: 'Teori warna' },
  { slug: 'perspektif', title: 'Lab Perspektif', desc: 'Garis horizon dan titik hilang. Geser, amati, lalu tebak letak titik hilang pada perspektif satu dan dua titik.', topics: 'Menggambar' },
  { slug: 'komposisi', title: 'Lab Komposisi', desc: 'Susun bentuk untuk mencapai keseimbangan asimetris, penekanan di titik sepertiga, dan irama.', topics: 'Prinsip seni rupa' },
  { slug: 'pola', title: 'Lab Pola', desc: 'Gambar motif di kotak 5×5 dan susun menjadi pola berulang, berselang-seling, simetris, memancar, atau setengah turun.', topics: 'Ragam hias' },
] as const;
export type LabSlug = (typeof LABS)[number]['slug'];
