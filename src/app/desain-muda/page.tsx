import type { Metadata } from 'next';
import { JalurBelajar } from '@/components/JalurBelajar';
import { JALUR } from '@/lib/jalur/data';

const j = JALUR['desain-muda'];
export const metadata: Metadata = { title: j.judul, description: j.ringkas, alternates: { canonical: '/desain-muda' } };

export default function Page() { return <JalurBelajar j={j} />; }
