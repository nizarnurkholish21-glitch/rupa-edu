import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { SlideDeck } from '@/components/modul/SlideDeck';
import { getCurrentUser } from '@/lib/auth';
import { readPaket } from '@/lib/modul/paket';
import { Plan } from '@/lib/modul/types';
import { createServerSupabase } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Slide interaktif', robots: { index: false } };

const ROLE: Record<string, string> = { super_admin: 'super admin', school_admin: 'admin sekolah', teacher: 'guru', student: 'siswa', guardian: 'wali' };

function Info({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main id="konten" className="container" style={{ paddingTop: 48, paddingBottom: 48, maxWidth: 720 }}>
        <div className="notice"><strong>{title}</strong>{children}</div>
      </main>
      <Footer />
    </>
  );
}

/** Khusus guru: modul ajar hanya terbaca pemiliknya, admin sekolahnya, dan super admin (RLS). */
export default async function Slide({ params }: { params: Promise<{ id: string; ke: string }> }) {
  const { id, ke } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/masuk?lanjut=${encodeURIComponent(`/guru/modul/${id}/slide/${ke}`)}`);
  if (!/^[0-9a-f-]{36}$/.test(id) || !/^[1-8]$/.test(ke)) notFound();
  const db = await createServerSupabase();
  const { data: row } = await db.from('lesson_plans').select('id,data,paket').eq('id', id).maybeSingle();
  if (!row) {
    const roles = [...new Set(user.memberships.map((m) => ROLE[m.role] ?? m.role))].join(', ') || 'tanpa peran';
    return (
      <Info title="Slide ini khusus guru penyusun modul">
        Anda sedang masuk sebagai <strong>{user.displayName}</strong> ({roles}). Slide hanya bisa dibuka oleh akun guru yang menyusun modul ini (atau admin sekolahnya).
        Bila Anda guru penyusunnya, keluar lalu masuk lagi dengan akun guru di peramban ini. Bila modul sudah dihapus, slide juga tidak tersedia.
        <form action="/keluar" method="post" style={{ marginTop: 12 }}><button className="btn btn-secondary" type="submit">Keluar</button></form>
      </Info>
    );
  }
  const plan = Plan.safeParse(row.data), pk = readPaket(row.paket);
  const m = pk?.pertemuan.find((x) => x.ke === Number(ke));
  if (!plan.success || !m) {
    return (
      <Info title={`Paket pertemuan ${ke} belum ada`}>
        Tempel jawaban Claude untuk pertemuan ini di <Link href={`/guru/modul/${id}/claude`}>Paket Claude & Canvas</Link>, lalu buka slide lagi.
      </Info>
    );
  }
  return (
    <main id="konten">
      <SlideDeck m={m} bab={plan.data.sumber.bab} kelas={plan.data.identitas.kelas} backHref={`/guru/modul/${id}/claude`} total={plan.data.pertemuan.length} />
    </main>
  );
}
