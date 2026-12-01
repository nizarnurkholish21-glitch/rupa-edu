export type AttStatus = 'hadir' | 'terlambat' | 'izin' | 'sakit' | 'alpa';
export const ATT_STATUS: AttStatus[] = ['hadir', 'terlambat', 'izin', 'sakit', 'alpa'];
export const ATT_LABEL: Record<AttStatus, string> = { hadir: 'Hadir', terlambat: 'Terlambat', izin: 'Izin', sakit: 'Sakit', alpa: 'Tidak hadir' };
export const ATT_SHORT: Record<AttStatus, string> = { hadir: 'H', terlambat: 'T', izin: 'I', sakit: 'S', alpa: 'A' };

export interface AttSession { id: string; class_id: string; title: string; starts_at: string; late_after: number; open: boolean }
export interface AttRecord { session_id: string; student_id: string; status: AttStatus; method: 'kode' | 'guru'; note: string | null; recorded_at: string }

/** Rekap per siswa: jumlah tiap status dan persentase kehadiran (hadir + terlambat) dari sesi yang sudah tercatat. */
export function recap(sessions: AttSession[], records: AttRecord[], studentId: string) {
  const counts: Record<AttStatus, number> = { hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0 };
  let recorded = 0;
  for (const s of sessions) {
    const r = records.find((x) => x.session_id === s.id && x.student_id === studentId);
    if (r) { counts[r.status]++; recorded++; }
  }
  const present = counts.hadir + counts.terlambat;
  return { counts, recorded, percent: recorded ? Math.round((present / recorded) * 100) : null };
}

const esc = (v: string) => (/[",\n;]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
/** CSV rekap absensi. Pemisah titik koma: Excel berbahasa Indonesia (desimal koma) memakai ";" sebagai pemisah daftar,
 *  sehingga berkas berpemisah koma terbuka sebagai satu kolom (uji pemilik 1 Des 2026). UTF-8 dengan BOM. */
export function attendanceCsv(sessions: AttSession[], records: AttRecord[], students: { student_id: string; display_name: string }[], fmt: (iso: string) => string): string {
  const head = ['Nama', ...sessions.map((s) => `${s.title} (${fmt(s.starts_at)})`), 'Hadir', 'Terlambat', 'Izin', 'Sakit', 'Tidak hadir', '% kehadiran'];
  const rows = students.map((p) => {
    const r = recap(sessions, records, p.student_id);
    return [p.display_name, ...sessions.map((s) => { const x = records.find((y) => y.session_id === s.id && y.student_id === p.student_id); return x ? ATT_LABEL[x.status] : ''; }),
      ...ATT_STATUS.map((k) => String(r.counts[k])), r.percent === null ? '' : String(r.percent)];
  });
  return '﻿' + [head, ...rows].map((r) => r.map(esc).join(';')).join('\r\n') + '\r\n';
}
