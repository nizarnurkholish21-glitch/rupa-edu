// Ilustrasi orisinal RUPA (SVG datar, warna dari token desain). Dipakai di sampul halaman, kartu menu, dan permainan.
import type { CSSProperties, ReactNode } from 'react';

const N = 'var(--navy)', I = 'var(--indigo)', K = 'var(--kunyit)', T = 'var(--terakota)', D = 'var(--daun)', L = 'var(--langit)', S = 'var(--surface)', R = 'var(--surface-raised)';
const sw = { stroke: N, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

/** Latar lembut: bidang membulat + dua lingkaran samar. */
const Latar = ({ warna = I }: { warna?: string }) => (
  <>
    <rect x="0" y="0" width="320" height="200" rx="28" fill={warna} opacity="0.12" />
    <circle cx="270" cy="40" r="46" fill={warna} opacity="0.12" />
    <circle cx="40" cy="175" r="38" fill={K} opacity="0.16" />
  </>
);
const Bintang = ({ x, y, r = 7, f = K }: { x: number; y: number; r?: number; f?: string }) => (
  <path d={`M${x} ${y - r}L${x + r * 0.3} ${y - r * 0.3}L${x + r} ${y}L${x + r * 0.3} ${y + r * 0.3}L${x} ${y + r}L${x - r * 0.3} ${y + r * 0.3}L${x - r} ${y}L${x - r * 0.3} ${y - r * 0.3}Z`} fill={f} />
);

const SCENE: Record<string, () => ReactNode> = {
  /* ---------------- halaman ---------------- */
  perpustakaan: () => (<>
    <Latar warna={L} />
    <rect x="44" y="40" width="150" height="128" rx="8" fill={R} {...sw} />
    <line x1="44" y1="84" x2="194" y2="84" {...sw} /><line x1="44" y1="128" x2="194" y2="128" {...sw} />
    {[[54, T, 36], [70, K, 32], [86, I, 36], [102, D, 28], [118, L, 34], [134, T, 30], [150, K, 36], [166, I, 32]].map(([x, f, h], i) => <rect key={i} x={x as number} y={84 - (h as number)} width="13" height={h as number} rx="2" fill={f as string} {...sw} strokeWidth={2} />)}
    {[[54, D, 30], [70, I, 36], [86, K, 28], [102, T, 36], [118, L, 30], [134, D, 34], [150, I, 26]].map(([x, f, h], i) => <rect key={i} x={x as number} y={128 - (h as number)} width="13" height={h as number} rx="2" fill={f as string} {...sw} strokeWidth={2} />)}
    <rect x="160" y="140" width="20" height="28" rx="2" fill={K} {...sw} strokeWidth={2} transform="rotate(-14 170 154)" />
    <path d="M196 150 Q236 132 276 150 L276 178 Q236 160 196 178 Z" fill={S} {...sw} />
    <line x1="236" y1="141" x2="236" y2="170" {...sw} />
    {[0, 1, 2].map((k) => <line key={k} x1={204} y1={156 + k * 6} x2={228} y2={152 + k * 6} stroke={I} strokeWidth={2.5} strokeLinecap="round" />)}
    <line x1="250" y1="18" x2="250" y2="62" {...sw} /><path d="M234 80 Q250 52 266 80 Z" fill={K} {...sw} />
    <Bintang x={286} y={110} /><Bintang x={30} y={40} r={5} f={T} />
  </>),
  nusantara: () => (<>
    <Latar warna={D} />
    <circle cx="252" cy="52" r="20" fill={K} />
    <path d="M30 170 Q90 150 150 168 T290 162 L290 200 L30 200Z" fill={L} opacity="0.5" />
    <path d="M60 120 L78 84 L96 108 L114 72 L132 108 L150 84 L168 120 Z" fill={T} {...sw} />
    <rect x="70" y="118" width="88" height="40" rx="3" fill={K} {...sw} />
    {[86, 110, 134].map((x) => <rect key={x} x={x} y="128" width="12" height="18" rx="2" fill={S} {...sw} strokeWidth={2} />)}
    <line x1="70" y1="158" x2="70" y2="172" {...sw} /><line x1="158" y1="158" x2="158" y2="172" {...sw} />
    {[0, 1].map((r) => [0, 1].map((c) => {
      const x = 212 + c * 36, y = 110 + r * 36;
      return <g key={`${r}${c}`}><ellipse cx={x} cy={y - 9} rx="7" ry="11" fill={I} /><ellipse cx={x} cy={y + 9} rx="7" ry="11" fill={I} /><ellipse cx={x - 9} cy={y} rx="11" ry="7" fill={D} /><ellipse cx={x + 9} cy={y} rx="11" ry="7" fill={D} /><circle cx={x} cy={y} r="3" fill={K} /></g>;
    }))}
    <Bintang x={40} y={44} f={T} />
  </>),
  galeri: () => (<>
    <Latar warna={T} />
    <rect x="20" y="164" width="280" height="10" rx="5" fill={N} opacity="0.15" />
    <rect x="34" y="50" width="78" height="96" rx="4" fill={R} {...sw} />
    <circle cx="62" cy="86" r="14" fill={K} /><path d="M40 136 L66 104 L84 122 L96 110 L106 136Z" fill={D} />
    <rect x="124" y="34" width="84" height="64" rx="4" fill={R} {...sw} />
    <rect x="134" y="44" width="30" height="44" fill={T} /><rect x="168" y="44" width="30" height="20" fill={I} /><rect x="168" y="68" width="30" height="20" fill={K} />
    <rect x="220" y="58" width="70" height="70" rx="35" fill={R} {...sw} />
    <path d="M232 104 Q255 70 278 104" fill="none" stroke={I} strokeWidth={6} strokeLinecap="round" /><circle cx="255" cy="82" r="6" fill={T} />
    <rect x="130" y="136" width="70" height="10" rx="4" fill={K} {...sw} /><line x1="140" y1="146" x2="140" y2="164" {...sw} /><line x1="190" y1="146" x2="190" y2="164" {...sw} />
    <path d="M166 0 L160 16 L172 16Z" fill={N} /><path d="M166 16 L130 34 L208 34 Z" fill={K} opacity="0.25" />
  </>),
  artlab: () => (<>
    <Latar />
    <path d="M70 150 C30 130 40 60 110 50 C180 40 220 90 196 122 C182 140 160 120 150 136 C140 152 118 170 70 150 Z" fill={R} {...sw} />
    <circle cx="160" cy="128" r="10" fill="var(--surface-sunken)" {...sw} strokeWidth={2} />
    {[[90, 80, T], [122, 70, K], [154, 76, I], [176, 98, D], [76, 116, L]].map(([x, y, f], i) => <circle key={i} cx={x as number} cy={y as number} r="13" fill={f as string} />)}
    <g transform="rotate(35 240 100)"><rect x="232" y="40" width="14" height="86" rx="6" fill={K} {...sw} /><rect x="232" y="118" width="14" height="14" fill={L} {...sw} /><path d="M232 132 Q239 160 246 132 Z" fill={T} {...sw} /></g>
    <path d="M256 160 q6 -14 12 0 q-6 10 -12 0z" fill={I} />
    <Bintang x={44} y={46} /><Bintang x={286} y={36} r={5} f={T} />
  </>),
  cari: () => (<>
    <Latar />
    <rect x="58" y="60" width="132" height="100" rx="8" fill={R} {...sw} />
    {[0, 1, 2, 3, 4].map((k) => <line key={k} x1={74} y1={82 + k * 15} x2={k === 4 ? 140 : 174} y2={82 + k * 15} stroke={k === 1 ? K : 'var(--line-strong)'} strokeWidth={k === 1 ? 9 : 5} strokeLinecap="round" opacity={k === 1 ? 0.8 : 1} />)}
    <circle cx="206" cy="86" r="40" fill={L} opacity="0.35" {...sw} strokeWidth={6} />
    <line x1="236" y1="116" x2="272" y2="152" stroke={N} strokeWidth={12} strokeLinecap="round" />
    <path d="M226 46 h40 a6 6 0 0 1 6 6 v18 a6 6 0 0 1 -6 6 h-24 l-10 10 v-10 h-6 a6 6 0 0 1 -6 -6 v-18 a6 6 0 0 1 6 -6z" fill={D} {...sw} strokeWidth={2.5} transform="translate(10 -16)" />
    <path d="M246 46 l6 6 l12 -12" fill="none" stroke={S} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
  </>),
  kelas: () => (<>
    <Latar warna={D} />
    <rect x="40" y="30" width="170" height="96" rx="6" fill={D} {...sw} />
    <path d="M58 96 L92 60 L118 86 L136 70 L180 104" fill="none" stroke={S} strokeWidth={3} strokeLinecap="round" />
    <circle cx="170" cy="54" r="10" fill={K} />
    <rect x="30" y="150" width="200" height="10" rx="4" fill={K} {...sw} />
    <rect x="96" y="118" width="64" height="32" rx="4" fill={R} {...sw} /><rect x="86" y="146" width="84" height="6" rx="3" fill={N} />
    <circle cx="256" cy="96" r="16" fill={T} {...sw} /><path d="M232 160 Q256 112 280 160 Z" fill={I} {...sw} />
    <path d="M270 70 l10 -10 M286 82 l12 -4 M282 56 l2 -14" stroke={K} strokeWidth={4} strokeLinecap="round" />
  </>),
  pameran: () => (<>
    <Latar warna={L} />
    <path d="M20 160 L300 160 L270 120 L50 120 Z" fill={R} {...sw} />
    {[[60, T], [132, K], [204, I]].map(([x, f], i) => <g key={i}><rect x={x as number} y="40" width="56" height="84" rx="3" fill={S} {...sw} /><rect x={(x as number) + 12} y="54" width="32" height="40" fill={f as string} /><rect x={(x as number) + 18} y="104" width="20" height="16" rx="2" fill={N} opacity="0.2" /></g>)}
    <circle cx="160" cy="138" r="8" fill={K} {...sw} strokeWidth={2} /><path d="M148 172 Q160 144 172 172 Z" fill={T} {...sw} strokeWidth={2} />
    <rect x="138" y="118" width="44" height="12" rx="6" fill={N} /><text x="160" y="127" textAnchor="middle" fontSize="8" fill={S} fontWeight="700">Rani</text>
  </>),

  /* ---------------- ruang kerja guru ---------------- */
  modul: () => (<>
    <Latar />
    <rect x="44" y="40" width="150" height="100" rx="8" fill={R} {...sw} />
    <rect x="58" y="54" width="60" height="40" rx="4" fill={I} /><path d="M66 88 l14 -16 l10 10 l8 -6 l14 12" fill="none" stroke={S} strokeWidth={3} strokeLinecap="round" />
    {[0, 1, 2].map((k) => <line key={k} x1={128} y1={60 + k * 12} x2={180} y2={60 + k * 12} stroke="var(--line-strong)" strokeWidth={5} strokeLinecap="round" />)}
    <rect x="58" y="104" width="122" height="22" rx="6" fill={K} opacity="0.5" />
    <rect x="206" y="66" width="72" height="96" rx="8" fill={D} {...sw} />
    {[0, 1, 2, 3].map((k) => <circle key={k} cx={222} cy={86 + k * 20} r="5" fill={S} />)}
    {[0, 1, 2, 3].map((k) => <line key={k} x1={234} y1={86 + k * 20} x2={264} y2={86 + k * 20} stroke={S} strokeWidth={4} strokeLinecap="round" />)}
  </>),
  administrasi: () => (<>
    <Latar warna={K} />
    <path d="M50 60 h60 l12 14 h110 v96 h-182z" fill={K} {...sw} />
    <rect x="70" y="40" width="120" height="110" rx="6" fill={R} {...sw} transform="rotate(-4 130 95)" />
    {[0, 1, 2].map((k) => <g key={k}><rect x={86} y={64 + k * 24} width="14" height="14" rx="3" fill={k < 2 ? D : S} {...sw} strokeWidth={2} />{k < 2 ? <path d={`M89 ${71 + k * 24} l3 3 l6 -7`} fill="none" stroke={S} strokeWidth={2.5} strokeLinecap="round" /> : null}<line x1={110} y1={71 + k * 24} x2={172} y2={71 + k * 24} stroke="var(--line-strong)" strokeWidth={5} strokeLinecap="round" /></g>)}
    <rect x="216" y="96" width="62" height="74" rx="6" fill={I} {...sw} /><text x="247" y="141" textAnchor="middle" fontSize="18" fontWeight="800" fill={S}>W</text>
  </>),
  lkpd: () => (<>
    <Latar warna={D} />
    <rect x="64" y="30" width="130" height="150" rx="6" fill={R} {...sw} />
    <rect x="78" y="44" width="102" height="16" rx="4" fill={D} opacity="0.7" />
    <rect x="78" y="70" width="102" height="44" rx="4" fill="none" stroke={N} strokeWidth={2} strokeDasharray="4 4" />
    {[0, 1, 2].map((k) => <line key={k} x1={78} y1={128 + k * 14} x2={170 - k * 20} y2={128 + k * 14} stroke="var(--line-strong)" strokeWidth={5} strokeLinecap="round" />)}
    <g transform="rotate(32 240 110)"><rect x="232" y="40" width="16" height="96" rx="4" fill={K} {...sw} /><path d="M232 136 L240 158 L248 136Z" fill={T} {...sw} strokeWidth={2} /></g>
  </>),
  'bank-soal': () => (<>
    <Latar warna={T} />
    {[2, 1, 0].map((k) => <rect key={k} x={62 + k * 10} y={36 + k * 10} width="140" height="130" rx="8" fill={k ? 'var(--surface-sunken)' : R} {...sw} />)}
    {['A', 'B', 'C', 'D', 'E'].map((h, k) => <g key={h}><circle cx={84} cy={62 + k * 20} r="8" fill={k === 2 ? T : S} {...sw} strokeWidth={2} /><text x={84} y={66 + k * 20} textAnchor="middle" fontSize="10" fontWeight="800" fill={k === 2 ? S : N}>{h}</text><line x1={98} y1={62 + k * 20} x2={170 - (k % 2) * 24} y2={62 + k * 20} stroke="var(--line-strong)" strokeWidth={5} strokeLinecap="round" /></g>)}
    <circle cx="246" cy="80" r="30" fill={K} {...sw} /><text x="246" y="88" textAnchor="middle" fontSize="13" fontWeight="900" fill={N}>HOTS</text>
  </>),

  /* ---------------- mode permainan ---------------- */
  kuis: () => (<>
    <Latar warna={K} />
    <path d="M168 20 L118 110 L156 110 L138 182 L206 80 L166 80 L188 20 Z" fill={K} {...sw} />
    {[[54, 60, '100'], [54, 100, '+50'], [54, 140, '×3']].map(([x, y, t], i) => <g key={i}><rect x={(x as number) - 30} y={(y as number) - 16} width="64" height="28" rx="14" fill={[I, D, T][i]} /><text x={(x as number) + 2} y={(y as number) + 3} textAnchor="middle" fontSize="15" fontWeight="800" fill={S}>{t}</text></g>)}
    <circle cx="256" cy="120" r="34" fill={R} {...sw} /><path d="M256 98 v22 l14 10" fill="none" {...sw} />
  </>),
  'benar-salah': () => (<>
    <Latar warna={D} />
    <rect x="36" y="56" width="112" height="96" rx="20" fill={D} {...sw} /><path d="M66 104 l18 18 l36 -40" fill="none" stroke={S} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
    <rect x="172" y="56" width="112" height="96" rx="20" fill={T} {...sw} /><path d="M204 82 l48 48 M252 82 l-48 48" stroke={S} strokeWidth={12} strokeLinecap="round" />
    <Bintang x={160} y={34} r={9} />
  </>),
  'tarik-tambang': () => (<>
    <Latar warna={T} />
    <rect x="20" y="162" width="280" height="8" rx="4" fill={N} opacity="0.15" />
    <path d="M60 116 Q160 128 260 116" fill="none" stroke={K} strokeWidth={8} strokeLinecap="round" />
    <rect x="154" y="108" width="12" height="24" rx="3" fill={T} />
    {[[52, T, 1], [92, T, 1], [228, I, -1], [268, I, -1]].map(([x, f, d], i) => (
      <g key={i} transform={`rotate(${(d as number) * -12} ${x} 160)`}>
        <circle cx={x as number} cy="74" r="13" fill={K} {...sw} strokeWidth={2.5} />
        <rect x={(x as number) - 13} y="88" width="26" height="40" rx="10" fill={f as string} {...sw} strokeWidth={2.5} />
        <line x1={(x as number) - 7} y1="128" x2={(x as number) - 12} y2="160" {...sw} /><line x1={(x as number) + 7} y1="128" x2={(x as number) + 10} y2="160" {...sw} />
      </g>))}
    <text x="160" y="40" textAnchor="middle" fontSize="22" fontWeight="800" fill={N}>VS</text>
  </>),
  memori: () => (<>
    <Latar />
    {[0, 1, 2, 3].map((c) => [0, 1].map((r) => {
      const buka = (c === 1 && r === 0) || (c === 2 && r === 1);
      const x = 48 + c * 58, y = 42 + r * 66;
      return <g key={`${c}${r}`} transform={`rotate(${(c - 1.5) * 3} ${x + 24} ${y + 28})`}>
        <rect x={x} y={y} width="48" height="58" rx="8" fill={buka ? R : I} {...sw} />
        {buka ? <circle cx={x + 24} cy={y + 29} r="13" fill={K} /> : <path d={`M${x + 24} ${y + 18} l9 11 l-9 11 l-9 -11 z`} fill={S} opacity="0.5" />}
      </g>;
    }))}
  </>),
  kelompokkan: () => (<>
    <Latar warna={D} />
    {[[90, D], [230, T]].map(([x, f], i) => <g key={i}><path d={`M${(x as number) - 52} 120 L${(x as number) + 52} 120 L${(x as number) + 40} 176 L${(x as number) - 40} 176 Z`} fill={f as string} {...sw} /><line x1={(x as number) - 46} y1="140" x2={(x as number) + 46} y2="140" stroke={S} strokeWidth={3} opacity="0.6" /></g>)}
    {[[70, 70, -8, K], [118, 56, 10, I], [208, 64, -6, L], [252, 82, 12, K]].map(([x, y, r, f], i) => <rect key={i} x={x as number} y={y as number} width="40" height="30" rx="6" fill={f as string} {...sw} transform={`rotate(${r} ${x} ${y})`} />)}
    <path d="M150 96 q10 -30 30 -24" fill="none" stroke={N} strokeWidth={3} strokeDasharray="5 6" strokeLinecap="round" />
  </>),
  urutkan: () => (<>
    <Latar warna={L} />
    {[0, 1, 2, 3].map((k) => <g key={k}><rect x={40 + k * 62} y={146 - k * 30} width="56" height={24 + k * 30} rx="6" fill={[K, D, I, T][k]} {...sw} /><text x={68 + k * 62} y={166 - k * 30 + (k ? 0 : 0)} textAnchor="middle" fontSize="18" fontWeight="800" fill={S}>{k + 1}</text></g>)}
    <path d="M60 110 Q140 40 270 40" fill="none" stroke={N} strokeWidth={3} strokeDasharray="6 7" strokeLinecap="round" />
    <Bintang x={276} y={34} r={10} />
  </>),
  'teka-teki-silang': () => (<>
    <Latar />
    {['WARNA', 'GARIS'].map((w, r) => [...w].map((h, c) => {
      const x = r === 0 ? 70 + c * 32 : 102, y = r === 0 ? 70 : 38 + c * 32;
      return <g key={`${r}${c}`}><rect x={x} y={y} width="30" height="30" rx="4" fill={r === 0 && c === 1 ? K : R} {...sw} strokeWidth={2.5} /><text x={x + 15} y={y + 21} textAnchor="middle" fontSize="16" fontWeight="800" fill={N}>{h}</text></g>;
    }))}
    <g transform="rotate(30 262 120)"><rect x="256" y="64" width="12" height="80" rx="3" fill={K} {...sw} /><path d="M256 144 L262 162 L268 144Z" fill={T} {...sw} strokeWidth={2} /></g>
  </>),
  'cari-kata': () => (<>
    <Latar warna={K} />
    {Array.from({ length: 5 }, (_, r) => Array.from({ length: 6 }, (_, c) => {
      const huruf = 'BATIKSOAWRNUKLMEPGARISTOPAMDUK'[r * 6 + c];
      return <text key={`${r}${c}`} x={52 + c * 28} y={52 + r * 28} textAnchor="middle" fontSize="16" fontWeight="700" fill={N} opacity={r === 3 ? 1 : 0.55}>{huruf}</text>;
    }))}
    <rect x="34" y="114" width="170" height="26" rx="13" fill={K} opacity="0.45" />
    <circle cx="238" cy="86" r="32" fill={L} opacity="0.35" {...sw} strokeWidth={6} /><line x1="262" y1="110" x2="290" y2="140" stroke={N} strokeWidth={10} strokeLinecap="round" />
  </>),

  /* ---------------- jenjang ---------------- */
  'sd-a': () => (<>
    <Latar warna={K} />
    <circle cx="80" cy="90" r="34" fill={T} {...sw} /><rect x="136" y="58" width="62" height="62" rx="6" fill={I} {...sw} /><path d="M232 122 L262 62 L292 122Z" fill={D} {...sw} />
    {[[50, K], [100, L], [150, T]].map(([x, f], i) => <g key={i} transform={`rotate(-20 ${x} 160)`}><rect x={x as number} y="146" width="48" height="14" rx="4" fill={f as string} {...sw} strokeWidth={2.5} /><path d={`M${(x as number) + 48} 146 l12 7 l-12 7z`} fill={f as string} {...sw} strokeWidth={2.5} /></g>)}
  </>),
  'sd-b': () => (<>
    <Latar warna={I} />
    {[[110, 80, T], [150, 80, K], [130, 114, I]].map(([x, y, f], i) => <circle key={i} cx={x as number} cy={y as number} r="34" fill={f as string} opacity="0.85" />)}
    <path d="M206 120 q20 -50 60 -40 q-10 40 -60 40z" fill={D} {...sw} /><path d="M206 120 q30 -20 50 -36" fill="none" {...sw} strokeWidth={2} />
    <Bintang x={52} y={50} r={9} />
  </>),
  'sd-c': () => (<>
    <Latar warna={T} />
    {[[30, 34, 120, 70], [158, 34, 132, 70], [30, 112, 260, 62]].map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} rx="6" fill={R} {...sw} />)}
    <circle cx="80" cy="74" r="16" fill={K} {...sw} strokeWidth={2} /><path d="M176 50 h70 a8 8 0 0 1 8 8 v14 a8 8 0 0 1 -8 8 h-50 l-10 10 v-10 h-10 a8 8 0 0 1 -8 -8 v-14 a8 8 0 0 1 8 -8z" fill={S} {...sw} strokeWidth={2} />
    <path d="M46 160 l40 -28 l30 18 l40 -26 l50 30" fill="none" stroke={I} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M226 140 l18 -6 M226 150 l22 0 M226 160 l18 6" stroke={T} strokeWidth={3} strokeLinecap="round" />
  </>),
  smp: () => (<>
    <Latar warna={L} />
    <line x1="20" y1="70" x2="300" y2="70" stroke={N} strokeWidth={2} strokeDasharray="6 6" />
    <circle cx="160" cy="70" r="5" fill={T} />
    <path d="M100 110 L160 70 M220 110 L160 70 M100 170 L160 70 M220 170 L160 70" stroke={N} strokeWidth={1.5} opacity="0.4" />
    <path d="M100 110 L220 110 L220 170 L100 170 Z" fill={I} {...sw} />
    <path d="M100 110 L130 90 L190 90 L220 110 Z" fill={L} {...sw} />
    <Bintang x={270} y={40} r={8} />
  </>),
  sma: () => (<>
    <Latar warna={N} />
    <rect x="44" y="34" width="130" height="100" rx="4" fill={R} {...sw} strokeWidth={6} />
    <path d="M58 120 L90 76 L112 102 L130 84 L160 120 Z" fill={D} /><circle cx="140" cy="56" r="11" fill={K} />
    {[0, 1, 2, 3].map((k) => <g key={k}><circle cx="210" cy={56 + k * 28} r="9" fill={[K, D, I, T][k]} {...sw} strokeWidth={2} /><line x1="226" y1={56 + k * 28} x2={226 + [56, 42, 60, 36][k]!} y2={56 + k * 28} stroke={N} strokeWidth={4} strokeLinecap="round" opacity="0.5" /></g>)}
    <path d="M60 156 L160 156" stroke={N} strokeWidth={4} strokeLinecap="round" opacity="0.3" />
  </>),
};

export type NamaIlustrasi = keyof typeof SCENE;
export const adaIlustrasi = (n: string): n is NamaIlustrasi => n in SCENE;

export function Ilustrasi({ nama, className, style, judul }: { nama: string; className?: string; style?: CSSProperties; judul?: string }) {
  const s = SCENE[nama];
  if (!s) return null;
  return (
    <svg viewBox="0 0 320 200" className={className} style={{ width: '100%', height: 'auto', display: 'block', ...style }} role={judul ? 'img' : undefined} aria-label={judul} aria-hidden={judul ? undefined : true}>
      {s()}
    </svg>
  );
}
