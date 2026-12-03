import Link from 'next/link';
import type { ReactNode } from 'react';
import type { ClassRow } from '@/lib/lms/queries';

export const TABS = [
  { id: 'beranda', label: 'Beranda' }, { id: 'tugas', label: 'Tugas' }, { id: 'kuis', label: 'Kuis' }, { id: 'arena', label: 'Arena' },
  { id: 'kalender', label: 'Kalender' }, { id: 'absensi', label: 'Absensi' }, { id: 'nilai', label: 'Nilai' }, { id: 'anggota', label: 'Anggota' },
] as const;
export type TabId = (typeof TABS)[number]['id'];

const ROLE_TEXT = { guru: 'Anda guru kelas ini', siswa: 'Kamu siswa di kelas ini', wali: 'Tampilan orang tua/wali', admin: 'Tampilan admin' } as const;

export function ClassShell({ cls, role, tab, children }: { cls: ClassRow; role: keyof typeof ROLE_TEXT; tab?: TabId; children: ReactNode }) {
  const tabs = TABS.filter((t) => t.id !== 'anggota' || role === 'guru' || role === 'admin');
  return (
    <>
      <p className="t-body-sm"><Link href="/kelas">Kelas</Link> / {cls.school_name ?? ''}</p>
      <h1 className="t-heading-1" style={{ marginTop: 8 }}>{cls.name} · {cls.subject}</h1>
      <p className="muted" style={{ marginTop: 4 }}>Kelas {cls.grade} · {ROLE_TEXT[role]}</p>
      <nav className="tabs" aria-label="Bagian kelas">
        {tabs.map((t) => (
          <Link key={t.id} href={t.id === 'beranda' ? `/kelas/${cls.id}` : `/kelas/${cls.id}?tab=${t.id}`} aria-current={tab === t.id ? 'page' : undefined}>{t.label}</Link>
        ))}
      </nav>
      <div style={{ marginTop: 24 }}>{children}</div>
    </>
  );
}

/** Tautan https:// dan tautan internal /art-lab/… di teks guru dijadikan tautan yang bisa diklik (tanpa HTML mentah). */
function linkify(text: string) {
  const parts = text.split(/(https:\/\/[^\s<>"')]*[^\s<>"').,;:!?]|\/art-lab\/[a-z-]+)/g);
  return parts.map((t, i) => (i % 2 ? <a key={i} href={t} {...(t.startsWith('https://') ? { target: '_blank', rel: 'noopener noreferrer' } : {})} style={{ overflowWrap: 'anywhere' }}>{t}</a> : t));
}
export function Paragraphs({ text }: { text: string }) {
  const ps = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return <div className="prose stack">{ps.map((p, i) => <p key={i} style={{ whiteSpace: 'pre-line' }}>{linkify(p)}</p>)}</div>;
}
