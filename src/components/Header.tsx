import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { SearchForm } from './SearchForm';
import { ThemeToggle } from './ThemeToggle';
import { CatatKunjungan } from './CatatKunjungan';
import { supabaseConfig } from '@/lib/config';

export async function Header({ query = '', showSearch = true }: { query?: string; showSearch?: boolean }) {
  const user = await getCurrentUser();
  let unread = 0;
  if (user) {
    try {
      const db = await createServerSupabase();
      const { count } = await db.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null);
      unread = count ?? 0;
    } catch { /* tabel belum dimigrasi: lewati */ }
  }
  const links = [
    { href: '/perpustakaan', label: 'Perpustakaan' },
    { href: '/art-lab', label: 'Art Lab' },
    { href: '/galeri', label: 'Galeri' },
    { href: '/nusantara', label: 'Nusantara' },
    ...(user ? [{ href: '/kelas', label: 'Kelas' }, { href: '/karya', label: 'Karya' }] : []),
  ];
  const cfg = user ? null : supabaseConfig();
  return (
    <header className="site-header">
      {cfg ? <CatatKunjungan url={cfg.url} anonKey={cfg.anonKey} /> : null}
      <div className="container bar">
        <Link href="/" className="brand" aria-label="RUPA EDU, ke beranda">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="logo-light" src="/brand/rupa-logo.svg" alt="" width={123} height={32} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="logo-dark" src="/brand/rupa-logo-dark.svg" alt="" width={123} height={32} />
        </Link>
        <div className="header-search">{showSearch ? <SearchForm defaultValue={query} /> : null}</div>
        <nav className="header-nav" aria-label="Navigasi utama">
          {links.map((l) => <Link key={l.href} href={l.href} className="hide-sm">{l.label}</Link>)}
          {user ? <Link href="/notifikasi" aria-label={`Notifikasi${unread ? `, ${unread} belum dibaca` : ''}`}>Notifikasi{unread ? <span className="badge badge-demo" style={{ marginLeft: 4 }}>{unread > 99 ? '99+' : unread}</span> : null}</Link> : null}
          {user ? <Link href="/ruang" className="hide-sm">Ruang saya</Link> : <Link href="/masuk" className="hide-sm">Masuk</Link>}
          <details className="mobile-menu">
            <summary aria-label="Buka menu navigasi">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
              Menu
            </summary>
            <div className="menu-panel">
              {links.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}
              {user ? <Link href="/ruang">Ruang saya</Link> : <Link href="/masuk">Masuk</Link>}
            </div>
          </details>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
