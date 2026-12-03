import { Fragment, type ElementType, type ReactNode } from 'react';

/** Judul yang muncul kata demi kata saat masuk layar. Teks tetap utuh untuk pembaca layar (aria-label). */
export function TextReveal({ as: Tag = 'h2', text, className = '', id, children }: { as?: ElementType; text: string; className?: string; id?: string; children?: ReactNode }) {
  const words = text.split(' ');
  return (
    <Tag id={id} className={`text-reveal ${className}`.trim()} aria-label={text}>
      {words.map((w, i) => (
        <Fragment key={i}><span className="w" aria-hidden="true"><span style={{ '--i': i } as React.CSSProperties}>{w}</span></span>{i < words.length - 1 ? ' ' : ''}</Fragment>
      ))}
      {children}
    </Tag>
  );
}
