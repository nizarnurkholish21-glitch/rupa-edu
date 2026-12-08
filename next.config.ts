import type { NextConfig } from 'next';

// Header keamanan dasar untuk semua halaman.
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  // CSP: hanya sumber sendiri + Supabase (+ bingkai Canva untuk pratinjau slide guru). Skrip inline Next.js diizinkan (tanpa nonce); objek/plugin, bingkai luar, dan basis lain diblokir.
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''),
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://*.supabase.co https://upload.wikimedia.org",
      "font-src 'self' data:",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
      "worker-src 'self' blob:",
      // Pratinjau slide Canva di halaman guru (Paket Claude & Canvas).
      "frame-src 'self' https://www.canva.com",
      "frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'",
    ].join('; '),
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Unggahan CSV nilai Canvas (maks. 2 MB) dan tempelan paket Claude lewat server action.
  experimental: { serverActions: { bodySizeLimit: '3mb' } },
  reactStrictMode: true,
  // Bank soal: SVG → PNG memakai resvg (biner native) dan font yang disertakan di repo.
  serverExternalPackages: ['@resvg/resvg-js'],
  outputFileTracingIncludes: { '/guru/bank-soal/**': ['./src/lib/banksoal/font/**'] },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
