import { z } from 'zod';

const T = (max: number) => z.string().max(max);
export const Activity = z.object({ menit: z.number().int().min(0).max(240), isi: T(4000) });
export const Meeting = z.object({
  judul: T(160), tujuan: T(1500), halaman: T(60),
  pembukaan: Activity, inti: Activity, penutup: Activity,
  pengalaman: z.array(z.enum(['memahami', 'mengaplikasi', 'merefleksi'])).max(3),
  asesmen: T(1500), lkpd: T(3000),
  // Perangkat ajar per pertemuan (untuk slide/Canvas): diisi guru atau disempurnakan dengan Claude.
  perangkat: z.object({
    pretest: T(2000), slide_aktivitas: T(2000), video_pemantik: T(1000), slide_materi: T(4000),
    referensi_karya: T(2000), games: T(1500), posttest: T(3000), instruksi: T(2000),
  }).default({ pretest: '', slide_aktivitas: '', video_pemantik: '', slide_materi: '', referensi_karya: '', games: '', posttest: '', instruksi: '' }),
});
export const RubricRow = z.object({ kriteria: T(80), skor_maks: z.number().int().min(1).max(100), sangat_baik: T(300), baik: T(300), cukup: T(300), perlu_bimbingan: T(300) });

export const Plan = z.object({
  versi: z.literal(1),
  identitas: z.object({ penyusun: T(120), sekolah: T(160), mapel: T(80), fase: T(10), kelas: T(20), semester: T(20), tahun: T(20), jp_per_pertemuan: z.number().int().min(1).max(6), menit_per_jp: z.number().int().min(20).max(60) }),
  sumber: z.object({ buku: T(300), bab: T(300), halaman: T(60), penerbit: T(200), tahun: T(10) }),
  identifikasi: z.object({ kesiapan: T(2000), karakteristik_materi: T(2000), dpl: z.array(T(60)).max(8) }),
  desain: z.object({ cp: T(3000), tujuan: T(3000), topik_kontekstual: T(1500), lintas_disiplin: T(1500), praktik_pedagogis: T(1500), kemitraan: T(1000), lingkungan: T(1000), digital: T(1500), pemahaman_bermakna: T(1500), pemantik: T(1500) }),
  karya: z.object({ jenis: T(40), judul: T(160), deskripsi: T(3000), alat_bahan: T(2000) }),
  pertemuan: z.array(Meeting).min(1).max(8),
  asesmen: z.object({ awal: T(2000), proses: T(2000), akhir: T(2000) }),
  rubrik: z.array(RubricRow).min(1).max(8),
  diferensiasi: z.object({ konten: T(1500), proses: T(1500), produk: T(1500), bantuan: T(1500), pengayaan: T(1500) }),
  remedial: T(1500),
  refleksi: z.object({ murid: T(1500), guru: T(1500) }),
  lampiran: z.object({ bahan_bacaan: T(2000), glosarium: T(3000), pustaka: T(2000) }),
});
export type Plan = z.infer<typeof Plan>;
export type Meeting = z.infer<typeof Meeting>;

export const DPL = ['Keimanan dan ketakwaan kepada Tuhan YME', 'Kewargaan', 'Penalaran kritis', 'Kreativitas', 'Kolaborasi', 'Kemandirian', 'Kesehatan', 'Komunikasi'] as const;
