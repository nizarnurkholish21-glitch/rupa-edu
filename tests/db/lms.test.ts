// GERBANG FASE 2b: LMS. Hak akses kelas, tugas, nilai, kuis, dan foto karya ditegakkan oleh database (RLS).
// Alur inti yang diuji: guru membuat tugas → siswa mengumpulkan → guru menilai → siswa (dan walinya) melihat nilai.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, freshDatabase } from './harness';

const U = {
  adminA: { id: '00000000-0000-0000-0000-0000000000a0' },
  guruA1: { id: '00000000-0000-0000-0000-0000000000a1' }, // mengampu 7A
  guruA2: { id: '00000000-0000-0000-0000-0000000000a2' }, // mengampu 8B (sekolah sama)
  siswaA1: { id: '00000000-0000-0000-0000-0000000000b1' }, // 7A, punya wali
  siswaA2: { id: '00000000-0000-0000-0000-0000000000b2' }, // 7A
  siswaA3: { id: '00000000-0000-0000-0000-0000000000b3' }, // 8B
  waliA1: { id: '00000000-0000-0000-0000-0000000000c1' },
  guruB1: { id: '00000000-0000-0000-0000-0000000000d1' },
  siswaB1: { id: '00000000-0000-0000-0000-0000000000d2' },
  superAdmin: { id: '00000000-0000-0000-0000-0000000000e1' },
  umum: { id: '00000000-0000-0000-0000-0000000000f1' },
};
const SCHOOL_A = '10000000-0000-0000-0000-00000000000a';
const K7A = '30000000-0000-0000-0000-0000000000a1';
const K8B = '30000000-0000-0000-0000-0000000000a2';
const MOD = { terbit: '50000000-0000-0000-0000-000000000001', draf: '50000000-0000-0000-0000-000000000002' };
const TUGAS = { terbit: '60000000-0000-0000-0000-000000000001', draf: '60000000-0000-0000-0000-000000000002' };
const SUB_A2 = '70000000-0000-0000-0000-000000000002';
const KUIS = '80000000-0000-0000-0000-000000000001';
const Q = { pg: '81000000-0000-0000-0000-000000000001', bs: '81000000-0000-0000-0000-000000000002', isian: '81000000-0000-0000-0000-000000000003' };

let pool: pg.Pool;
beforeAll(async () => {
  pool = await freshDatabase('rupa_lms_test');
  await pool.query(readFileSync(join(__dirname, 'fixtures.sql'), 'utf8'));
  // Data kelas 7A disiapkan langsung (sebagai pemilik database); tiap tes lalu berjalan sebagai peran tertentu.
  await pool.query(`
    insert into public.modules (id, class_id, week_no, title, published) values
      ('${MOD.terbit}', '${K7A}', 1, 'Pekan 1: Garis dan arsiran', true),
      ('${MOD.draf}',   '${K7A}', 2, 'Pekan 2: Draf', false);
    insert into public.lessons (class_id, module_id, title, body, published) values
      ('${K7A}', '${MOD.terbit}', 'Jenis arsiran', 'Arsir sejajar dan silang.', true),
      ('${K7A}', '${MOD.terbit}', 'Materi draf', 'Belum siap.', false);
    insert into public.assignments (id, class_id, module_id, title, rubric, published, created_by) values
      ('${TUGAS.terbit}', '${K7A}', '${MOD.terbit}', 'Sketsa daun dengan arsiran',
       '[{"kriteria":"Teknik arsir","skor_maks":60},{"kriteria":"Komposisi","skor_maks":40}]', true, '${U.guruA1.id}'),
      ('${TUGAS.draf}', '${K7A}', null, 'Tugas draf', '[]', false, '${U.guruA1.id}');
    insert into public.submissions (id, assignment_id, class_id, student_id, body) values
      ('${SUB_A2}', '${TUGAS.terbit}', '${K7A}', '${U.siswaA2.id}', 'Karya siswa A-2');
    insert into public.announcements (class_id, title, body, created_by) values ('${K7A}', 'Bawa pensil 2B', 'Besok praktik.', '${U.guruA1.id}');
    insert into public.quizzes (id, class_id, title, published, max_attempts, show_answers) values ('${KUIS}', '${K7A}', 'Kuis arsiran', true, 1, true);
    insert into public.quiz_questions (id, quiz_id, position, kind, prompt, options, points) values
      ('${Q.pg}', '${KUIS}', 1, 'pilihan_ganda', 'Arsiran silang disebut…', '{hatching,cross-hatching,stippling}', 2),
      ('${Q.bs}', '${KUIS}', 2, 'benar_salah', 'Pensil 2B lebih lunak dari HB.', '{}', 1),
      ('${Q.isian}', '${KUIS}', 3, 'isian', 'Teknik titik-titik disebut…', '{}', 1);
    insert into public.quiz_keys (question_id, answer, explanation) values
      ('${Q.pg}', '1', 'Garis yang saling bersilangan.'), ('${Q.bs}', 'benar', 'B = black, lebih lunak.'), ('${Q.isian}', 'pointilis|pointilisme|stippling', '');
    insert into storage.buckets (id, name) values ('karya', 'karya') on conflict do nothing;
  `);
}, 60_000);
afterAll(async () => { await pool?.end(); });

