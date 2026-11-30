'use client';
import { useCallback, useEffect, useState } from 'react';
import type { Level } from '@/lib/artlab/common';

const KEY = 'rupa-artlab-v1';
type Store = Record<string, Partial<Record<Level, number>>>;
function read(): Store {
  try { return JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as Store; } catch { return {}; }
}
/** Skor terbaik per lab dan jenjang, hanya di perangkat ini (tanpa akun, tanpa papan peringkat). */
export function useBest(lab: string) {
  const [best, setBest] = useState<Partial<Record<Level, number>>>({});
  useEffect(() => { setBest(read()[lab] ?? {}); }, [lab]);
  const record = useCallback((level: Level, score: number) => {
    const s = read();
    const cur = s[lab] ?? {};
    if ((cur[level] ?? -1) < score) {
      s[lab] = { ...cur, [level]: score };
      try { window.localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* penyimpanan tidak tersedia */ }
      setBest(s[lab]);
    }
  }, [lab]);
  return { best, record };
}
export function useNote(lab: string) {
  const k = `rupa-artlab-refleksi-${lab}`;
  const [note, setNote] = useState('');
  useEffect(() => { try { setNote(window.localStorage.getItem(k) ?? ''); } catch { /* */ } }, [k]);
  const save = (v: string) => { setNote(v); try { window.localStorage.setItem(k, v); } catch { /* */ } };
  return { note, save };
}
