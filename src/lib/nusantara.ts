export const CULTURE_LABEL: Record<string, string> = {
  motif: 'Motif & ragam hias', kriya: 'Kriya', tekstil: 'Tekstil', arsitektur: 'Arsitektur', seni_pertunjukan: 'Seni pertunjukan', museum: 'Museum', tokoh: 'Tokoh', teknik: 'Teknik',
};

/** 38 provinsi, dikelompokkan per wilayah, ditambah entri tingkat nasional. */
export const WILAYAH: { nama: string; provinsi: string[] }[] = [
  { nama: 'Sumatera', provinsi: ['Aceh', 'Sumatera Utara', 'Sumatera Barat', 'Riau', 'Kepulauan Riau', 'Jambi', 'Sumatera Selatan', 'Kepulauan Bangka Belitung', 'Bengkulu', 'Lampung'] },
  { nama: 'Jawa', provinsi: ['DKI Jakarta', 'Jawa Barat', 'Banten', 'Jawa Tengah', 'DI Yogyakarta', 'Jawa Timur'] },
  { nama: 'Bali & Nusa Tenggara', provinsi: ['Bali', 'Nusa Tenggara Barat', 'Nusa Tenggara Timur'] },
  { nama: 'Kalimantan', provinsi: ['Kalimantan Barat', 'Kalimantan Tengah', 'Kalimantan Selatan', 'Kalimantan Timur', 'Kalimantan Utara'] },
  { nama: 'Sulawesi', provinsi: ['Sulawesi Utara', 'Gorontalo', 'Sulawesi Tengah', 'Sulawesi Barat', 'Sulawesi Selatan', 'Sulawesi Tenggara'] },
  { nama: 'Maluku & Papua', provinsi: ['Maluku', 'Maluku Utara', 'Papua', 'Papua Barat', 'Papua Barat Daya', 'Papua Tengah', 'Papua Pegunungan', 'Papua Selatan'] },
];
export const NASIONAL = 'Nasional';
export const PROVINSI = WILAYAH.flatMap((w) => w.provinsi);
export const isDaerah = (d: string | undefined): d is string => !!d && (d === NASIONAL || PROVINSI.includes(d));
