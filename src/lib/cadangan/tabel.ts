/** Tabel yang dicadangkan. Isi buku (halaman & potongan teks) tidak ikut: besar dan bisa dibuat ulang dari PDF. */
export const TABEL_CADANGAN = [
  'schools', 'school_profiles', 'school_features', 'profiles', 'memberships', 'academic_years', 'academic_calendars', 'cp_reference',
  'classes', 'class_teachers', 'enrollments', 'student_codes', 'guardian_links', 'guardian_invites', 'consent_records',
  'modules', 'lessons', 'assignments', 'submissions', 'grades', 'announcements', 'quizzes', 'quiz_questions', 'quiz_keys', 'quiz_attempts',
  'attendance_sessions', 'attendance_records', 'artworks', 'artwork_comments', 'artwork_reports', 'exhibitions', 'exhibition_items',
  'challenges', 'challenge_entries', 'lesson_plans', 'teaching_assignments', 'arena_sets', 'public_items', 'books', 'book_chapters', 'book_access', 'kunjungan_harian', 'permintaan_guru_tamu', 'guru_tamu', 'bank_soal_bab',
] as const;

export const BACA_SAYA = `CADANGAN DATA RUPA EDU

Berisi data yang boleh Anda lihat di RUPA EDU saat cadangan dibuat, satu berkas JSON per tabel.
Hak akses database berlaku: berkas ini tidak berisi data yang tidak boleh Anda lihat.

PENTING
- Berkas ini dapat berisi data pribadi siswa (nama, nilai, kehadiran, kode pribadi).
  Simpan di tempat aman milik sekolah, jangan dibagikan atau diunggah ke tempat umum.
- Foto karya tidak ikut (tetap di penyimpanan Supabase). Isi buku tidak ikut (bisa diunggah ulang dari PDF).
- Untuk memulihkan, hubungi pengelola teknis RUPA EDU dengan membawa berkas ini.
`;
