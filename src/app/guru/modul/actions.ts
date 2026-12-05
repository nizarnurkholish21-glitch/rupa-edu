'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { wibInputToIso } from '@/lib/lms/format';
import { KARYA } from '@/lib/modul/karya';
import { docxParagraphs, judulUnit, modulKePlan, parseModul, sesuaikanMenit, usulKarya } from '@/lib/modul/impor';
import { isTingkatSma, TP_SEKOLAH } from '@/lib/administrasi/referensi-sekolah';
import { extractSubbab, faseOf, generatePlan, romanGrade } from '@/lib/modul/generate';
import { lessonBody, rupaKey } from '@/lib/modul/lesson';
import { canvaEmbed, isCanvaShort, mergePaket, normalizeCanva, parsePaket, readPaket } from '@/lib/modul/paket';
import { Plan } from '@/lib/modul/types';
import type { FormState } from '@/app/kelas/actions';

async function ctx() {
  const user = await getCurrentUser();
  if (!user) redirect('/masuk');
  return { db: await createServerSupabase(), user };
}
const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const friendly = (m: string) => (/row-level security|permission denied|Hanya guru|Bukan/i.test(m) ? 'Anda tidak berwenang melakukan ini (khusus guru).' : m);

export async function createPlan(_p: FormState, fd: FormData): Promise<FormState> {
  const { db, user } = await ctx();
  const chapterId = z.string().uuid().safeParse(str(fd, 'chapter_id'));
  if (!chapterId.success) return { error: 'Pilih bab buku.' };
  const n = str(fd, 'pertemuan') === '5' ? 5 : 4;
  const jp = Math.min(6, Math.max(1, Number(str(fd, 'jp')) || 1));
  const menit = Math.min(60, Math.max(20, Number(str(fd, 'menit')) || 40));
  const { data: ch } = await db.from('book_chapters').select('id,book_id,title,start_index,end_index').eq('id', chapterId.data).maybeSingle();
  if (!ch) return { error: 'Bab tidak ditemukan atau Anda tidak memiliki akses ke buku ini.' };
  const { data: book } = await db.from('books').select('id,title,publisher,year,grade,semester,subject').eq('id', ch.book_id).maybeSingle();
  const { data: pages } = await db.from('book_pages').select('page_index,printed_label,content').eq('book_id', ch.book_id)
    .gte('page_index', ch.start_index).lte('page_index', Math.min(ch.end_index, ch.start_index + 80)).order('page_index');
  const ps = (pages ?? []) as { page_index: number; printed_label: string | null; content: string }[];
  const lbl = (i: number) => ps.find((p) => p.page_index === i)?.printed_label ?? String(i + 1);
  const school = user.memberships.find((m) => m.role === 'teacher' || m.role === 'school_admin');
  const grade = (book?.grade as number | null) ?? null;
  const plan = generatePlan({
    buku: String(book?.title ?? ''), bab: String(ch.title), halaman: ps.length ? `${lbl(ch.start_index)}–${lbl(ch.end_index)}` : '',
    penerbit: String(book?.publisher ?? ''), tahun: book?.year ? String(book.year) : '', subbab: extractSubbab(ps.map((p) => p.content)),
    pertemuan: n, karya: KARYA.some((k) => k.id === str(fd, 'karya')) ? str(fd, 'karya') : 'gambar',
    fase: /^[A-F]$/.test(str(fd, 'fase')) ? str(fd, 'fase') : faseOf(grade), kelas: /^(I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII)$/.test(str(fd, 'kelas')) ? str(fd, 'kelas') : romanGrade(grade),
    semester: (/^[12]$/.test(str(fd, 'semester')) ? str(fd, 'semester') : '') || (book?.semester ? String(book.semester) : ''), mapel: String(book?.subject ?? 'Seni Rupa'),
    sekolah: school?.school_name ?? '', penyusun: user.displayName, jp, menit, tahunAjaran: str(fd, 'tahun_ajaran'),
  });
  const { data, error } = await db.from('lesson_plans').insert({ title: `${ch.title} · ${String(book?.title ?? '')}`.slice(0, 200), data: plan, book_id: ch.book_id, chapter_id: ch.id }).select('id').single();
  if (error) return { error: friendly(error.message) };
  redirect(`/guru/modul/${data.id}?ok=baru`);
}

