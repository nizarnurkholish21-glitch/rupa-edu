-- RUPA EDU — Administrasi Guru: kop mengikuti contoh surat sekolah + CP Fase F dari dokumen sekolah (2 Des 2026).

-- Kop: baris akreditasi dan warna kop (contoh SK sekolah: teks & garis kop berwarna biru tua).
alter table public.school_profiles
  add column akreditasi text check (char_length(akreditasi) <= 60),
  add column warna_kop  text check (warna_kop is null or warna_kop ~ '^[0-9A-Fa-f]{6}$');
grant insert (akreditasi, warna_kop), update (akreditasi, warna_kop) on public.school_profiles to authenticated;

-- Cap waktu "diperbarui" diisi database (ditampilkan sebagai tanda tersimpan di halaman pengaturan).
create or replace function public.touch_updated() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := clock_timestamp(); new.updated_by := coalesce(auth.uid(), new.updated_by); return new; end;
$$;
revoke execute on function public.touch_updated() from public, anon;
create trigger school_profiles_touch before update on public.school_profiles for each row execute function public.touch_updated();
create trigger academic_calendars_touch before update on public.academic_calendars for each row execute function public.touch_updated();
create trigger cp_reference_touch before update on public.cp_reference for each row execute function public.touch_updated();

-- CP Fase F Seni Rupa: disalin kata per kata dari dokumen yang dikirim pemilik. Dokumen itu berjudul
-- "Keputusan Kepala BSKAP Nomor 032/H/KR/2024", sedangkan acuan yang berlaku sejak Juli 2025 adalah 046/H/KR/2025;
-- karena itu "diperiksa" = false sampai super admin mencocokkannya. Tidak menimpa CP yang sudah diisi.
insert into public.cp_reference (mapel, fase, kelas, capaian_umum, elemen, rasional, sumber, halaman, diperiksa, updated_by)
values ('seni_rupa', 'F', $cp$Umumnya untuk Kelas XI–XII SMA/MA/Program Paket C$cp$, $cp$Pada akhir Fase F, peserta didik mampu secara mandiri mengembangkan gagasan kreatif berdasarkan hasil riset, pengalaman, minat, fenomena sosial, budaya, lingkungan, perkembangan ilmu pengetahuan, teknologi, dan isu global untuk menghasilkan karya seni rupa yang inovatif, komunikatif, estetis, serta memiliki nilai personal maupun sosial.

Peserta didik mampu memilih, memadukan, dan mengembangkan unsur rupa, prinsip desain, gaya, media, teknik, material, serta teknologi secara tepat sesuai tujuan penciptaan karya. Peserta didik mampu mengevaluasi proses kreatifnya secara kritis, mempresentasikan karya menggunakan bahasa seni rupa yang tepat, memberikan dan menerima umpan balik secara konstruktif, serta menunjukkan tanggung jawab terhadap dampak karya seni bagi masyarakat, budaya, lingkungan, dan kehidupan berkelanjutan.$cp$, $cp$[{"nama": "Mengalami (Experiencing)", "deskripsi": "Peserta didik menganalisis unsur rupa, prinsip desain, gaya, makna, fungsi, konteks budaya, serta perkembangan seni rupa lokal, nasional, dan global. Peserta didik melakukan eksplorasi berbagai referensi sebagai dasar pengembangan gagasan berkarya secara kritis dan kreatif."}, {"nama": "Merefleksikan (Reflecting)", "deskripsi": "Peserta didik mengevaluasi proses dan hasil penciptaan karya seni rupa secara kritis, objektif, dan mendalam. Peserta didik mempresentasikan karya menggunakan istilah seni rupa yang tepat, memberikan argumentasi terhadap konsep penciptaan karya, serta memberikan dan menerima umpan balik secara konstruktif."}, {"nama": "Berpikir dan Bekerja Artistik (Thinking and Working Artistically)", "deskripsi": "Peserta didik mengembangkan gagasan berdasarkan riset, observasi, pengalaman, serta berbagai sumber inspirasi. Peserta didik merancang proses kreatif, memilih media, teknik, material, dan teknologi yang sesuai, bekerja secara mandiri maupun kolaboratif, serta mampu mengelola keseluruhan proses penciptaan karya secara bertanggung jawab."}, {"nama": "Menciptakan (Making/ Creating)", "deskripsi": "Peserta didik menciptakan karya seni rupa yang inovatif berdasarkan hasil pengembangan gagasan pribadi maupun hasil kajian terhadap berbagai referensi. Karya menunjukkan penguasaan unsur rupa, prinsip desain, teknik, media, material, serta pemanfaatan teknologi sesuai kebutuhan penciptaan karya."}, {"nama": "Berdampak (Impacting)", "deskripsi": "Peserta didik menghasilkan karya seni rupa yang merespons isu sosial, budaya, lingkungan, kemanusiaan, maupun perkembangan zaman sehingga memberikan manfaat, membangun kesadaran, menginspirasi masyarakat, serta menunjukkan tanggung jawab sebagai warga negara yang berbudaya dan berkelanjutan."}]$cp$::jsonb, $cp$Mata pelajaran Seni dan Budaya merupakan wahana untuk menumbuhkan kepekaan peserta didik terhadap keindahan. Kepekaan terhadap keindahan membantu seseorang untuk dapat memaknai hidupnya dan menjalani hidupnya dengan optimal. Pembelajaran seni sangat penting untuk membangun kemampuan olah rasa peserta didik, sehingga mereka mampu meregulasi dirinya, memiliki sifat mencintai keindahan, menghargai keberagaman, dan menjunjung perdamaian.

Mata pelajaran Seni dan Budaya berfokus pada kemampuan seseorang untuk merespons sebuah situasi atau konflik melalui visual (seni rupa), bunyi (seni musik), pola dan gerak (seni tari), dan kesatuan gerak, ekspresi, dan suara (seni teater).

Pembelajaran seni rupa mendorong terbentuknya Profil Pelajar Pancasila melalui pembiasaan berpikir terbuka, kreatif, apresiatif, empatik, menghargai kearifan lokal dan kebinekaan global, mengolah rasa, serta mengembangkan nilai estetika, logika, dan etika. Pembelajaran seni rupa memberikan pengalaman mengamati, menikmati keindahan, dan mengalami proses refleksi diri untuk diekspresikan menjadi karya seni rupa yang berdampak bagi diri, lingkungan, maupun masyarakat.$cp$,
  $cp$Dokumen CP Fase F Seni Rupa dari SMA Alfa Centauri, berjudul "Keputusan Kepala BSKAP Nomor 032/H/KR/2024" (diterima 2 Des 2026); belum dicocokkan dengan Keputusan Kepala BSKAP Nomor 046/H/KR/2025$cp$, null, false, null)
on conflict (mapel, fase) do nothing;
