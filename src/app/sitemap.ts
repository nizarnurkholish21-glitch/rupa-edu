import type { MetadataRoute } from 'next';
import { LABS } from '@/lib/artlab/labs';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://rupa-edu.vercel.app').replace(/\/$/, '');

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pub = [
    { p: '/', pr: 1 }, { p: '/perpustakaan', pr: 0.9 }, { p: '/art-lab', pr: 0.9 }, { p: '/galeri', pr: 0.8 },
    { p: '/nusantara', pr: 0.8 }, { p: '/cari', pr: 0.5 }, { p: '/cakupan', pr: 0.4 }, { p: '/privasi', pr: 0.3 }, { p: '/panduan', pr: 0.4 }, { p: '/desain-muda', pr: 0.7 }, { p: '/seni-berdampak', pr: 0.7 }, { p: '/panduan/guru', pr: 0.3 }, { p: '/panduan/siswa', pr: 0.3 }, { p: '/panduan/persetujuan-wali', pr: 0.3 },
  ];
  return [
    ...pub.map(({ p, pr }) => ({ url: `${SITE}${p}`, lastModified: now, changeFrequency: 'weekly' as const, priority: pr })),
    ...LABS.map((l) => l.slug).map((l) => ({ url: `${SITE}/art-lab/${l}`, lastModified: now, changeFrequency: 'monthly' as const, priority: 0.7 })),
  ];
}