export async function savePlan(id: string, title: string, data: unknown): Promise<{ ok?: string; error?: string }> {
  const { db } = await ctx();
  if (!z.string().uuid().safeParse(id).success) return { error: 'Modul tidak dikenal.' };
  const p = Plan.safeParse(data);
  if (!p.success) return { error: `Isian belum valid: ${p.error.issues[0]?.path.join(' › ')} — ${p.error.issues[0]?.message}` };
  const t = title.trim().slice(0, 200);
  if (t.length < 2) return { error: 'Judul modul wajib diisi.' };
  const { error } = await db.from('lesson_plans').update({ title: t, data: p.data }).eq('id', id);
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/guru/modul/${id}`);
  return { ok: `Tersimpan ${new Date().toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' })} WIB.` };
}

export async function deletePlan(fd: FormData) {
  const { db } = await ctx();
  const id = z.string().uuid().parse(str(fd, 'id'));
  if (str(fd, 'konfirmasi') === 'HAPUS') await db.from('lesson_plans').delete().eq('id', id);
  redirect('/guru/modul');
}

/** Kirim ke kelas sebagai draf: 1 modul pekanan, 1 materi per pertemuan, 1 tugas karya berubrik. Guru meninjau lalu menerbitkan. */
export async function sendPlan(_p: FormState, fd: FormData): Promise<FormState> {
  const { db, user } = await ctx();
  const id = z.string().uuid().safeParse(str(fd, 'id')), cls = z.string().uuid().safeParse(str(fd, 'class_id'));
  if (!id.success || !cls.success) return { error: 'Pilih kelas.' };
  const week = Math.min(60, Math.max(1, Number(str(fd, 'week_no')) || 1));
  const { data: row } = await db.from('lesson_plans').select('id,title,data,book_id,chapter_id').eq('id', id.data).maybeSingle();
  if (!row) return { error: 'Modul tidak ditemukan.' };
  const plan = Plan.safeParse(row.data);
  if (!plan.success) return { error: 'Simpan modul terlebih dahulu.' };
  const p = plan.data;
  let due: string | null = null;
  try { due = wibInputToIso(str(fd, 'due_at')); } catch { return { error: 'Format tenggat tidak valid.' }; }
  const { data: ch } = row.chapter_id ? await db.from('book_chapters').select('start_index').eq('id', row.chapter_id).maybeSingle() : { data: null };
  const { data: mod, error: me } = await db.from('modules').insert({
    class_id: cls.data, week_no: week, title: p.sumber.bab.slice(0, 160) || row.title.slice(0, 160),
    summary: `Tujuan:\n${p.desain.tujuan}\n\nKarya akhir: ${p.karya.judul}`.slice(0, 2000), starts_on: str(fd, 'starts_on') || null,
  }).select('id').single();
  if (me || !mod) return { error: friendly(me?.message ?? 'Gagal membuat modul.') };
  const { data: pkRow } = await db.from('lesson_plans').select('paket').eq('id', id.data).maybeSingle();
  const pk = readPaket(pkRow?.paket);
  const lessons = p.pertemuan.map((m, i) => ({
    class_id: cls.data, module_id: mod.id, position: i, title: m.judul.slice(0, 160),
    body: lessonBody(p, m, pk?.pertemuan.find((x) => x.ke === i + 1)),
    book_id: row.book_id, chapter_id: row.chapter_id, page_from: ch?.start_index ?? null,
  }));
  const { error: le } = await db.from('lessons').insert(lessons);
  if (le) return { error: friendly(le.message) };
  const total = p.rubrik.reduce((a, r) => a + r.skor_maks, 0);
  const { error: ae } = await db.from('assignments').insert({
    class_id: cls.data, module_id: mod.id, title: p.karya.judul.slice(0, 160), due_at: due, max_points: total, max_images: 5, created_by: user.id,
    instructions: `${p.karya.deskripsi}\n\nAlat dan bahan: ${p.karya.alat_bahan}\n\nKumpulkan foto karya (dan foto proses) serta cerita singkat tentang karyamu.`.slice(0, 8000),
    rubric: p.rubrik.slice(0, 10).map((r) => ({ kriteria: r.kriteria, skor_maks: r.skor_maks, deskripsi: r.sangat_baik })),
  });
  if (ae) return { error: friendly(ae.message) };
  await db.from('lesson_plans').update({ sent_class_id: cls.data, sent_module_id: mod.id, sent_at: new Date().toISOString(), applied: null }).eq('id', id.data);
  revalidatePath(`/kelas/${cls.data}`);
  redirect(`/kelas/${cls.data}/modul/${mod.id}?ok=dari-modul`);
}

// ---------------------------------------------------------------- paket Claude → RUPA & Canvas

/** Tempel hasil Claude (blok JSON RUPA-PAKET). Pertemuan dengan nomor sama digantikan; yang lain tetap. */
export async function savePaket(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const id = z.string().uuid().safeParse(str(fd, 'id'));
  if (!id.success) return { error: 'Modul tidak dikenal.' };
  const text = String(fd.get('teks') ?? '');
  if (!text.trim()) return { error: 'Tempel jawaban Claude terlebih dahulu.' };
  const parsed = parsePaket(text);
  if ('error' in parsed) return { error: parsed.error };
  const { data: row } = await db.from('lesson_plans').select('id,data,paket,owner_id').eq('id', id.data).maybeSingle();
  if (!row) return { error: 'Modul tidak ditemukan.' };
  const plan = Plan.safeParse(row.data);
  if (!plan.success) return { error: 'Simpan modul terlebih dahulu.' };
  const merged = mergePaket(readPaket(row.paket), parsed.ok, plan.data.pertemuan.length);
  if ('error' in merged) return { error: merged.error };
  const { error } = await db.from('lesson_plans').update({ paket: merged.paket }).eq('id', id.data);
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/guru/modul/${id.data}/claude`);
  const parts = [merged.added.length ? `ditambahkan: pertemuan ${merged.added.join(', ')}` : '', merged.replaced.length ? `diperbarui: pertemuan ${merged.replaced.join(', ')}` : ''].filter(Boolean);
  const notes = parsed.notes.length ? ` Dirapikan otomatis: ${parsed.notes.slice(0, 6).join('; ')}${parsed.notes.length > 6 ? `; dan ${parsed.notes.length - 6} lainnya` : ''}.` : '';
  return { ok: `Paket tersimpan (${parts.join('; ')}).${notes} Periksa kelengkapan di bawah.` };
}

/** Isi atau ubah tautan slide Canva satu pertemuan (tautan "lihat" dari tombol Bagikan di Canva). */
export async function setCanva(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const id = z.string().uuid().safeParse(str(fd, 'id'));
  const ke = Number(str(fd, 'ke'));
  if (!id.success || !Number.isInteger(ke)) return { error: 'Data tidak valid.' };
  const raw = String(fd.get('canva_url') ?? '').slice(0, 3000);
  let url: string | undefined;
  const n = normalizeCanva(raw);
  if (n && 'error' in n) return { error: n.error };
  if (n) {
    url = n.url;
    // Tautan pendek (canva.link/… atau canva.com/d/…): ikuti pengalihannya sekali (hanya ke canva.com) agar bisa disematkan.
    if (isCanvaShort(url)) {
      try {
        const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(5000) });
        const loc = r.headers.get('location');
        const m = loc ? normalizeCanva(loc) : null;
        if (m && 'url' in m && m.url.includes('canva.com/design/')) url = m.url;
        else if (m && 'error' in m) return { error: m.error };
        else return { error: 'Tautan pendek Canva ini tidak bisa dibaca. Di Canva: Bagikan → atur akses "Siapa saja yang memiliki tautan" dapat melihat → Salin tautan, lalu tempel di sini.' };
      } catch {
        return { error: 'Tautan pendek Canva tidak bisa diperiksa saat ini. Coba lagi, atau salin tautan dari Bagikan → Salin tautan di Canva.' };
      }
    }
  }
  const { data: row } = await db.from('lesson_plans').select('paket').eq('id', id.data).maybeSingle();
  const pk = readPaket(row?.paket);
  const m = pk?.pertemuan.find((x) => x.ke === ke);
  if (!pk || !m) return { error: 'Tempel paket pertemuan ini terlebih dahulu.' };
  m.canva_url = url;
  const { error } = await db.from('lesson_plans').update({ paket: pk }).eq('id', id.data);
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/guru/modul/${id.data}/claude`);
  if (!url) return { ok: 'Tautan Canva dihapus.' };
  return { ok: canvaEmbed(url) ? 'Tautan Canva tersimpan dan bisa disematkan. Pratinjau tampil di bawah; unduh ulang .imscc lalu impor lagi ke Canvas.' : 'Tautan tersimpan, tetapi hanya tampil sebagai tautan (bukan slide tersemat). Gunakan Bagikan → Tautan lihat publik di Canva.' };
}

