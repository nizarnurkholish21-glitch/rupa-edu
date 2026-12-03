'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Satu pengamat untuk semua efek gulir di situs:
 * - [data-reveal], [data-stagger], [data-img-reveal], .text-reveal → kelas .is-in saat masuk layar (sekali saja);
 * - [data-parallax="0.15"] → variabel --py mengikuti posisi gulir;
 * - .site-header → kelas .is-scrolled; .scroll-progress → variabel --sp.
 * Efek hanya aktif bila <html> punya kelas .fx (diatur di layout, mati bila pengguna memilih kurangi gerakan).
 */
export function ScrollFx() {
  const path = usePathname();
  useEffect(() => {
    const root = document.documentElement;
    const header = document.querySelector('.site-header');
    const bar = document.querySelector<HTMLElement>('.scroll-progress');
    const motion = root.classList.contains('fx');
    const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal], [data-stagger], [data-img-reveal], .text-reveal'));
    let io: IntersectionObserver | null = null;
    if (!motion || !('IntersectionObserver' in window)) targets.forEach((el) => el.classList.add('is-in'));
    else {
      io = new IntersectionObserver((entries) => {
        for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io?.unobserve(e.target); }
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
      targets.forEach((el) => io!.observe(el));
    }
    const para = motion ? Array.from(document.querySelectorAll<HTMLElement>('[data-parallax]')) : [];
    let raf = 0;
    const tick = () => {
      raf = 0;
      const y = window.scrollY;
      header?.classList.toggle('is-scrolled', y > 8);
      if (bar) { const max = document.documentElement.scrollHeight - window.innerHeight; bar.style.setProperty('--sp', String(max > 0 ? Math.min(1, y / max) : 0)); }
      const vh = window.innerHeight;
      for (const el of para) {
        const r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) continue;
        const k = Number(el.dataset.parallax) || 0.12;
        el.style.setProperty('--py', String(Math.round((r.top + r.height / 2 - vh / 2) * -k)));
      }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(tick); };
    tick();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { io?.disconnect(); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [path]);
  return null;
}
