import type { Level } from './common';

export const CW = 600, CH = 400;
export type Tone = 'gelap' | 'terang' | 'aksen';
export type Shape = { id: string; kind: 'lingkaran' | 'persegi' | 'segitiga'; x: number; y: number; size: number; tone: Tone };
export const TONE_WEIGHT: Record<Tone, number> = { terang: 1, gelap: 1.6, aksen: 1.8 };

export const weight = (s: Shape) => s.size * s.size * (s.kind === 'segitiga' ? 0.5 : s.kind === 'lingkaran' ? 0.785 : 1) * TONE_WEIGHT[s.tone];
export function centroid(shapes: Shape[]) {
  const w = shapes.reduce((a, s) => a + weight(s), 0);
  return { x: shapes.reduce((a, s) => a + s.x * weight(s), 0) / w, y: shapes.reduce((a, s) => a + s.y * weight(s), 0) / w };
}
export const THIRDS = [{ x: CW / 3, y: CH / 3 }, { x: (2 * CW) / 3, y: CH / 3 }, { x: CW / 3, y: (2 * CH) / 3 }, { x: (2 * CW) / 3, y: (2 * CH) / 3 }];

export type Task = 'seimbang' | 'sepertiga' | 'irama';
export const TASKS: Record<Task, { title: string; goal: string; info: string }> = {
  seimbang: {
    title: 'Keseimbangan asimetris',
    goal: 'Susun bentuk-bentuk yang ukurannya berbeda sampai bidang terasa seimbang kiri-kanan.',
    info: 'Bentuk besar dan gelap terasa lebih berat. Bentuk besar perlu lebih dekat ke tengah; bentuk kecil boleh lebih jauh, seperti jungkat-jungkit.',
  },
  sepertiga: {
    title: 'Penekanan di titik sepertiga',
    goal: 'Letakkan bentuk aksen (pusat perhatian) di salah satu titik potong garis sepertiga.',
    info: 'Bagi bidang menjadi 3×3. Pusat perhatian di titik potongnya biasanya terasa lebih hidup daripada tepat di tengah.',
  },
  irama: {
    title: 'Irama (pengulangan)',
    goal: 'Atur empat bentuk sejenis berjajar dengan jarak yang sama, seperti ketukan yang teratur.',
    info: 'Irama tercipta dari pengulangan unsur dengan jarak atau perubahan yang teratur.',
  },
};
export const TASKS_FOR: Record<Level, Task[]> = { sd: ['seimbang', 'irama'], smp: ['seimbang', 'irama', 'sepertiga'], sma: ['seimbang', 'irama', 'sepertiga'] };
const TOL: Record<Level, number> = { sd: 30, smp: 20, sma: 12 };

export function startShapes(task: Task): Shape[] {
  if (task === 'irama') return [0, 1, 2, 3].map((i) => ({ id: `b${i}`, kind: 'lingkaran', x: 90 + i * 50 + (i === 2 ? 90 : 0), y: 140 + i * 40, size: 60, tone: 'gelap' }));
  if (task === 'sepertiga') return [
    { id: 'a', kind: 'lingkaran', x: 300, y: 200, size: 90, tone: 'aksen' },
    { id: 'b', kind: 'persegi', x: 110, y: 320, size: 60, tone: 'terang' },
    { id: 'c', kind: 'segitiga', x: 500, y: 90, size: 60, tone: 'terang' },
  ];
  return [
    { id: 'a', kind: 'persegi', x: 120, y: 220, size: 140, tone: 'gelap' },
    { id: 'b', kind: 'lingkaran', x: 230, y: 120, size: 70, tone: 'aksen' },
    { id: 'c', kind: 'segitiga', x: 180, y: 320, size: 60, tone: 'terang' },
  ];
}

export function gradeComposition(task: Task, level: Level, shapes: Shape[]): { ok: boolean; msg: string } {
  const tol = TOL[level];
  const inside = shapes.every((s) => s.x - s.size / 2 >= -2 && s.x + s.size / 2 <= CW + 2 && s.y - s.size / 2 >= -2 && s.y + s.size / 2 <= CH + 2);
  if (!inside) return { ok: false, msg: 'Masih ada bentuk yang keluar dari bidang gambar.' };
  const overlap = shapes.some((a, i) => shapes.slice(i + 1).some((b) => Math.hypot(a.x - b.x, a.y - b.y) < ((a.size + b.size) / 2) * 0.7));
  if (overlap && task !== 'irama') return { ok: false, msg: 'Ada bentuk yang bertumpuk. Beri sedikit ruang di antara bentuk agar masing-masing terbaca.' };
  if (task === 'seimbang') {
    const c = centroid(shapes), dx = c.x - CW / 2;
    if (Math.abs(dx) <= tol) {
      const xs = shapes.map((s) => Math.round(s.x));
      if (new Set(xs).size === 1) return { ok: false, msg: 'Seimbang, tetapi semua bentuk bertumpuk di satu garis. Sebarkan ke kiri dan kanan.' };
      return { ok: true, msg: 'Seimbang! Titik berat bidang berada di dekat garis tengah.' };
    }
    return { ok: false, msg: `Bidang terasa lebih berat di ${dx > 0 ? 'kanan' : 'kiri'}. Geser bentuk yang besar/gelap ke arah tengah, atau bentuk kecil ke sisi ${dx > 0 ? 'kiri' : 'kanan'}.` };
  }
  if (task === 'sepertiga') {
    const a = shapes.find((s) => s.tone === 'aksen')!;
    const d = Math.min(...THIRDS.map((t) => Math.hypot(t.x - a.x, t.y - a.y)));
    if (d <= tol * 1.5) return { ok: true, msg: 'Tepat! Pusat perhatian berada di titik sepertiga.' };
    return { ok: false, msg: 'Pusat bentuk aksen belum berada di titik potong garis sepertiga. Nyalakan "Garis sepertiga" untuk melihatnya.' };
  }
  const s = [...shapes].sort((p, q) => p.x - q.x);
  const gaps = s.slice(1).map((p, i) => p.x - s[i]!.x);
  const ys = s.map((p) => p.y);
  if (Math.min(...gaps) < 50) return { ok: false, msg: 'Ada bentuk yang terlalu rapat atau bertumpuk.' };
  if (Math.max(...gaps) - Math.min(...gaps) > tol) return { ok: false, msg: 'Jaraknya belum sama. Perhatikan jarak antarbentuk yang paling lebar.' };
  if (Math.max(...ys) - Math.min(...ys) > tol * 2) return { ok: false, msg: 'Jaraknya sudah sama, tetapi letaknya naik-turun. Jajarkan dalam satu baris.' };
  return { ok: true, msg: 'Irama teratur! Jarak antarbentuk sama.' };
}
