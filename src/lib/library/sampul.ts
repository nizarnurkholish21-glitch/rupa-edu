// Teks sampul buku yang digambar ulang.

/** Bungkus judul menjadi baris ≤ maks huruf. */
export function bungkus(teks: string, maks = 15, barisMaks = 4): string[] {
  const out: string[] = [];
  for (const w of teks.split(/\s+/)) {
    const last = out[out.length - 1];
    if (last && (last + ' ' + w).length <= maks) out[out.length - 1] = last + ' ' + w; else out.push(w);
  }
  return out.length > barisMaks ? [...out.slice(0, barisMaks - 1), out.slice(barisMaks - 1).join(' ').slice(0, maks - 1) + '…'] : out;
}

/** Judul pendek mata pelajaran dari judul buku: buang "Panduan Guru", "untuk SMA/MA Kelas X", dst. */
export function judulPendek(title: string): string {
  return title.replace(/^(Panduan Guru|Buku (Guru|Siswa|Panduan Guru))\s*/i, '').replace(/\s+untuk\s+.*$/i, '').replace(/[:–-]\s*$/, '').trim() || title;
}
