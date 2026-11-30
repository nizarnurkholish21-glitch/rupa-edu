import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { SearchForm } from './SearchForm';
import { ThemeToggle } from './ThemeToggle';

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
  return (
    <header className="site-header">
      <div className="container bar">
        <Link href="/" className="brand" aria-label="RUPA EDU, ke beranda">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="logo-light" src="/brand/rupa-logo.svg" alt="" width={123} height={32} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="logo-dark" src="/brand/rupa-logo-dark.svg" alt="" width={123} height={32} />
        </Link>
        <div className="header-search">{showSearch ? <SearchForm defaultValue={query} /> : null}</div>
        <nav className="header-nav" aria-label="Navigasi utama">
          <Link href="/perpustakaan" className="hide-sm">Perpustakaan</Link>
          <Link href="/art-lab" className="hide-sm">Art Lab</Link>
          <Link href="/galeri" className="hide-sm">Galeri</Link>
          <Link href="/nusantara" className="hide-sm">Nusantara</Link>
                    {user ? <Link href="/kelas" className="hide-sm">Kelas</Link> : null}
          {user ? <Link href="/karya" className="hide-sm">Karya</Link> : null}
          {user ? <Link href="/notifikasi" aria-label={`Notifikasi${unread ? `, ${unread} belum dibaca` : ''}`}>Notifikasi{unread ? <span className="badge badge-demo" style={{ marginLeft: 4 }}>{unread > 99 ? '99+' : unread}</span> : null}</Link> : null}
          {user ? <Link href="/ruang">Ruang saya</Link> : <Link href="/masuk">Masuk</Link>}
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
