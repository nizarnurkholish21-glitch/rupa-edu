import type { MetadataRoute } from 'next';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://rupa-edu.vercel.app').replace(/\/$/, '');

/** Halaman pribadi (ruang belajar, guru, admin, akun) tidak untuk diindeks. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/ruang', '/guru', '/admin', '/kelas', '/karya', '/akun', '/notifikasi', '/masuk', '/daftar', '/gabung', '/keluar', '/status'] }],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
