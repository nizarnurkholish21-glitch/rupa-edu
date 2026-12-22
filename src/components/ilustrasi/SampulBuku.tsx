// Sampul buku yang digambar ulang (bukan sampul asli): warna per jenjang, motif per mata pelajaran, judul, kelas, jenis buku.
// [latar, motif utama, motif kedua]
const WARNA: Record<string, [string, string, string]> = {
  SD: ['var(--kunyit)', 'var(--terakota)', 'var(--indigo)'], SMP: ['var(--indigo)', 'var(--kunyit)', 'var(--terakota)'],
  SMA: ['var(--navy)', 'var(--langit)', 'var(--kunyit)'], SMK: ['var(--daun)', 'var(--kunyit)', 'var(--terakota)'],
};
import { bungkus, judulPendek } from '@/lib/library/sampul';

const N = 'var(--navy)', S = 'var(--surface)';

function hash(s: string) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

function Motif({ jenis, a, b, h }: { jenis: string; a: string; b: string; h: number }) {
  const r = (n: number) => (h >> n) & 7;
  if (/prakarya|kerajinan|anyam/i.test(jenis)) return (<g>{Array.from({ length: 6 }, (_, i) => <rect key={i} x={30 + i * 24} y="150" width="14" height="80" fill={i % 2 ? a : S} opacity={0.9} />)}{Array.from({ length: 4 }, (_, i) => <rect key={`h${i}`} x="24" y={160 + i * 18} width="152" height="9" fill={i % 2 ? S : b} opacity={0.85} />)}</g>);
  if (/kriya/i.test(jenis)) return (<g><path d="M80 150 h40 q-6 18 10 30 q22 22 0 50 h-60 q-22 -28 0 -50 q16 -12 10 -30z" fill={b} stroke={N} strokeWidth="3" /><path d="M66 196 h68" stroke={S} strokeWidth="5" /></g>);
  if (/desain|dkv|komunikasi visual|grafis/i.test(jenis)) return (<g><text x="40" y="225" fontSize="86" fontWeight="900" fill={b} opacity=".9">Aa</text><rect x="128" y="150" width="44" height="44" fill={S} /><circle cx="150" cy="215" r="18" fill={a} stroke={N} strokeWidth="3" /></g>);
  // Seni rupa / umum: palet bentuk dasar yang bervariasi per buku.
  return (<g>
    <circle cx={60 + r(1) * 4} cy="188" r="30" fill={b} stroke={N} strokeWidth="3" />
    <rect x={102} y={150 + r(4) * 3} width="54" height="54" rx="4" fill={S} stroke={N} strokeWidth="3" transform={`rotate(${r(7) * 3 - 9} 129 180)`} />
    <path d={`M${110 + r(10) * 3} 236 l26 -42 l26 42z`} fill={a} stroke={N} strokeWidth="3" opacity=".95" />
  </g>);
}

export function SampulBuku({ title, level, grade, kind, slug, className }: { title: string; level: string | null; grade: number | null; kind: string; slug: string; className?: string }) {
  const [bg, b, a] = WARNA[level ?? ''] ?? ['var(--indigo)', 'var(--kunyit)', 'var(--terakota)'];
  const h = hash(slug);
  const judul = bungkus(judulPendek(title));
  const ROM = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  return (
    <svg viewBox="0 0 200 280" className={className} style={{ width: '100%', height: 'auto', display: 'block', fontFamily: 'inherit', borderRadius: 10, boxShadow: '0 10px 24px -14px color-mix(in srgb, var(--navy) 60%, transparent)' }} role="img" aria-label={`Sampul ${title}`}>
      <rect width="200" height="280" fill={bg} />
      <rect width="14" height="280" fill={N} opacity=".25" />
      <circle cx={170 - (h & 15)} cy="40" r="44" fill={S} opacity=".14" />
      <text x="26" y="34" fontSize="11" fontWeight="700" fill={S} letterSpacing="1.5">{(kind || 'BUKU').toUpperCase()}</text>
      {judul.map((l, i) => <text key={i} x="26" y={64 + i * 21} fontSize="18" fontWeight="800" fill={S}>{l}</text>)}
      <Motif jenis={title} a={a} b={b} h={h} />
      <rect x="0" y="244" width="200" height="36" fill={N} opacity=".88" />
      <text x="26" y="267" fontSize="13" fontWeight="800" fill={S}>{level ?? ''}{grade ? ` · Kelas ${ROM[grade]}` : ''}</text>
      <text x="184" y="267" fontSize="9" fill={S} textAnchor="end" opacity=".85">RUPA</text>
    </svg>
  );
}
