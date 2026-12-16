import type { ReactNode } from 'react';
import { Ilustrasi } from './Ilustrasi';

/** Sampul halaman: judul besar, satu kalimat, ilustrasi. Isi tambahan (pencarian, tombol) lewat children. */
export function PageHero({ eyebrow, title, lead, art, children }: { eyebrow?: string; title: string; lead?: ReactNode; art: string; children?: ReactNode }) {
  return (
    <section className="page-hero" aria-labelledby="judul-halaman">
      <div>
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1 id="judul-halaman">{title}</h1>
        {lead ? <p className="lead">{lead}</p> : null}
        {children ? <div style={{ marginTop: 20 }}>{children}</div> : null}
      </div>
      <div className="art"><Ilustrasi nama={art} /></div>
    </section>
  );
}