interface Applied { class_id: string; module_id: string; kuis: Record<string, { pretest?: string; posttest?: string }> }

/**
 * Terapkan paket ke kelas yang sudah menerima modul ini: materi per pertemuan diperbarui (riwayat untuk murid)
 * dan dibuat kuis latihan pretest/posttest (draf, 5 kesempatan, pembahasan tampil setelah mengerjakan).
 * Kuis yang sudah dikerjakan murid tidak diubah.
 */
export async function applyPaket(_p: FormState, fd: FormData): Promise<FormState> {
  const { db } = await ctx();
  const id = z.string().uuid().safeParse(str(fd, 'id'));
  if (!id.success) return { error: 'Modul tidak dikenal.' };
  const { data: row } = await db.from('lesson_plans').select('id,data,paket,applied,sent_class_id,sent_module_id').eq('id', id.data).maybeSingle();
  if (!row) return { error: 'Modul tidak ditemukan.' };
  if (!row.sent_class_id || !row.sent_module_id) return { error: 'Kirim modul ke kelas terlebih dahulu (bagian "Kirim ke kelas" di halaman modul).' };
  const plan = Plan.safeParse(row.data), pk = readPaket(row.paket);
  if (!plan.success || !pk) return { error: 'Tempel paket dari Claude terlebih dahulu.' };
  const cls = row.sent_class_id as string, mod = row.sent_module_id as string;
  const { data: modRow } = await db.from('modules').select('id').eq('id', mod).maybeSingle();
  if (!modRow) return { error: 'Modul pekanan di kelas sudah dihapus. Kirim ulang modul ke kelas.' };
  const prev = row.applied as Applied | null;
  const applied: Applied = prev && prev.class_id === cls && prev.module_id === mod ? prev : { class_id: cls, module_id: mod, kuis: {} };
  const { data: lessons } = await db.from('lessons').select('id,position').eq('module_id', mod);
  const kept: string[] = [];
  let made = 0, updated = 0;
  for (const m of pk.pertemuan) {
    const meeting = plan.data.pertemuan[m.ke - 1];
    if (!meeting) continue;
    const lesson = (lessons ?? []).find((l) => l.position === m.ke - 1);
    if (lesson) {
      const { error } = await db.from('lessons').update({ body: lessonBody(plan.data, meeting, m) }).eq('id', lesson.id);
      if (error) return { error: friendly(error.message) };
      updated++;
    }
    const slot = (applied.kuis[String(m.ke)] ??= {});
    for (const kind of ['pretest', 'posttest'] as const) {
      const soal = m[kind];
      if (!soal.length) continue;
      const old = slot[kind];
      if (old) {
        const { count } = await db.from('quiz_attempts').select('id', { count: 'exact', head: true }).eq('quiz_id', old);
        if ((count ?? 0) > 0) { kept.push(`${kind} P${m.ke}`); continue; }
        await db.from('quizzes').delete().eq('id', old);
      }
      const { data: q, error } = await db.from('quizzes').insert({
        class_id: cls, module_id: mod, title: `${kind === 'pretest' ? 'Pretest' : 'Posttest'} P${m.ke}: ${m.judul}`.slice(0, 160),
        instructions: kind === 'pretest' ? 'Latihan awal sebelum belajar. Jawab sejujurnya; nilai tidak dihitung.' : 'Latihan setelah belajar. Boleh diulang sampai 5 kali; pembahasan tampil setelah selesai.',
        max_attempts: 5, show_answers: true, published: false,
      }).select('id').single();
      if (error || !q) return { error: friendly(error?.message ?? 'Gagal membuat kuis.') };
      const { data: qs, error: qe } = await db.from('quiz_questions').insert(soal.map((s, i) => ({ quiz_id: q.id, kind: s.jenis, prompt: s.soal.slice(0, 2000), options: s.jenis === 'pilihan_ganda' ? s.pilihan : [], points: 1, position: i + 1 }))).select('id,position');
      if (qe || !qs) { await db.from('quizzes').delete().eq('id', q.id); return { error: friendly(qe?.message ?? 'Gagal menyimpan soal.') }; }
      const { error: ke } = await db.from('quiz_keys').insert(qs.map((x) => { const s = soal[(x.position as number) - 1]!; return { question_id: x.id, answer: rupaKey(s), explanation: s.pembahasan.slice(0, 2000) }; }));
      if (ke) { await db.from('quizzes').delete().eq('id', q.id); return { error: friendly(ke.message) }; }
      slot[kind] = q.id as string; made++;
    }
  }
  const { error } = await db.from('lesson_plans').update({ applied }).eq('id', id.data);
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/kelas/${cls}`);
  revalidatePath(`/guru/modul/${id.data}/claude`);
  return { ok: `Diterapkan ke kelas: ${updated} materi diperbarui, ${made} kuis latihan dibuat sebagai draf.${kept.length ? ` Tidak diubah karena sudah dikerjakan murid: ${kept.join(', ')}.` : ''} Terbitkan kuis dan materi di kelas setelah diperiksa.` };
}

/** Impor Modul Ajar (.docx) dokumen sekolah menjadi modul ajar RUPA milik guru (privat). Satu berkas = satu modul. */
export async function imporModul(_p: FormState, fd: FormData): Promise<FormState> {
  const { db, user } = await ctx();
  const files = fd.getAll('berkas').filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return { error: 'Pilih minimal satu berkas .docx.' };
  if (files.length > 12) return { error: 'Maksimal 12 berkas sekali impor.' };
  const pilihan = str(fd, 'karya');
  const karyaTetap = KARYA.some((k) => k.id === pilihan) ? pilihan : null; // kosong/"otomatis" = usulan per unit
  const school = user.memberships.find((m) => m.role === 'teacher' || m.role === 'school_admin');
  const tahunAjaran = str(fd, 'tahun_ajaran').slice(0, 20);
  const hasil: string[] = [], gagal: string[] = [];
  for (const f of files) {
    if (!/\.docx$/i.test(f.name)) { gagal.push(`${f.name}: bukan .docx`); continue; }
    if (f.size > 2_000_000) { gagal.push(`${f.name}: lebih dari 2 MB`); continue; }
    try {
      const m = parseModul(await docxParagraphs(await f.arrayBuffer()));
      if (!m.ditemukan.length) { gagal.push(`${f.name}: format modul tidak dikenali`); continue; }
      const u = judulUnit(m.judul);
      const semester = semesterSekolah(m.kelas, u.no);
      const plan = modulKePlan({ ...m, judul: u.judul, semester: semester ?? m.semester }, { karya: karyaTetap ?? usulKarya(u.judul), penyusun: user.displayName, sekolah: school?.school_name ?? '', tahunAjaran, namaBerkas: f.name });
      const { error } = await db.from('lesson_plans').insert({ title: `${u.judul} · Kelas ${m.kelas} (modul sekolah)`.slice(0, 200), data: plan });
      if (error) { gagal.push(`${f.name}: ${friendly(error.message)}`); continue; }
      hasil.push(`${u.judul}: ${plan.pertemuan.length} pertemuan${m.kurang.length ? ` (lengkapi: ${m.kurang.join(', ')})` : ''}`);
    } catch (e) { gagal.push(`${f.name}: ${(e as Error).message.slice(0, 120)}`); }
  }
  revalidatePath('/guru/modul');
  if (!hasil.length) return { error: `Tidak ada modul yang diimpor. ${gagal.join('; ')}` };
  return { ok: `Diimpor ${hasil.length} modul: ${hasil.join('; ')}.${gagal.length ? ` Gagal: ${gagal.join('; ')}.` : ''} Buka tiap modul untuk meninjau.` };
}

/** Semester unit menurut Prota sekolah (dokumen modul kadang menulis semester yang berbeda). */
function semesterSekolah(kelas: string, no: number | null): string | null {
  const t = kelas.trim().toUpperCase();
  if (!no || !isTingkatSma(t)) return null;
  const tp = TP_SEKOLAH[t].find((x) => x.kode === `${t === 'X' ? 10 : t === 'XI' ? 11 : 12}.${no}`);
  return tp && t !== 'XI' ? String(tp.semester) : null; // TP kelas XI tidak berurutan per unit
}

/** Rapikan modul hasil impor: judul, semester sesuai Prota, dan usulan karya akhir per unit (karya + rubrik diganti templat karya itu). */
export async function rapikanModulSekolah(): Promise<FormState> {
  const { db, user } = await ctx();
  const { data } = await db.from('lesson_plans').select('id,title,data').eq('owner_id', user.id);
  const { data: dk } = await db.from('teaching_assignments').select('tingkat,jp_per_minggu,menit_per_jp,tahun_ajaran').eq('owner_id', user.id).order('tahun_ajaran', { ascending: false });
  let n = 0, menitDiubah = 0; const gagal: string[] = [];
  for (const row of data ?? []) {
    const p = Plan.safeParse(row.data);
    if (!p.success || !p.data.sumber.buku.startsWith('Modul Ajar sekolah')) continue;
    const plan = p.data;
    const u = judulUnit(plan.sumber.bab);
    const kelas = plan.identitas.kelas;
    const sem = semesterSekolah(kelas, u.no);
    const karya = usulKarya(u.judul);
    const t = generatePlan({ buku: '', bab: u.judul, halaman: '', penerbit: '', tahun: '', subbab: [], pertemuan: 4, karya, fase: plan.identitas.fase, kelas, semester: plan.identitas.semester,
      mapel: plan.identitas.mapel, sekolah: plan.identitas.sekolah, penyusun: plan.identitas.penyusun, jp: plan.identitas.jp_per_pertemuan, menit: plan.identitas.menit_per_jp, tahunAjaran: plan.identitas.tahun });
    // Alokasi mengikuti Data Kelas guru untuk tingkat ini (1 pertemuan per minggu); menit kegiatan disesuaikan dan ditandai.
    const kls = (dk ?? []).find((x) => x.tingkat === kelas.trim().toUpperCase());
    let identitas = { ...plan.identitas, semester: sem ?? plan.identitas.semester };
    let pertemuan = plan.pertemuan;
    if (kls) {
      const r = sesuaikanMenit(plan.pertemuan, Number(kls.jp_per_minggu) * Number(kls.menit_per_jp));
      pertemuan = r.ms; menitDiubah += r.diubah;
      identitas = { ...identitas, jp_per_pertemuan: Number(kls.jp_per_minggu), menit_per_jp: Number(kls.menit_per_jp) };
    }
    const baru = Plan.safeParse({ ...plan, identitas, pertemuan, sumber: { ...plan.sumber, bab: u.judul }, karya: t.karya, rubrik: t.rubrik });
    if (!baru.success) { gagal.push(row.title as string); continue; }
    const { error } = await db.from('lesson_plans').update({ title: `${u.judul} · Kelas ${kelas} (modul sekolah)`.slice(0, 200), data: baru.data }).eq('id', row.id);
    if (error) gagal.push(row.title as string); else n += 1;
  }
  revalidatePath('/guru/modul');
  if (!n && !gagal.length) return { error: 'Belum ada modul hasil impor dokumen sekolah.' };
  return { ok: `Dirapikan ${n} modul: judul, semester sesuai Prota sekolah, dan usulan karya akhir per unit.${menitDiubah ? ` Menit ${menitDiubah} pertemuan disesuaikan dengan Data Kelas dan ditandai "Perlu ditinjau guru" di kegiatan inti.` : ''}${gagal.length ? ` Gagal: ${gagal.join('; ')}.` : ''}` };
}
