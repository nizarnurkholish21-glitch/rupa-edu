import Link from 'next/link';
import type { ReactNode } from 'react';
import { publishStatus, type Artwork } from '@/lib/jejak/types';

export function StatusPill({ a, guardianRule = true }: { a: Artwork; guardianRule?: boolean }) {
  const s = publishStatus(a, guardianRule);
  return <span className={`badge badge-${s.tone}`}>{s.label}</span>;
}

export function ArtworkCard({ a, url, sub, guardianRule = true, children }: { a: Artwork; url?: string; sub?: string; guardianRule?: boolean; children?: ReactNode }) {
  return (
    <li className="card stack" style={{ gap: 8, padding: 12 }}>
      <Link href={`/karya/${a.id}`} className="art-thumb" aria-label={a.title}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt="" /> : <span className="muted t-body-sm">Belum ada foto</span>}
      </Link>
      <p className="t-title"><Link href={`/karya/${a.id}`}>{a.title}</Link></p>
      {sub ? <p className="t-body-sm muted">{sub}</p> : null}
      <div><StatusPill a={a} guardianRule={guardianRule} /></div>
      {children}
    </li>
  );
}

export function PublicCard({ id, title, credit, url, href }: { id: string; title: string; credit: string; url?: string; href?: string }) {
  const to = href ?? `/galeri/${id}`;
  return (
    <li className="card stack" style={{ gap: 8, padding: 12 }}>
      <Link href={to} className="art-thumb" aria-label={title}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt="" /> : <span className="muted t-body-sm">Tanpa foto</span>}
      </Link>
      <p className="t-title"><Link href={to}>{title}</Link></p>
      <p className="t-body-sm muted">{credit}</p>
    </li>
  );
}