const q = (actor: { id: string } | null, sql: string, params: unknown[] = []) => as(pool, actor, async (c) => (await c.query(sql, params)).rows);

describe('Sekolah dan kode bergabung', () => {
  it('hanya super admin yang bisa membuat sekolah; sekolah baru mendapat kode guru dan tahun ajaran', async () => {
    await expect(q(U.adminA, `select * from public.create_school('Sekolah Liar', 'sekolah-liar')`)).rejects.toThrow(/super admin/);
    const r = await as(pool, U.superAdmin, async (c) => {
      const s = (await c.query(`select * from public.create_school('Sekolah Demo C', 'sekolah-demo-c')`)).rows[0];
      const y = (await c.query('select label from public.academic_years where school_id = $1', [s.id])).rows;
      return { code: s.teacher_code as string, years: y.length };
    });
    expect(r.code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    expect(r.years).toBe(1);
  });

  it('pengguna baru menjadi guru dengan kode guru, lalu membuat kelas yang otomatis ia ampu dan berkode', async () => {
    const r = await as(pool, U.umum, async (c) => {
      await c.query(`update public.schools set teacher_code = 'GURUAAAA' where id = $1`, [SCHOOL_A]).catch(() => null); // umum tak berhak: diabaikan
      return null;
    });
    expect(r).toBeNull();
    await pool.query(`update public.schools set teacher_code = 'GURUKODE' where id = $1`, [SCHOOL_A]);
    const out = await as(pool, U.umum, async (c) => {
      const j = (await c.query(`select public.join_with_code('guru-kode') as j`)).rows[0].j;
      const k = (await c.query(`select * from public.create_class($1, '9D', 9, 'Seni Rupa')`, [SCHOOL_A])).rows[0];
      const teaches = (await c.query('select public.teaches_class($1) as t', [k.id])).rows[0].t;
      return { j, code: k.join_code as string, teaches };
    });
    expect(out.j.kind).toBe('guru');
    expect(out.code).toMatch(/^[A-Z0-9]{8}$/);
    expect(out.teaches).toBe(true);
  });

  it('siswa bergabung dengan kode kelas; kode salah dan kode yang ditutup ditolak', async () => {
    await pool.query(`update public.classes set join_code = 'KELAS7AA', join_enabled = true where id = $1`, [K7A]);
    await expect(q(U.umum, `select public.join_with_code('SALAH123')`)).rejects.toThrow(/Kode tidak dikenali/);
    const res = await as(pool, U.umum, async (c) => {
      await c.query(`select public.join_with_code('kelas7aa')`);
      return (await c.query('select id from public.classes')).rows.map((r) => r.id);
    });
    expect(res).toEqual([K7A]);
    await pool.query(`update public.classes set join_enabled = false where id = $1`, [K7A]);
    await expect(q(U.umum, `select public.join_with_code('KELAS7AA')`)).rejects.toThrow(/Kode tidak dikenali/);
    await pool.query(`update public.classes set join_enabled = true where id = $1`, [K7A]);
  });

  it('guru tidak bisa tersesat masuk sebagai siswa; pengunjung tanpa login tidak bisa memakai kode', async () => {
    await expect(q(U.guruA2, `select public.join_with_code('KELAS7AA')`)).rejects.toThrow(/guru atau admin/);
    await expect(q(null, `select public.join_with_code('KELAS7AA')`)).rejects.toThrow(/permission denied/);
  });

  it('kode guru hanya terlihat oleh super admin dan admin sekolah itu', async () => {
    expect((await q(U.adminA, 'select public.school_teacher_code($1) as c', [SCHOOL_A]))[0].c).toBe('GURUKODE');
    expect((await q(U.guruA1, 'select public.school_teacher_code($1) as c', [SCHOOL_A]))[0].c).toBeNull();
    // Tanpa ini siswa bisa mengintip kode guru lalu menjadikan dirinya guru.
    await expect(q(U.siswaA1, 'select teacher_code from public.schools')).rejects.toThrow(/permission denied/);
    await expect(q(U.guruA1, 'select * from public.schools')).rejects.toThrow(/permission denied/);
    expect((await q(U.siswaA1, 'select name from public.schools')).map((r) => r.name)).toEqual(['Sekolah Demo A']);
  });

  it('daftar siswa kelas hanya untuk pengelola kelas, berisi nama saja', async () => {
    const roster = await q(U.guruA1, 'select * from public.class_roster($1)', [K7A]);
    expect(roster.map((r) => r.display_name).sort()).toEqual(['Siswa A-1', 'Siswa A-2']);
    expect(Object.keys(roster[0]!)).toEqual(['student_id', 'display_name', 'joined_at']);
    expect(await q(U.guruA2, 'select * from public.class_roster($1)', [K7A])).toEqual([]);
    expect(await q(U.siswaA1, 'select * from public.class_roster($1)', [K7A])).toEqual([]);
  });
});

describe('Modul, materi, pengumuman', () => {
  it('siswa kelas hanya melihat modul dan materi yang terbit', async () => {
    expect((await q(U.siswaA1, 'select title from public.modules')).map((r) => r.title)).toEqual(['Pekan 1: Garis dan arsiran']);
    expect((await q(U.siswaA1, 'select title from public.lessons')).map((r) => r.title)).toEqual(['Jenis arsiran']);
  });
  it('guru kelas melihat draf; guru lain di sekolah yang sama dan sekolah lain tidak melihat apa pun', async () => {
    expect((await q(U.guruA1, 'select id from public.modules')).length).toBe(2);
    expect(await q(U.guruA2, 'select id from public.modules')).toEqual([]);
    expect(await q(U.guruB1, 'select id from public.lessons')).toEqual([]);
    expect(await q(U.siswaA3, 'select id from public.announcements')).toEqual([]);
  });
  it('hanya guru kelas yang bisa membuat modul; siswa dan guru lain ditolak', async () => {
    const ok = await as(pool, U.guruA1, async (c) => (await c.query(`insert into public.modules (class_id, week_no, title) values ($1, 3, 'Pekan 3')`, [K7A])).rowCount);
    expect(ok).toBe(1);
    await expect(q(U.siswaA1, `insert into public.modules (class_id, week_no, title) values ($1, 3, 'Ilegal')`, [K7A])).rejects.toThrow(/row-level security/);
    await expect(q(U.guruA2, `insert into public.modules (class_id, week_no, title) values ($1, 3, 'Ilegal')`, [K7A])).rejects.toThrow(/row-level security/);
  });
  it('materi tidak bisa dipasang ke modul kelas lain', async () => {
    await pool.query(`insert into public.class_teachers (class_id, user_id) values ($1, $2) on conflict do nothing`, [K8B, U.guruA1.id]);
    await expect(q(U.guruA1, `insert into public.lessons (class_id, module_id, title) values ($1, $2, 'Salah kelas')`, [K8B, MOD.terbit])).rejects.toThrow(/foreign key/);
    await pool.query(`delete from public.class_teachers where class_id = $1 and user_id = $2`, [K8B, U.guruA1.id]);
  });
  it('wali melihat pengumuman kelas anaknya', async () => {
    expect((await q(U.waliA1, 'select title from public.announcements')).map((r) => r.title)).toEqual(['Bawa pensil 2B']);
  });
});

describe('Alur tugas: kumpul → nilai → lihat nilai', () => {
  it('siswa melihat tugas terbit saja dan tidak melihat pengumpulan teman', async () => {
    expect((await q(U.siswaA1, 'select title from public.assignments')).map((r) => r.title)).toEqual(['Sketsa daun dengan arsiran']);
    expect(await q(U.siswaA1, 'select id from public.submissions')).toEqual([]);
  });
  it('siswa tidak bisa mengumpulkan ke tugas draf, ke kelas lain, atau atas nama teman', async () => {
    await expect(q(U.siswaA1, `insert into public.submissions (assignment_id, class_id, student_id, body) values ($1, $2, $3, 'x')`, [TUGAS.draf, K7A, U.siswaA1.id])).rejects.toThrow(/row-level security/);
    await expect(q(U.siswaA3, `insert into public.submissions (assignment_id, class_id, student_id, body) values ($1, $2, $3, 'x')`, [TUGAS.terbit, K7A, U.siswaA3.id])).rejects.toThrow(/row-level security/);
    await expect(q(U.siswaA1, `insert into public.submissions (assignment_id, class_id, student_id, body) values ($1, $2, $3, 'x')`, [TUGAS.terbit, K7A, U.siswaA2.id])).rejects.toThrow(/row-level security/);
  });
  it('ujung ke ujung: siswa kumpul, guru kelas menilai dengan rubrik, siswa & wali melihat nilai, siswa tak bisa mengubah lagi', async () => {
    const out = await as(pool, U.siswaA1, async (c) => {
      const sub = (await c.query(`insert into public.submissions (assignment_id, class_id, student_id, body, images)
        values ($1, $2, $3, 'Daun mangga, arsir silang', array[$4]) returning id`, [TUGAS.terbit, K7A, U.siswaA1.id, `${K7A}/${TUGAS.terbit}/${U.siswaA1.id}/1.jpg`])).rows[0].id as string;
      await c.query(`update public.submissions set body = 'Daun mangga (revisi)' where id = $1`, [sub]);
      // guru menilai di transaksi yang sama
      await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: U.guruA1.id, role: 'authenticated' })]);
      await c.query(`insert into public.grades (submission_id, class_id, score, rubric_scores, feedback)
        values ($1, $2, 85, '[{"kriteria":"Teknik arsir","skor":50},{"kriteria":"Komposisi","skor":35}]', 'Arsiran rapi.')`, [sub, K7A]);
      const graderSeen = (await c.query('select graded_by from public.grades where submission_id = $1', [sub])).rows[0].graded_by;
      // siswa melihat nilainya
      await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: U.siswaA1.id, role: 'authenticated' })]);
      const mine = (await c.query('select score, feedback from public.grades')).rows;
      const upd = (await c.query(`update public.submissions set body = 'curang' where id = $1`, [sub])).rowCount;
      const tamper = await c.query(`update public.grades set score = 100`).then((r) => r.rowCount, (e: Error) => e.message);
      // wali melihat nilai anaknya
      await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: U.waliA1.id, role: 'authenticated' })]);
      const wali = (await c.query('select score from public.grades')).rows;
      // teman sekelas tidak melihat nilai itu
      await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: U.siswaA2.id, role: 'authenticated' })]);
      const teman = (await c.query('select score from public.grades')).rows;
      return { graderSeen, mine, upd, tamper, wali, teman };
    });
    expect(out.graderSeen).toBe(U.guruA1.id);
    expect(out.mine).toEqual([{ score: '85.00', feedback: 'Arsiran rapi.' }]);
    expect(out.upd).toBe(0); // sudah dinilai: tidak bisa diubah
    expect(out.tamper).toBe(0);
    expect(out.wali).toEqual([{ score: '85.00' }]);
    expect(out.teman).toEqual([]);
  });
  it('nilai melebihi skor maksimal ditolak; guru lain tidak bisa menilai', async () => {
    await expect(q(U.guruA1, `insert into public.grades (submission_id, class_id, score) values ($1, $2, 120)`, [SUB_A2, K7A])).rejects.toThrow(/melebihi/);
    await expect(q(U.guruA2, `insert into public.grades (submission_id, class_id, score) values ($1, $2, 80)`, [SUB_A2, K7A])).rejects.toThrow(/row-level security/);
    await expect(q(U.guruB1, `insert into public.grades (submission_id, class_id, score) values ($1, $2, 80)`, [SUB_A2, K7A])).rejects.toThrow(/row-level security/);
  });
  it('siswa tidak bisa memindahkan pengumpulannya ke tugas lain', async () => {
    await expect(q(U.siswaA2, `update public.submissions set assignment_id = $1 where id = $2`, [TUGAS.draf, SUB_A2])).rejects.toThrow(/permission denied/);
  });
});

