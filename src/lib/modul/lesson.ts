import type { PertemuanPaket, SoalNorm } from './paket';
import type { Meeting, Plan } from './types';

/**
 * Isi materi per pertemuan di Kelas RUPA (dibaca murid sebagai riwayat pembelajaran).
 * Tanpa kunci jawaban dan tanpa catatan guru. Tautan https ditampilkan sebagai tautan oleh komponen Paragraphs.
 */
export function lessonBody(p: Plan, m: Meeting, pk?: PertemuanPaket): string {
  const base = [`Tujuan: ${pk?.tujuan.length ? pk.tujuan.join('; ') : m.tujuan}`];
  if (!pk) {
    base.push(`Yang akan kita lakukan:\n${m.inti.isi}`);
    if (m.lkpd) base.push(`Lembar kerja:\n${m.lkpd}`);
  } else {
    if (pk.aktivitas.langkah.length) base.push(`Aktivitas hari ini:\n${pk.aktivitas.langkah.map((l, i) => `${i + 1}. ${l.nama}${l.menit ? ` (${l.menit} menit)` : ''}`).join('\n')}${pk.aktivitas.alat.length ? `\nSiapkan: ${pk.aktivitas.alat.join(', ')}` : ''}`);
    if (pk.canva_url) base.push(`Slide materi (Canva): ${pk.canva_url}`);
    if (pk.slide_materi.length) base.push(`Ringkasan materi:\n${pk.slide_materi.map((s) => `• ${s.judul}${s.poin.length ? `: ${s.poin.join('; ')}` : ''}`).join('\n')}`);
    const vids = pk.video.filter((v) => v.url);
    if (vids.length) base.push(`Video pemantik:\n${vids.map((v) => `• ${v.judul}${v.kanal ? ` (${v.kanal})` : ''}: ${v.url}`).join('\n')}`);
    if (pk.referensi_karya.length) base.push(`Referensi karya:\n${pk.referensi_karya.map((r) => `• ${r.judul}, ${r.pembuat}${r.tahun ? ` (${r.tahun})` : ''}. Sumber: ${r.url ?? r.sumber}`).join('\n')}`);
    if (pk.permainan.nama) base.push(`Permainan: ${pk.permainan.nama}${pk.permainan.art_lab ? ` (Art Lab: /art-lab/${pk.permainan.art_lab})` : ''}${pk.permainan.cara.length ? `\n${pk.permainan.cara.map((c, i) => `${i + 1}. ${c}`).join('\n')}` : ''}`);
    if (pk.instruksi.length) base.push(`Instruksi:\n${pk.instruksi.map((x, i) => `${i + 1}. ${x}`).join('\n')}`);
    if (m.lkpd) base.push(`Lembar kerja:\n${m.lkpd}`);
  }
  base.push(`Bacaan: ${p.sumber.buku}${m.halaman ? `, hlm. ${m.halaman}` : ''}`);
  return base.join('\n\n').slice(0, 20000);
}

/** Bentuk kunci kuis RUPA: pilihan_ganda = indeks, benar_salah = 'benar'/'salah', isian = jawaban dipisah '|'. */
export function rupaKey(s: SoalNorm): string {
  if (s.jenis === 'pilihan_ganda') return String(s.kunci);
  if (s.jenis === 'benar_salah') return String(s.kunci);
  return (s.kunci as string[]).join('|').slice(0, 500);
}
