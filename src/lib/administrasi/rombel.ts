/** Rombel dari teks "X-1, X-2" atau pola cepat rombel paralel "X-1..6" / "X-1 s/d 6" / "XI IPA 1-4". */
export function parseRombel(raw: string): string[] {
  const out: string[] = [];
  for (const part of raw.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean)) {
    const m = part.match(/^(.*?)(\d+)\s*(?:\.\.|–|s\/d|sampai)\s*(\d+)$/i) ?? part.match(/^(.*[^\d-])(\d+)-(\d+)$/);
    if (m && Number(m[3]) > Number(m[2]) && Number(m[3]) - Number(m[2]) < 20) {
      for (let i = Number(m[2]); i <= Number(m[3]); i++) out.push(`${m[1]}${i}`);
    } else out.push(part);
  }
  return [...new Set(out)];
}