describe('Kuis', () => {
  it('siswa kelas melihat soal tapi tidak pernah melihat kunci jawaban', async () => {
    expect((await q(U.siswaA1, 'select id from public.quiz_questions')).length).toBe(3);
    expect(await q(U.siswaA1, 'select * from public.quiz_keys')).toEqual([]);
    expect(await q(U.siswaA1, 'select * from public.quiz_review($1)', [KUIS])).toEqual([]); // belum mengerjakan
    expect(await q(U.siswaA3, 'select id from public.quiz_questions')).toEqual([]);
  });
  it('dinilai di server: skor benar, isian menerima beberapa jawaban, kesempatan dibatasi, pembahasan terbuka setelah mengerjakan', async () => {
    const out = await as(pool, U.siswaA1, async (c) => {
      const a = (await c.query(`select score, max_score, results from public.submit_quiz($1, $2)`, [KUIS, JSON.stringify({ [Q.pg]: '1', [Q.bs]: 'salah', [Q.isian]: ' Pointilisme ' })])).rows[0];
      const again = await c.query(`select public.submit_quiz($1, '{}')`, [KUIS]).then(() => 'ok', (e: Error) => e.message);
      return { a, again };
    });
    expect(out.a.score).toBe('3.00');
    expect(out.a.max_score).toBe('4.00');
    expect(out.a.results).toEqual({ [Q.pg]: true, [Q.bs]: false, [Q.isian]: true });
    expect(out.again).toMatch(/habis/);
    const review = await as(pool, U.siswaA1, async (c) => {
      await c.query(`select public.submit_quiz($1, '{}')`, [KUIS]);
      return (await c.query('select question_id from public.quiz_review($1)', [KUIS])).rows.length;
    });
    expect(review).toBe(3);
  });
  it('siswa tidak bisa menulis percobaan atau skor sendiri', async () => {
    await expect(q(U.siswaA1, `insert into public.quiz_attempts (quiz_id, student_id, score, max_score) values ($1, $2, 4, 4)`, [KUIS, U.siswaA1.id])).rejects.toThrow(/permission denied/);
  });
});

