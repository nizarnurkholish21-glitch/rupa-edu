'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getCurrentUser, isStaff } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import type { FormState } from '@/app/kelas/actions';

const KINDS = ['konsep', 'sejarah', 'tokoh', 'karya', 'teknik', 'panduan'] as const;
const LISENSI_FOTO = ['CC0', 'Public domain', 'CC BY 2.0', 'CC BY 3.0', 'CC BY 4.0', 'CC BY-SA 2.0', 'CC BY-SA 3.0', 'CC BY-SA 4.0'] as const;
const CATS = ['', 'motif', 'kriya', 'tekstil', 'arsitektur', 'seni_pertunjukan', 'museum', 'tokoh', 'teknik'] as const;
const httpsUrl = z.string().url().refine((u) => u.startsWith('https://'), 'Alamat sumber harus https://');
const Item = z.object({
  slug: z.string().regex(/^[a-z0-9-]{2,120}$/, 'Slug: huruf kecil, angka, tanda minus.'),
  title: z.string().trim().min(2).max(200), summary: z.string().trim().min(10, 'Ringkasan minimal 10 karakter.').max(600), body: z.string().max(20000),
  kind: z.enum(KINDS), topics: z.array(z.string().trim().min(1).max(40)).max(12), min_grade: z.number().int().min(1).max(12).nullable(),
  source_name: z.string().trim().min(3, 'Sumber wajib diisi.').max(300), source_url: httpsUrl.nullable(), license: z.string().trim().min(3, 'Lisensi/keterangan hak wajib diisi.').max(300),
  region: z.string().trim().max(120).nullable(), culture_category: z.enum(CATS).transform((v) => v || null),
  extra_sources: z.array(z.object({ name: z.string().min(2).max(200), url: httpsUrl })).max(10), image_credit: z.string().max(300).nullable(), published: z.boolean(),
  image_url: z.string().regex(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//, 'Alamat foto harus dari upload.wikimedia.org/wikipedia/commons/').max(500).nullable(),
  image_page: z.string().regex(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, 'Halaman sumber foto harus commons.wikimedia.org/wiki/File:…').max(500).nullable(),
  image_author: z.string().trim().min(1).max(200).nullable(), image_license: z.enum(LISENSI_FOTO).nullable(), image_alt: z.string().trim().min(5).max(300).nullable(),
}).refine((v) => !v.image_url || (v.image_page && v.image_author && v.image_license && v.image_alt), { message: 'Foto wajib lengkap: halaman sumber Commons, pembuat, lisensi, dan teks alternatif.', path: ['image_url'] });
const s = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();

export async function saveItem(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user || !isStaff(user)) return { error: 'Khusus staf (moderator/super admin).' };
  const extra = s(fd, 'extra_sources').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const i = l.lastIndexOf(' https://'); return i > 0 ? { name: l.slice(0, i).trim(), url: l.slice(i + 1) } : { name: l, url: '' }; });
  const p = Item.safeParse({
    slug: s(fd, 'slug'), title: s(fd, 'title'), summary: s(fd, 'summary'), body: String(fd.get('body') ?? ''), kind: s(fd, 'kind'),
    topics: s(fd, 'topics').split(',').map((t) => t.trim()).filter(Boolean), min_grade: s(fd, 'min_grade') ? Number(s(fd, 'min_grade')) : null,
    source_name: s(fd, 'source_name'), source_url: s(fd, 'source_url') || null, license: s(fd, 'license'), region: s(fd, 'region') || null,
    culture_category: s(fd, 'culture_category'), extra_sources: extra, image_credit: s(fd, 'image_credit') || null, published: fd.get('published') === '1',
    image_url: s(fd, 'image_url') || null, image_page: s(fd, 'image_page') || null, image_author: s(fd, 'image_author') || null,
    image_license: (s(fd, 'image_license') || null) as (typeof LISENSI_FOTO)[number] | null, image_alt: s(fd, 'image_alt') || null,
  });
  if (!p.success) return { error: `${p.error.issues[0]?.path.join('.')}: ${p.error.issues[0]?.message}` };
  if (p.data.published && !p.data.source_url && !p.data.extra_sources.length) return { error: 'Entri terbit wajib punya minimal satu sumber bertautan yang bisa diperiksa.' };
  const db = await createServerSupabase();
  const original = s(fd, 'original_slug');
  const { error } = original
    ? await db.from('public_items').update(p.data).eq('slug', original)
    : await db.from('public_items').insert(p.data);
  if (error) return { error: error.message.includes('duplicate') ? 'Slug sudah dipakai.' : 'Gagal menyimpan (periksa hak akses).' };
  revalidatePath('/nusantara'); revalidatePath(`/pengetahuan/${p.data.slug}`);
  redirect(`/admin/pengetahuan?ok=${p.data.slug}`);
}
