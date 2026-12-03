/** Ilustrasi abstrak (kolase bentuk) untuk kartu lab: dibuat dari nama lab, memakai warna token. Dekoratif. */
const FILLS = ['var(--indigo)', 'var(--kunyit)', 'var(--terakota)', 'var(--daun)', 'var(--navy)', 'var(--langit)'];
function rnd(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1000) / 1000; };
}
export function LabArt({ seed }: { seed: string }) {
  const r = rnd(seed);
  const bg = r() > 0.5 ? 'var(--surface-sunken)' : 'var(--langit)';
  const shapes = Array.from({ length: 5 }, (_, i) => {
    const x = 20 + r() * 160, y = 15 + r() * 120, s = 26 + r() * 54, f = FILLS[Math.floor(r() * FILLS.length)];
    const k = Math.floor(r() * 3);
    if (k === 0) return <circle key={i} cx={x} cy={y} r={s / 2} fill={f} />;
    if (k === 1) return <rect key={i} x={x - s / 2} y={y - s / 2} width={s} height={s} rx={s / 5} fill={f} transform={`rotate(${Math.round(r() * 40 - 20)} ${x} ${y})`} />;
    return <path key={i} d={`M${x} ${y - s / 2} L${x + s / 2} ${y + s / 2} L${x - s / 2} ${y + s / 2} Z`} fill={f} />;
  });
  return (
    <svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <rect width="200" height="150" fill={bg} />
      {shapes}
    </svg>
  );
}
