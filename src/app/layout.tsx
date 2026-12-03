import type { Metadata, Viewport } from 'next';
import '@/styles/globals.css';
import { ScrollFx } from '@/components/fx/ScrollFx';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://rupa-edu.vercel.app').replace(/\/$/, '');
const DESC = 'Ruang untuk menemukan, memahami, dan menciptakan pengetahuan seni rupa: perpustakaan bersumber, Art Lab interaktif, dan galeri karya siswa. Cari tanpa perlu login.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: 'RUPA EDU — Belajar. Menemukan. Berkarya. Berbagi.', template: '%s · RUPA EDU' },
  description: DESC,
  applicationName: 'RUPA EDU',
  icons: { icon: '/brand/rupa-mark.svg' },
  openGraph: { type: 'website', siteName: 'RUPA EDU', locale: 'id_ID', title: 'RUPA EDU — Belajar. Menemukan. Berkarya. Berbagi.', description: DESC, url: '/' },
  twitter: { card: 'summary', title: 'RUPA EDU', description: DESC },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F2F6FC' },
    { media: '(prefers-color-scheme: dark)', color: '#0A1322' },
  ],
};

// Menetapkan tema sebelum halaman tampil agar tidak berkedip.
const themeInit = `(function(){try{var t=localStorage.getItem('rupa-theme');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='light'}try{if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('fx')}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
        {/* Huruf judul dan isi dimuat lebih awal agar judul besar tidak bergeser saat huruf tiba (CLS). */}
        <link rel="preload" href="/fonts/PlusJakartaSans-800.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/PlusJakartaSans-400.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>
        <a href="#konten" className="skip-link">Lompat ke konten</a>
        <div className="scroll-progress" aria-hidden="true" />
        {children}
        <ScrollFx />
      </body>
    </html>
  );
}
