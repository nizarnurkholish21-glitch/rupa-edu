// Rubrik penilaian tugas: daftar kriteria dengan skor maksimal. Murni (tanpa server/browser) agar bisa diuji.

export interface RubricItem { kriteria: string; skor_maks: number; deskripsi: string }
export interface RubricScore { kriteria: string; skor: number }

const MAX_ITEMS = 10;

/** Membaca baris rubrik dari formulir: kriteria_0, skor_0, deskripsi_0, … Baris kosong diabaikan. */
export function rubricFromForm(fd: FormData): RubricItem[] {
  const out: RubricItem[] = [];
  for (let i = 0; i < MAX_ITEMS; i++) {
    const kriteria = String(fd.get(`kriteria_${i}`) ?? '').trim();
    const skor = Number(String(fd.get(`skor_${i}`) ?? '').replace(',', '.'));
    if (!kriteria) continue;
    out.push({ kriteria: kriteria.slice(0, 120), skor_maks: skor, deskripsi: String(fd.get(`deskripsi_${i}`) ?? '').trim().slice(0, 400) });
  }
  return out;
}

/** null bila valid; selain itu pesan galat dalam Bahasa Indonesia. Jumlah skor maksimal harus sama dengan skor tugas. */
export function validateRubric(items: RubricItem[], maxPoints: number): string | null {
  if (items.length > MAX_ITEMS) return `Rubrik paling banyak ${MAX_ITEMS} kriteria.`;
  for (const it of items) {
    if (!Number.isFinite(it.skor_maks) || it.skor_maks <= 0) return `Skor maksimal untuk "${it.kriteria}" harus lebih dari 0.`;
  }
  if (items.length && Math.abs(rubricTotal(items) - maxPoints) > 0.001) {
    return `Jumlah skor rubrik (${rubricTotal(items)}) harus sama dengan skor maksimal tugas (${maxPoints}).`;
  }
  return null;
}

export function rubricTotal(items: RubricItem[]): number {
  return Math.round(items.reduce((s, it) => s + it.skor_maks, 0) * 100) / 100;
}

/** Skor per kriteria dari formulir penilaian (nilai_0, nilai_1, …) → total, dengan pemeriksaan batas. */
export function scoreRubric(items: RubricItem[], raw: (string | null)[]): { total: number; scores: RubricScore[] } | { error: string } {
  const scores: RubricScore[] = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i]!;
    const v = Number(String(raw[i] ?? '').replace(',', '.'));
    if (raw[i] === null || String(raw[i]).trim() === '' || !Number.isFinite(v)) return { error: `Isi skor untuk "${it.kriteria}".` };
    if (v < 0 || v > it.skor_maks) return { error: `Skor "${it.kriteria}" harus antara 0 dan ${it.skor_maks}.` };
    scores.push({ kriteria: it.kriteria, skor: v });
  }
  return { total: Math.round(scores.reduce((s, x) => s + x.skor, 0) * 100) / 100, scores };
}

/** Rubrik tersimpan (jsonb) → bentuk aman. */
export function parseRubric(json: unknown): RubricItem[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((r) => {
    if (!r || typeof r !== 'object') return [];
    const o = r as Record<string, unknown>;
    const kriteria = typeof o.kriteria === 'string' ? o.kriteria : '';
    const skor = Number(o.skor_maks);
    return kriteria && Number.isFinite(skor) ? [{ kriteria, skor_maks: skor, deskripsi: typeof o.deskripsi === 'string' ? o.deskripsi : '' }] : [];
  });
}
