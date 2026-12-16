// Ruang Pameran 3D: tipe dan batas bersama (klien & server). Batas yang sama ditegakkan database.

export const MIN_KARYA = 20;
export const MAX_KARYA = 80;
export const FOTO_SISI_MAKS = 2400;      // piksel sisi terpanjang: tetap tajam saat didekati di ruang 3D
export const FOTO_KUALITAS = 0.86;
export const FOTO_BYTE_MAKS = 3 * 1024 * 1024;
export const GLB_BYTE_MAKS = 15 * 1024 * 1024;
export const FOTO_3D_MAKS = 6;

export const JENIS_2D = ['lukisan', 'gambar', 'grafis', 'fotografi', 'desain', 'poster', 'kolase', 'ilustrasi digital', 'lainnya'] as const;
export const JENIS_3D = ['patung', 'kriya', 'keramik', 'instalasi', 'lainnya'] as const;
export type Dimensi = '2D' | '3D';
export type StatusPameran = 'draf' | 'diajukan' | 'revisi' | 'disetujui' | 'ditolak' | 'diturunkan';

export const STATUS_LABEL: Record<StatusPameran, string> = {
  draf: 'Draf',
  diajukan: 'Menunggu kurator',
  revisi: 'Perlu revisi',
  disetujui: 'Disetujui',
  ditolak: 'Tidak disetujui',
  diturunkan: 'Diturunkan',
};

export interface Pameran {
  id: string; pengaju_id: string; judul: string; tema: string; pengaju_nama: string; pengaju_kategori: 'guru' | 'umum';
  pengaju_instansi: string; pengaju_hp: string; pernyataan_izin: boolean; status: StatusPameran; catatan_kurator: string;
  teks_kuratorial: string; mulai: string | null; selesai: string | null; diajukan_at: string | null; created_at: string;
}

export interface KaryaPameran {
  id: string; pameran_id: string; urutan: number; sumber: 'unggah' | 'jejak'; artwork_id: string | null;
  judul: string; seniman: string; konsep: string; dimensi: Dimensi; jenis: string; media: string; tahun: number | null;
  lebar_cm: number; tinggi_cm: number; dalam_cm: number | null; foto: string[]; model_glb: string | null;
}

export const bolehDiubah = (s: StatusPameran) => s === 'draf' || s === 'revisi';

/** Keadaan tayang pameran yang disetujui, dilihat dari jadwal. */
export function keadaanTayang(p: Pick<Pameran, 'status' | 'mulai' | 'selesai'>, now = Date.now()): 'terjadwal' | 'berjalan' | 'arsip' | null {
  if (p.status !== 'disetujui' || !p.mulai || !p.selesai) return null;
  if (now < Date.parse(p.mulai)) return 'terjadwal';
  return now < Date.parse(p.selesai) ? 'berjalan' : 'arsip';
}

/** Ukuran untuk dibaca manusia, mis. "60 × 80 cm" atau "30 × 30 × 45 cm". */
export function ukuranTeks(k: Pick<KaryaPameran, 'lebar_cm' | 'tinggi_cm' | 'dalam_cm' | 'dimensi'>): string {
  const n = (v: number) => String(Number(v)).replace('.', ',');
  return k.dimensi === '3D' && k.dalam_cm ? `${n(k.lebar_cm)} × ${n(k.dalam_cm)} × ${n(k.tinggi_cm)} cm` : `${n(k.lebar_cm)} × ${n(k.tinggi_cm)} cm`;
}

/** Berkas .glb diawali "glTF" dan versi 2. */
export async function cekGlb(file: File): Promise<string | null> {
  if (!/\.glb$/i.test(file.name)) return 'Model 3D harus berkas .glb.';
  if (file.size > GLB_BYTE_MAKS) return `Model 3D paling besar ${GLB_BYTE_MAKS / 1048576} MB.`;
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const magic = String.fromCharCode(...head.slice(0, 4));
  if (magic !== 'glTF' || head[4] !== 2) return 'Berkas .glb tidak valid (harus glTF 2.0).';
  return null;
}
