export type Visibility = 'pribadi' | 'sekolah' | 'publik';
export const VISIBILITY: Record<Visibility, { label: string; info: string }> = {
  pribadi: { label: 'Pribadi', info: 'Hanya kamu, gurumu, dan orang tua/walimu.' },
  sekolah: { label: 'Sekolah', info: 'Juga terlihat oleh warga sekolahmu yang masuk ke RUPA EDU.' },
  publik: { label: 'Publik (galeri)', info: 'Tampil di Galeri untuk semua orang setelah dikurasi guru dan disetujui orang tua/wali. Nama asli dan sekolahmu tidak ditampilkan.' },
};
export interface Artwork {
  id: string; owner_id: string; school_id: string | null; title: string; description: string; technique: string; materials: string;
  made_on: string | null; images: string[]; submission_id: string | null; visibility: Visibility; public_credit: string;
  curation: 'belum' | 'menunggu' | 'disetujui' | 'ditolak'; curation_note: string | null; curated_at: string | null;
  guardian_ok_at: string | null; published_at: string | null; hidden_at?: string | null; hidden_reason?: string | null; created_at: string; updated_at: string;
}
export interface PublicArtwork { id: string; title: string; description: string; technique: string; materials: string; made_on: string | null; images: string[]; credit: string; published_at: string }

/** Ringkasan status tayang untuk ditampilkan ke siswa/wali/guru. */
export function publishStatus(a: Pick<Artwork, 'visibility' | 'curation' | 'guardian_ok_at' | 'published_at' | 'curation_note' | 'hidden_at'>, hasGuardianRule = true): { label: string; tone: 'ok' | 'off' | 'kind'; steps: { label: string; done: boolean }[] } {
  if (a.visibility !== 'publik') return { label: VISIBILITY[a.visibility].label, tone: 'kind', steps: [] };
  const steps = [
    { label: 'Diajukan ke galeri', done: true },
    { label: a.curation === 'ditolak' ? 'Kurasi guru: belum disetujui' : 'Dikurasi guru', done: a.curation === 'disetujui' },
    ...(hasGuardianRule ? [{ label: 'Disetujui orang tua/wali', done: Boolean(a.guardian_ok_at) }] : []),
  ];
  if (a.hidden_at) return { label: 'Disembunyikan (laporan)', tone: 'off', steps };
  if (a.published_at) return { label: 'Tayang di Galeri', tone: 'ok', steps };
  if (a.curation === 'ditolak') return { label: 'Perlu diperbaiki', tone: 'off', steps };
  return { label: 'Menunggu persetujuan', tone: 'off', steps };
}
