/** Patung voxel sederhana: grid N³; tambah (butsir/modeling, aditif) atau buang (pahat, subtraktif). */
export type Vox = Set<string>;
export const key = (x: number, y: number, z: number) => `${x},${y},${z}`;
export const parse = (k: string) => k.split(',').map(Number) as [number, number, number];
export function block(n: number): Vox { const s: Vox = new Set(); for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) s.add(key(x, y, z)); return s; }
/** Putar 90° searah jarum jam di sekitar sumbu tegak (y). */
export function rotate(v: Vox, n: number): Vox { const s: Vox = new Set(); for (const k of v) { const [x, y, z] = parse(k); s.add(key(n - 1 - z, y, x)); } return s; }
/** Proyeksi isometrik: urutan gambar dari belakang ke depan. */
export function drawOrder(v: Vox): [number, number, number][] { return [...v].map(parse).sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2])); }
/** Siluet tampak depan (x,y) — dipakai untuk tantangan mencocokkan siluet. */
export function silhouette(v: Vox, n: number): boolean[] { const s = Array(n * n).fill(false); for (const k of v) { const [x, y] = parse(k); s[y * n + x] = true; } return s; }