describe('Foto karya (penyimpanan)', () => {
  const path = (stu: string) => `${K7A}/${TUGAS.terbit}/${stu}/foto.jpg`;
  it('siswa mengunggah ke folder miliknya saja, untuk tugas terbit di kelasnya', async () => {
    expect(await as(pool, U.siswaA1, async (c) => (await c.query(`insert into storage.objects (bucket_id, name) values ('karya', $1)`, [path(U.siswaA1.id)])).rowCount)).toBe(1);
    await expect(q(U.siswaA1, `insert into storage.objects (bucket_id, name) values ('karya', $1)`, [path(U.siswaA2.id)])).rejects.toThrow(/row-level security/);
    await expect(q(U.siswaA3, `insert into storage.objects (bucket_id, name) values ('karya', $1)`, [path(U.siswaA3.id)])).rejects.toThrow(/row-level security/);
    await expect(q(U.siswaA1, `insert into storage.objects (bucket_id, name) values ('karya', $1)`, [`${K7A}/${TUGAS.draf}/${U.siswaA1.id}/x.jpg`])).rejects.toThrow(/row-level security/);
  });
  it('foto hanya terlihat oleh pemilik, guru kelas, dan walinya', async () => {
    await pool.query(`insert into storage.objects (bucket_id, name) values ('karya', $1) on conflict do nothing`, [path(U.siswaA1.id)]);
    const seen = async (a: { id: string }) => (await q(a, `select name from storage.objects where bucket_id = 'karya'`)).length;
    expect(await seen(U.siswaA1)).toBe(1);
    expect(await seen(U.guruA1)).toBe(1);
    expect(await seen(U.waliA1)).toBe(1);
    expect(await seen(U.siswaA2)).toBe(0);
    expect(await seen(U.guruA2)).toBe(0);
    expect(await seen(U.guruB1)).toBe(0);
  });
});
