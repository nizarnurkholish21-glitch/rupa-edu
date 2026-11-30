/** Patokan proporsi tubuh dalam satuan tinggi kepala (diukur dari puncak kepala). Pendekatan umum untuk menggambar, bukan ukuran medis. */
export const PRESETS = [
  { id: 'balita', label: 'Anak kecil (± 4 kepala)', heads: 4 },
  { id: 'anak', label: 'Anak (± 5–6 kepala)', heads: 5.5 },
  { id: 'remaja', label: 'Remaja (± 7 kepala)', heads: 7 },
  { id: 'dewasa', label: 'Dewasa (± 7,5–8 kepala)', heads: 7.5 },
  { id: 'ideal', label: 'Ideal/heroik (8 kepala)', heads: 8 },
] as const;

export type Landmark = 'dagu' | 'ketiak' | 'pusar' | 'pangkal_paha' | 'lutut' | 'telapak';
export const LANDMARK_LABEL: Record<Landmark, string> = { dagu: 'Dagu', ketiak: 'Ketiak/dada', pusar: 'Pusar (pinggang)', pangkal_paha: 'Pangkal paha (tengah tubuh)', lutut: 'Lutut', telapak: 'Telapak kaki' };

/** Posisi patokan sebagai pecahan tinggi badan (0 = puncak kepala, 1 = telapak). */
export function landmarks(heads: number): Record<Landmark, number> {
  const h = 1 / heads;
  // Tubuh: pangkal paha di pertengahan tinggi badan dewasa; anak-anak kepalanya relatif besar dan kakinya pendek.
  const mid = heads >= 7 ? 0.5 : 0.5 + (7 - heads) * 0.02;
  const dada = Math.min(h * 2, mid - 0.08);
  return { dagu: h, ketiak: dada, pusar: (dada + mid) / 2, pangkal_paha: mid, lutut: mid + (1 - mid) / 2, telapak: 1 };
}
/** Patokan wajah (pecahan tinggi kepala dari puncak): mata di tengah kepala, hidung ¾, mulut ⅘ kira-kira. */
export const FACE = [
  { label: 'Garis rambut', y: 0.12 }, { label: 'Mata (tengah kepala)', y: 0.5 }, { label: 'Ujung hidung', y: 0.72 }, { label: 'Mulut', y: 0.82 }, { label: 'Dagu', y: 1 },
];
