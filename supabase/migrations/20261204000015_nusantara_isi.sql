-- RUPA EDU — Isi Warna Nusantara: 75 entri bersumber, mencakup 38 provinsi + entri nasional (tokoh, museum, teknik).
-- Ringkasan ditulis ulang oleh RUPA EDU dengan kata-kata sendiri; fakta mengacu pada sumber tertaut. Tanpa foto (lisensi).
-- Aman dijalankan ulang. Kolom budaya dibuat bila migrasi 10 belum dijalankan.
alter table public.public_items add column if not exists region text check (char_length(region) <= 120);
alter table public.public_items add column if not exists culture_category text check (culture_category in ('motif', 'kriya', 'tekstil', 'arsitektur', 'seni_pertunjukan', 'museum', 'tokoh', 'teknik'));
alter table public.public_items add column if not exists extra_sources jsonb not null default '[]'::jsonb check (jsonb_typeof(extra_sources) = 'array' and jsonb_array_length(extra_sources) <= 10);
alter table public.public_items add column if not exists image_credit text check (char_length(image_credit) <= 300);
create index if not exists public_items_culture_idx on public.public_items (culture_category) where culture_category is not null;
create index if not exists public_items_region_idx on public.public_items (region) where culture_category is not null;

insert into public.public_items (slug, title, summary, body, kind, topics, min_grade, source_name, source_url, license, published, region, culture_category, extra_sources)
values
($q$tari-saman$q$, $q$Tari Saman$q$,
 $q$Tari duduk dari dataran tinggi Gayo, Aceh, dengan gerak tangan dan badan yang serempak diiringi syair; tercatat UNESCO dalam Daftar Warisan yang Memerlukan Pelindungan Mendesak (2011).$q$,
 $q$Saman ditarikan dalam posisi duduk berbaris. Penari menepuk dada, paha, dan tangan sambil melantunkan syair, sehingga tubuh penari sendiri menjadi sumber irama. Kekompakan gerak menjadi daya tarik utamanya.

Dalam pelajaran seni rupa, Saman dapat diamati dari pola susunan penari, pengulangan gerak (ritme), dan busana serta ragam hias Gayo yang dikenakan.

UNESCO mencatat Tari Saman pada 2011 dalam Daftar Warisan Budaya Takbenda yang Memerlukan Pelindungan Mendesak.$q$,
 $q$karya$q$::public.content_kind, $q${"saman","tari","gayo","warisan budaya","ritme"}$q$::text[], 4,
 $q$UNESCO Intangible Cultural Heritage: Saman dance (00509)$q$, $q$https://ich.unesco.org/en/USL/saman-dance-00509$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Aceh$q$, $q$seni_pertunjukan$q$, $q$[]$q$::jsonb),
($q$rencong-aceh$q$, $q$Rencong$q$,
 $q$Senjata tikam khas Aceh yang kini dikenakan sebagai pelengkap busana adat dan lambang kehormatan; dibuat oleh pandai besi dengan keterampilan turun-temurun.$q$,
 $q$Rencong memiliki bilah bermata satu dengan bentuk yang khas. Kini rencong lebih banyak hadir sebagai pelengkap busana adat pada upacara, misalnya pernikahan, dan sebagai simbol keberanian serta identitas masyarakat Aceh.

Sebagai karya kriya logam, rencong menarik dipelajari dari bentuk bilah, hulu (pegangan), dan sarungnya yang dapat dihias. Ada beberapa jenis rencong, antara lain meupucok, meucugek, meukuree, dan pudoi.

Pembuatannya membutuhkan keterampilan pandai besi tradisional; upaya regenerasi perajin dilakukan agar tradisi ini tidak hilang.$q$,
 $q$karya$q$::public.content_kind, $q${"rencong","kriya logam","aceh","senjata tradisional"}$q$::text[], 7,
 $q$Indonesia Travel (Kemenparekraf): Rencong, the Traditional Weapon of Aceh$q$, $q$https://www.indonesia.travel/id-id/travel-ideas/culture/rencong-the-traditional-weapon-of-aceh-province/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Aceh$q$, $q$kriya$q$, $q$[{"name": "Republika: Pemuda Aceh dilatih membuat rencong (2021)", "url": "https://news.republika.co.id/berita/r0x7vh425/pemuda-aceh-dilatih-membuat-rencong"}]$q$::jsonb),
($q$ulos-batak$q$, $q$Ulos$q$,
 $q$Kain tenun tradisional masyarakat Batak di Sumatera Utara yang dipakai dan diberikan dalam upacara adat sebagai lambang doa, kasih, dan restu; ditetapkan sebagai Warisan Budaya Takbenda Indonesia pada 2014.$q$,
 $q$Ulos ditenun dengan tangan dan memiliki banyak jenis, masing-masing dengan kegunaan upacara tertentu. Tindakan memberikan ulos disebut mangulosi, lambang kasih sayang dan restu dari pemberi kepada penerima, misalnya dalam pernikahan.

Dalam seni rupa, ulos dapat dipelajari dari susunan garis, warna, dan motif tenunnya, serta bagaimana kerumitan motif dapat menandakan kedudukan dalam adat.

Ulos ditetapkan sebagai Warisan Budaya Takbenda Indonesia pada 17 Oktober 2014.$q$,
 $q$karya$q$::public.content_kind, $q${"ulos","tenun","batak","tekstil"}$q$::text[], 4,
 $q$Antara Sumut: Ulos ditetapkan sebagai warisan budaya nasional takbenda (2014)$q$, $q$https://sumut.antaranews.com/berita/169350/keseriusan-jr-saragih-supaya-ulos-mendunia$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sumatera Utara$q$, $q$tekstil$q$, $q$[{"name": "RRI: The Function of Ulos Cloth in Batak Culture (2026)", "url": "https://rri.co.id/en/art-and-culture/2565837/the-function-of-ulos-cloth-in-batak-culture-from-traditional-symbol-to-creative-pro"}]$q$::jsonb),
($q$gorga-batak-toba$q$, $q$Gorga Batak Toba$q$,
 $q$Ragam hias ukir dan lukis pada rumah adat Batak Toba yang memakai tiga warna: merah, putih, dan hitam.$q$,
 $q$Gorga adalah ornamen berupa ukiran dan lukisan yang menghiasi dinding dan bagian luar rumah adat Batak Toba (rumah bolon). Bentuknya berupa sulur dan lengkungan; sebagian motif menyerupai tumbuhan dan hewan.

Ciri khasnya adalah tiga warna, yaitu merah, putih, dan hitam. Masyarakat Batak Toba memaknai ketiga warna ini secara simbolis, dan gorga pada rumah seorang raja dapat berbeda dengan rumah warga biasa.

Coba susun pola berulang seperti gorga di Art Lab: /art-lab/pola.$q$,
 $q$karya$q$::public.content_kind, $q${"gorga","ornamen","ukiran","batak","ragam hias","warna"}$q$::text[], 7,
 $q$Jurnal Panggung ISBI Bandung: Makna seni ukiran gorga pada rumah adat Batak (2015)$q$, $q$https://jurnal.isbi.ac.id/index.php/panggung/article/download/20/24$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sumatera Utara$q$, $q$motif$q$, $q$[{"name": "LayaR ISBI Bandung: gorga tradisional dan modern (2020)", "url": "https://jurnal.isbi.ac.id/index.php/layar/article/download/1747/pdf"}]$q$::jsonb),
($q$songket-pandai-sikek$q$, $q$Songket Pandai Sikek$q$,
 $q$Songket dari Nagari Pandai Sikek, Tanah Datar, Sumatera Barat, ditenun dengan benang emas dan perak; ditetapkan sebagai Warisan Budaya Takbenda Indonesia (SK 270/P/2014).$q$,
 $q$Songket adalah kain tenun yang motifnya dibuat dengan menyisipkan benang tambahan, misalnya benang emas atau perak, di antara benang dasar. Pandai Sikek, di Kecamatan X Koto, Kabupaten Tanah Datar, dikenal sebagai salah satu sentra songket Minangkabau.

Keterampilan menenun diwariskan di dalam keluarga dan masyarakat setempat. Selain Pandai Sikek, songket juga berkembang di daerah lain di Sumatera Barat seperti Silungkang.

Pemerintah menetapkan Songket Pandai Sikek sebagai Warisan Budaya Takbenda Indonesia dalam domain kemahiran dan kerajinan tradisional.$q$,
 $q$karya$q$::public.content_kind, $q${"songket","tenun","minangkabau","tekstil"}$q$::text[], 4,
 $q$Okezone/RCTI+: Songket Minangkabau, Warisan Tenun yang Sarat Makna (2026)$q$, $q$https://www.rctiplus.com/news/detail/okezone/5453026/songket-minangkabau--warisan-tenun-yang-sarat-makna-dari-ranah-sumatera-barat$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sumatera Barat$q$, $q$tekstil$q$, $q$[{"name": "GNFI: Kain Songket Pandai Sikek", "url": "https://www.goodnewsfromindonesia.id/indonesiana/nasional/kain-songket-pandai-sikek-jenis-tenun-klasik-dan-mewah-dari-minangkabau"}]$q$::jsonb),
($q$rumah-gadang$q$, $q$Rumah Gadang$q$,
 $q$Rumah adat Minangkabau di Sumatera Barat dengan atap bergonjong melengkung tinggi; juga disebut Rumah Bagonjong.$q$,
 $q$Rumah gadang (rumah besar) berfungsi sebagai tempat tinggal keluarga besar sekaligus tempat musyawarah dan upacara. Atapnya yang runcing dan melengkung ke atas disebut gonjong, sering diibaratkan tanduk kerbau.

Dinding kayunya dihias ukiran dengan berbagai motif. Ada dua corak utama mengikuti laras adat, yaitu Koto Piliang dan Bodi Caniago. Di kawasan pesisir ada pula rumah gadang tanpa gonjong, seperti rumah Kajang Padati di Padang.

Bentuk gonjong kini banyak dipakai pada bangunan modern di Sumatera Barat.$q$,
 $q$karya$q$::public.content_kind, $q${"rumah gadang","arsitektur","minangkabau","gonjong"}$q$::text[], 4,
 $q$Jurnal Pangadereng (Kemendikbud): Rumah Kajang Padati, rumah gadang Minangkabau di Padang (2021)$q$, $q$https://jurnalpangadereng.kemdikbud.go.id/index.php/pangadereng/article/download/185/pdf$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sumatera Barat$q$, $q$arsitektur$q$, $q$[{"name": "RRI: Mengenal Rumah Gadang (2026)", "url": "https://rri.co.id/en/hiburan/2528392/mengenal-rumah-gadang-mahakarya-arsitektur-dan-kedalaman-filosofi-budaya-minang"}]$q$::jsonb),
($q$songket-melayu-riau$q$, $q$Tenun Songket Melayu Riau$q$,
 $q$Songket Melayu yang berkembang sejak masa Kerajaan Siak, ditenun dengan alat tenun bukan mesin (ATBM) dan sisipan benang emas atau perak.$q$,
 $q$Songket Melayu Riau, yang juga dikenal sebagai songket Siak, ditenun dengan teknik tradisional memakai alat tenun bukan mesin. Benang emas atau perak disisipkan pada benang dasar sehingga motifnya berkilau.

Songket dipakai dalam pernikahan adat, upacara resmi, dan sebagai busana kehormatan tokoh adat. Satu helai dapat dikerjakan berhari-hari hingga berbulan-bulan.

Motif-motifnya banyak terinspirasi dari alam dan memiliki makna dalam falsafah Melayu.$q$,
 $q$karya$q$::public.content_kind, $q${"songket","tenun","melayu","siak","tekstil"}$q$::text[], 4,
 $q$Indonesia Travel (Kemenparekraf): Tenun Songket Melayu Riau$q$, $q$https://www.indonesia.travel/id-id/destination/sumatra/riau/tenun-songket-melayu-riau/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Riau$q$, $q$tekstil$q$, $q$[{"name": "Jurnal Seni Rupa Trisakti: Kajian motif tenun songket Melayu Siak", "url": "https://e-journal.trisakti.ac.id/index.php/seni/article/download/1876/1609/3852"}]$q$::jsonb),
($q$mak-yong-kepulauan-riau$q$, $q$Mak Yong$q$,
 $q$Teater tradisional Melayu yang memadukan musik, tari, cerita, dialog, dan lawak; dihidupkan kembali di Kepulauan Riau dan diajukan Indonesia ke UNESCO.$q$,
 $q$Mak Yong dimainkan di Malaysia, Thailand selatan, dan Kepulauan Riau. Pertunjukannya menggabungkan nyanyian, tarian, musik, dan dialog. Di Kepulauan Riau, sebagian pemain mengenakan topeng.

Bagi pelajar seni rupa, Mak Yong menarik diamati dari rupa topeng, busana, dan penataan panggungnya.

Kementerian Kebudayaan mengajukan Teater Mak Yong ke UNESCO sebagai perluasan dari elemen Mak Yong yang sudah tercatat atas nama Malaysia.$q$,
 $q$karya$q$::public.content_kind, $q${"mak yong","teater","melayu","topeng"}$q$::text[], 7,
 $q$Antara: Indonesia ajukan tempe, jaranan, dan teater Mak Yong ke UNESCO$q$, $q$https://jatim.antaranews.com/berita/900973/indonesia-ajukan-tempe-jaranan-dan-teater-mak-yong-ke-unesco$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Kepulauan Riau$q$, $q$seni_pertunjukan$q$, $q$[{"name": "Asian Theatre Journal: The Revived Mak Yong Theatre in Indonesia's Riau Islands (2023)", "url": "https://soas-repository.worktribe.com/OutputFile/341534"}]$q$::jsonb),
($q$batik-jambi$q$, $q$Batik Jambi$q$,
 $q$Batik Melayu Jambi dengan motif flora dan fauna yang berdiri sendiri-sendiri (ceplok); angso duo menjadi salah satu motif ikoniknya.$q$,
 $q$Batik di Jambi sudah dikenal sejak masa Kesultanan Melayu Jambi dan awalnya dipakai kalangan bangsawan. Motifnya banyak mengambil bentuk tumbuhan dan hewan.

Ciri khasnya adalah motif yang tidak dirangkai, melainkan berdiri sendiri-sendiri, serta pewarnaan yang khas. Motif yang dikenal antara lain angso duo, kapal sanggat, dan tampuk manggis.

Coba tutup-celup ala batik di Art Lab: /art-lab/batik.$q$,
 $q$karya$q$::public.content_kind, $q${"batik","jambi","melayu","motif","tekstil"}$q$::text[], 4,
 $q$Mongabay: Batik Jambi gambarkan ragam hayati dari Sumatera (2017)$q$, $q$https://mongabay.co.id/2017/10/11/batik-jambi-gambarkan-ragam-hayati-dari-sentral-sumatera/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jambi$q$, $q$tekstil$q$, $q$[{"name": "Mongabay: Menjaga Batik Jambi (2021)", "url": "https://mongabay.co.id/2021/12/09/menjaga-batik-jambi/"}]$q$::jsonb),
($q$songket-palembang$q$, $q$Songket Palembang$q$,
 $q$Songket dari Sumatera Selatan yang hampir seluruh permukaannya dapat tertutup benang emas, seperti pada jenis lepus; ditetapkan sebagai Warisan Budaya Takbenda Indonesia pada 2013.$q$,
 $q$Songket Palembang memiliki beberapa jenis yang dibedakan dari motif dan benang yang dipakai. Jenis lepus dikenal sebagai yang tertua; namanya bermakna menutupi, karena benang emas menyebar di hampir seluruh permukaan kain. Jenis lain antara lain tabur (tawur) dengan motif kecil yang menyebar, serta limar.

Songket dipakai pada busana pengantin dan upacara adat Palembang. Dalam seni rupa, songket menarik dipelajari dari susunan motif, bidang tengah dan tepi kain, serta kilau benang logam.$q$,
 $q$karya$q$::public.content_kind, $q${"songket","tenun","palembang","tekstil"}$q$::text[], 4,
 $q$Jurnal Kalpataru Univ. PGRI Palembang: Motif tenun songket Jejawi dan songket Palembang (2024)$q$, $q$https://jurnal.univpgri-palembang.ac.id/index.php/Kalpa/article/view/16167/8463$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sumatera Selatan$q$, $q$tekstil$q$, $q$[{"name": "Jurnal Nivedana: jenis songket Palembang (lepus, berante, tabur, pulir, limar)", "url": "https://jurnal.radenwijaya.ac.id/index.php/NIVEDANA/article/download/825/479"}]$q$::jsonb),
($q$batik-besurek$q$, $q$Batik Besurek$q$,
 $q$Batik khas Bengkulu yang motifnya didominasi kaligrafi huruf Arab; besurek berarti bersurat atau bertulis. Kini sering dipadukan dengan motif bunga rafflesia.$q$,
 $q$Kata besurek dalam bahasa Bengkulu berarti bertulis. Motif dasarnya adalah huruf kaligrafi Arab yang dibuat dekoratif, sehingga lebih berfungsi sebagai ragam hias daripada untuk dibaca. Kehadirannya berkaitan dengan masuknya ajaran Islam ke Bengkulu.

Dalam perkembangannya, perajin menambahkan motif flora dan fauna, terutama bunga rafflesia yang menjadi ikon Bengkulu.

Batik besurek adalah contoh akulturasi: kaligrafi sebagai unsur rupa berpadu dengan teknik batik.$q$,
 $q$karya$q$::public.content_kind, $q${"batik","besurek","kaligrafi","bengkulu","akulturasi"}$q$::text[], 4,
 $q$Jalur Rempah (Kemendikbud): Besurek Batik, Calligraphic Fabric from Bengkulu$q$, $q$https://jalurrempah.kemdikbud.go.id/en/photo/besurek-batik-calligraphic-fabric-from-bengkulu-4645$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Bengkulu$q$, $q$tekstil$q$, $q$[{"name": "Jurnal Kajian Seni UGM: Akulturasi budaya Arab dalam motif kaligrafi batik besurek (2023)", "url": "https://journal.ugm.ac.id/jks/article/view/81340/0"}]$q$::jsonb),
($q$tenun-cual-bangka$q$, $q$Tenun Cual$q$,
 $q$Kain tenun khas Bangka Belitung dari Muntok yang memadukan teknik ikat (limar) dan sungkit; cual berarti mencelup benang dengan pewarna. Tercatat sebagai Warisan Budaya Takbenda Indonesia.$q$,
 $q$Kata cual merujuk pada proses mencelup benang sebelum ditenun. Kain ini dulu dikenal sebagai limar Muntok dan diperkirakan sudah ada sejak abad ke-17 atau ke-18.

Cual memadukan teknik ikat/limar dengan sungkit (benang tambahan), sehingga berbeda dari songket Palembang. Motifnya diambil dari tumbuhan dan hewan; sebagian motif hewan dibuat lebih abstrak.

Cual kini dikembangkan sebagai produk unggulan daerah dan ikon Bangka Belitung.$q$,
 $q$karya$q$::public.content_kind, $q${"cual","tenun","bangka belitung","ikat","tekstil"}$q$::text[], 4,
 $q$Katadata: Potensial jadi kerajinan unggulan Babel, sebaran tenun cual dipetakan (2019)$q$, $q$https://katadata.co.id/berita/nasional/5e9a5575677e1/potensial-jadi-kerajinan-unggulan-babel-sebaran-tenun-cual-dipetakan$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Kepulauan Bangka Belitung$q$, $q$tekstil$q$, $q$[{"name": "Jurnal Pendidikan Seni Rupa UNY: Kajian motif kain cual khas Bangka Belitung", "url": "https://journal.student.uny.ac.id/serupa/article/download/14855/14411"}]$q$::jsonb),
($q$tapis-lampung$q$, $q$Kain Tapis$q$,
 $q$Kain sarung adat Lampung dari tenunan benang kapas yang dihias sulaman benang emas atau perak dengan motif alam, flora, fauna, dan kapal.$q$,
 $q$Tapis adalah kain sarung yang dikenakan perempuan Lampung dari pinggang ke bawah. Kain dasarnya ditenun dari benang kapas bergaris, lalu dihias dengan sulaman benang emas atau perak memakai teknik sulam cucuk.

Motifnya mengambil bentuk alam seperti tumbuhan dan hewan, juga kapal dan lingkungan laut. Nilai sehelai tapis bergantung pada kerumitan motif, banyaknya benang emas, dan umur kain.

Selain tapis, Lampung juga memiliki sulam usus yang ditetapkan sebagai Warisan Budaya Takbenda Indonesia pada 2015.$q$,
 $q$karya$q$::public.content_kind, $q${"tapis","sulam","tenun","lampung","tekstil"}$q$::text[], 4,
 $q$Detik: Mengenal Kain Tapis Lampung, Fungsi dan Sejarahnya$q$, $q$https://www.detik.com/sumbagsel/budaya/d-6877348/mengenal-kain-tapis-lampung-fungsi-dan-sejarahnya$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Lampung$q$, $q$tekstil$q$, $q$[{"name": "Google Arts & Culture (Unit Pengelola Museum Seni): Woven Tales of Indonesia, Tapis", "url": "https://artsandculture.google.com/story/BQWB_qXGSV35ZA"}, {"name": "GNFI: Melestarikan sulam usus (2024)", "url": "https://www.goodnewsfromindonesia.id/2024/11/18/melestarikan-sulam-usus-kain-khas-lampung-yang-sarat-makna"}]$q$::jsonb),
($q$ondel-ondel$q$, $q$Ondel-ondel$q$,
 $q$Boneka besar pasangan laki-laki dan perempuan dalam kesenian Betawi, ditetapkan sebagai salah satu ikon budaya Betawi melalui Pergub DKI Jakarta No. 11 Tahun 2017.$q$,
 $q$Ondel-ondel dibuat dari rangka bambu yang dibalut kain, dengan kepala bertopeng dan rambut dari ijuk. Boneka ini diarak sambil diiringi musik Betawi. Pasangan laki-laki biasanya berwajah merah dan perempuan berwajah putih.

Pergub DKI Jakarta No. 11 Tahun 2017 menetapkannya sebagai salah satu ikon budaya Betawi, dan Pemprov DKI melarang penggunaannya untuk mengamen di jalan.

Bagi pelajar seni rupa, ondel-ondel adalah contoh karya tiga dimensi berskala besar yang dibuat dari bahan sederhana.$q$,
 $q$karya$q$::public.content_kind, $q${"ondel-ondel","betawi","boneka","topeng","seni rupa tiga dimensi"}$q$::text[], 1,
 $q$Dinas Kebudayaan DKI Jakarta: Ondel-Ondel Betawi, History and Its Speciality (2022)$q$, $q$https://dinaskebudayaan.jakarta.go.id/news_web/detailnews/ondel-ondel-betawi-history-and-its-speciality$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$DKI Jakarta$q$, $q$kriya$q$, $q$[{"name": "Jurnal Dimensia UNY: ondel-ondel dan Pergub 11/2017", "url": "https://journal.uny.ac.id/index.php/dimensia/article/download/64412/pdf/182609"}]$q$::jsonb),
($q$wayang-golek-sunda$q$, $q$Wayang Golek$q$,
 $q$Wayang boneka kayu tiga dimensi dari tanah Sunda, Jawa Barat; termasuk dalam elemen Wayang yang diakui UNESCO.$q$,
 $q$Berbeda dengan wayang kulit yang pipih, wayang golek berupa boneka kayu tiga dimensi yang dimainkan dalang dengan iringan gamelan dan sinden. Lakon yang dibawakan antara lain Ramayana dan Mahabharata, dengan dialog berbahasa Sunda.

Raut wajah golek (wanda) dipahat dan diwarnai mengikuti pakem, sehingga watak tokoh dapat dikenali dari bentuk dan warnanya.

UNESCO mengakui wayang, termasuk wayang golek, sebagai warisan budaya takbenda pada 2003 dan mencatatnya dalam daftar representatif pada 2008.$q$,
 $q$karya$q$::public.content_kind, $q${"wayang golek","sunda","kriya kayu","pertunjukan"}$q$::text[], 4,
 $q$UNESCO Intangible Cultural Heritage: Wayang puppet theatre$q$, $q$https://ich.unesco.org/en/RL/00063$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jawa Barat$q$, $q$seni_pertunjukan$q$, $q$[{"name": "Digilib UIN SGD: Wayang golek sebagai warisan budaya Islam Sunda (2018)", "url": "https://digilib.uinsgd.ac.id/15704/"}]$q$::jsonb),
($q$batik-banten$q$, $q$Batik Banten$q$,
 $q$Batik yang motifnya direkonstruksi dari ragam hias gerabah dan keramik temuan situs Banten Lama, dan banyak dinamai dari tokoh serta tempat Kesultanan Banten.$q$,
 $q$Revitalisasi batik Banten dimulai sekitar 2002 melalui pengkajian ragam hias pada artefak di kawasan situs Banten Lama, terutama gerabah dan keramik. Dari puluhan ragam hias itu, sebagian diadaptasi menjadi motif batik.

Nama motifnya banyak diambil dari tokoh dan tempat bersejarah, misalnya Surosowan dan Sabakingking. Warna yang dipakai cenderung lembut.

Batik Banten menjadi contoh bagaimana temuan arkeologi dapat menjadi sumber ide karya seni rupa.$q$,
 $q$karya$q$::public.content_kind, $q${"batik","banten","arkeologi","motif"}$q$::text[], 7,
 $q$Jurnal Historia UPI: Batik Banten$q$, $q$https://ejournal.upi.edu/index.php/historia/article/download/64534/27733$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Banten$q$, $q$motif$q$, $q$[{"name": "GNFI: Motif batik Banten dan artinya", "url": "https://www.goodnewsfromindonesia.id/2022/11/10/9-motif-batik-banten-dan-artinya-minim-corak-makhluk-hidup-karena-kuatnya-budaya"}]$q$::jsonb),
($q$tenun-gringsing$q$, $q$Tenun Gringsing$q$,
 $q$Kain tenun ikat ganda (dobel ikat) dari Desa Tenganan Pegringsingan, Karangasem, Bali; satu-satunya tenun dobel ikat di Indonesia dan dipakai dalam upacara.$q$,
 $q$Pada tenun ikat biasa, motif hanya dibuat pada salah satu benang, lungsi atau pakan. Pada gringsing, kedua benang diikat dan dicelup sesuai pola sebelum ditenun, sehingga motif baru tampak utuh ketika keduanya bertemu tepat. Pengerjaannya bisa memakan waktu bertahun-tahun.

Warnanya terbatas pada pewarna alami: merah, hitam kebiruan, dan krem. Gringsing dipakai dalam upacara seperti potong gigi dan pernikahan, dan dipercaya sebagai penolak bala.

Tenun ikat ganda di dunia hanya dikenal di tiga tempat: India (patola), Jepang, dan Tenganan.$q$,
 $q$teknik$q$::public.content_kind, $q${"gringsing","tenun ikat ganda","bali","tenganan","tekstil"}$q$::text[], 7,
 $q$Australian Museum: Balinese Expressions, Double Ikat Gringsing$q$, $q$https://australian.museum/learn/news/blog/balinese-expressions-double-ikat-gringsing/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Bali$q$, $q$teknik$q$, $q$[{"name": "Jurnal Imaji UNY: Tenun gringsing", "url": "https://journal.uny.ac.id/index.php/imaji/article/download/3632/3106"}, {"name": "Jalur Rempah Kemendikbud: Candlenut oil for gringsing colorant", "url": "https://jalurrempah.kemdikbud.go.id/en/article/candlenut-oil-the-basic-material-of-gringsing-woven-fabric-colorant-2142"}]$q$::jsonb),
($q$seni-ukir-jepara$q$, $q$Seni Ukir Jepara$q$,
 $q$Tradisi ukir kayu dari Jepara, Jawa Tengah, yang diwariskan turun-temurun; ditetapkan sebagai Warisan Budaya Takbenda Indonesia pada 2015 dan sedang diajukan ke UNESCO.$q$,
 $q$Jepara dikenal sebagai pusat ukir kayu sejak lama, dengan bahan utama kayu jati. Ukiran diterapkan pada mebel, panel dinding, hingga patung. Motif yang sering dibahas antara lain daun jumbai.

Salah satu karya khasnya adalah macan kurung: patung macan di dalam kurungan yang dipahat dari satu gelondong kayu utuh tanpa sambungan.

Pemerintah menetapkan seni ukir Jepara sebagai Warisan Budaya Takbenda pada 2015. Kementerian Kebudayaan sedang memproses pengajuannya ke UNESCO.$q$,
 $q$karya$q$::public.content_kind, $q${"ukir","kriya kayu","jepara","macan kurung"}$q$::text[], 4,
 $q$Pemprov Jawa Tengah: Empat karya budaya Jepara diusulkan jadi WBTb (2022)$q$, $q$https://jatengprov.go.id/beritadaerah/empat-karya-budaya-jepara-diusulkan-jadi-warisan-budaya-nasional$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jawa Tengah$q$, $q$kriya$q$, $q$[{"name": "RRI: Kemenbud proses pengajuan seni ukir Jepara ke UNESCO (2026)", "url": "https://rri.co.id/hiburan/2375821/kemenbud-prosesi-pengajuan-seni-ukir-jepara-ke-unesco-lewat-skema-safeguarding"}]$q$::jsonb),
($q$relief-borobudur$q$, $q$Relief Candi Borobudur$q$,
 $q$Candi Buddha abad ke-8–9 di Magelang yang dinding dan langkannya dihias relief, dengan 72 stupa berterawang di teras melingkar; Situs Warisan Dunia UNESCO sejak 1991.$q$,
 $q$Borobudur dibangun pada masa Wangsa Syailendra. Strukturnya bertingkat: kaki berbentuk punden dengan teras persegi, teras melingkar, dan stupa induk di puncak. Pembagian ini sejalan dengan pandangan kosmologi Buddha.

Relief pahatan pada dinding dan langkannya bercerita, sehingga pengunjung membaca kisah sambil berjalan mengelilingi candi. Di teras melingkar terdapat 72 stupa berterawang yang masing-masing berisi arca Buddha.

Bagi pelajar seni rupa, Borobudur adalah contoh seni relief, komposisi naratif, dan arsitektur yang menyatu. Candi ini dipugar dengan bantuan UNESCO pada 1970-an.$q$,
 $q$karya$q$::public.content_kind, $q${"borobudur","relief","candi","arsitektur","seni pahat"}$q$::text[], 4,
 $q$UNESCO World Heritage Centre: Borobudur Temple Compounds (592)$q$, $q$https://whc.unesco.org/en/list/592$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jawa Tengah$q$, $q$arsitektur$q$, $q$[]$q$::jsonb),
($q$gerabah-kasongan$q$, $q$Gerabah Kasongan$q$,
 $q$Kerajinan tanah liat dari Kasongan, Bantul, Yogyakarta, berupa guci, vas, celengan, dan patung; dikenal dengan teknik tempel dan dikukuhkan sebagai desa wisata sejak 1995.$q$,
 $q$Warga Kasongan sudah membuat perkakas tanah liat seperti kuali, kendil, dan anglo sejak lama. Kini produknya berkembang menjadi guci, vas, celengan, patung, hingga hiasan ruangan yang dijual sampai ke luar negeri.

Ciri yang sering disebut adalah teknik tempel, yaitu menambahkan hiasan tanah liat pada permukaan benda.

Pemerintah Kabupaten Bantul mengukuhkan Kasongan sebagai desa wisata pada 1995, dan banyak sekolah berkunjung untuk belajar membuat gerabah.$q$,
 $q$karya$q$::public.content_kind, $q${"gerabah","keramik","kriya tanah liat","yogyakarta"}$q$::text[], 1,
 $q$UGM: Kerajinan Kasongan mendunia di era global$q$, $q$https://ugm.ac.id/id/berita/377-kerajinan-kasongan-mendunia-di-era-global/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$DI Yogyakarta$q$, $q$kriya$q$, $q$[{"name": "Antara Jogja: Perajin gerabah Kasongan terus berinovasi (2012)", "url": "https://jogja.antaranews.com/berita/305809/perajin-gerabah-kasongan-terus-berinovasi-hadapi-persaingan"}]$q$::jsonb),
($q$topeng-malangan$q$, $q$Wayang Topeng Malangan$q$,
 $q$Seni pertunjukan topeng dari Malang, Jawa Timur, yang membawakan cerita Panji; tiap topeng berwarna khas sesuai watak tokohnya.$q$,
 $q$Wayang topeng Malangan menampilkan penari bertopeng yang memerankan tokoh-tokoh cerita Panji, seperti Panji Asmorobangun dan Dewi Sekartaji, dengan iringan gamelan.

Topengnya dipahat dari kayu dan diwarnai. Warna dan bentuk wajah, misalnya mata, hidung, dan kumis, menunjukkan watak tokoh: halus, gagah, atau kasar.

Pemerintah Provinsi Jawa Timur rutin menggelar pertunjukannya untuk mengenalkan warisan ini kepada generasi muda.$q$,
 $q$karya$q$::public.content_kind, $q${"topeng","malang","panji","kriya kayu","pertunjukan"}$q$::text[], 4,
 $q$Antara Jatim: Pergelaran Wayang Topeng Malangan Asmarandhana (2026)$q$, $q$https://jatim.antaranews.com/berita/1092476/pergelaran-wayang-topeng-malangan-asmarandhana$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jawa Timur$q$, $q$seni_pertunjukan$q$, $q$[{"name": "Jurnal Sejarah dan Budaya UM: pewarisan Topeng Malangan (2024)", "url": "https://journal2.um.ac.id/index.php/sejarah-dan-budaya/article/download/54110/13947"}]$q$::jsonb),
($q$reog-ponorogo$q$, $q$Reog Ponorogo$q$,
 $q$Seni pertunjukan dari Ponorogo, Jawa Timur, dengan topeng besar dadak merak; tercatat UNESCO dalam Daftar Warisan yang Memerlukan Pelindungan Mendesak (2024).$q$,
 $q$Reog Ponorogo memadukan tari, musik gamelan, dan atraksi kekuatan. Tokoh utamanya adalah Singo Barong, dengan topeng kepala harimau berhias bulu merak yang disebut dadak merak. Topeng besar ini diangkat penari dengan kekuatan gigi dan leher.

Dalam seni rupa, dadak merak adalah contoh kriya topeng berukuran besar yang memadukan kayu, kulit, bambu, dan bulu.

UNESCO mencatat Reog Ponorogo pada 2024 dalam Daftar Warisan Budaya Takbenda yang Memerlukan Pelindungan Mendesak.$q$,
 $q$karya$q$::public.content_kind, $q${"reog","topeng","ponorogo","pertunjukan"}$q$::text[], 4,
 $q$UNESCO Intangible Cultural Heritage: Reog Ponorogo performing art (01969)$q$, $q$https://ich.unesco.org/en/USL/reog-ponorogo-performing-art-01969$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jawa Timur$q$, $q$seni_pertunjukan$q$, $q$[]$q$::jsonb),
($q$gendang-beleq$q$, $q$Gendang Beleq$q$,
 $q$Kesenian musik dan tari suku Sasak di Lombok dengan dua gendang besar (beleq berarti besar); dimainkan dalam prosesi adat seperti nyongkolan.$q$,
 $q$Gendang beleq dimainkan berkelompok oleh belasan orang. Dua penabuh gendang besar menjadi pusat pertunjukan, diiringi alat lain seperti suling dan ceng-ceng, sambil berbaris dan menari.

Kesenian ini mengiringi nyongkolan, yaitu arak-arakan dalam rangkaian perkawinan adat Sasak. Dahulu gendang beleq disebut mengiringi dan menyemangati prajurit.

Para pemain mengenakan busana adat Sasak yang berwarna-warni, sehingga pertunjukannya juga kaya unsur rupa.$q$,
 $q$karya$q$::public.content_kind, $q${"gendang beleq","sasak","lombok","musik","pertunjukan"}$q$::text[], 4,
 $q$Jurnal Sendratasik UNP: Nilai budaya kesenian Gendang Beleq di Wanasaba$q$, $q$https://ejournal.unp.ac.id/index.php/sendratasik/article/view/124435/0$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nusa Tenggara Barat$q$, $q$seni_pertunjukan$q$, $q$[{"name": "Detik Bali: Mengenal Gendang Beleq", "url": "https://www.detik.com/bali/budaya/d-7221668/mengenal-gendang-beleq-alat-musik-tradisional-dari-pulau-lombok"}]$q$::jsonb),
($q$tenun-ikat-sumba$q$, $q$Tenun Ikat Sumba Timur$q$,
 $q$Tenun ikat lungsi dari Sumba Timur, NTT, dengan pewarna alam; kain untuk pria disebut hinggi dan sarung perempuan disebut lawu.$q$,
 $q$Pada tenun ikat lungsi, benang lungsi diikat sesuai pola lalu dicelup, sehingga bagian yang terikat tidak terkena warna. Prosesnya panjang, bisa sampai berbulan-bulan, dan banyak penenun masih memakai pewarna alam.

Hinggi adalah kain besar untuk pria yang dipakai dalam pertukaran adat, sedangkan lawu adalah sarung perempuan. Motifnya mengambil bentuk manusia, hewan seperti kuda dan udang, serta tumbuhan.

Selain ikat, Sumba Timur juga memiliki teknik pahikung (sungkit).$q$,
 $q$karya$q$::public.content_kind, $q${"tenun ikat","sumba","hinggi","tekstil","pewarna alam"}$q$::text[], 4,
 $q$Jurnal Dimensi Trisakti: Hinggi Sumba Timur dan jahitan uttu$q$, $q$https://e-journal.trisakti.ac.id/index.php/dimensi/article/download/20228/12090/82162$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nusa Tenggara Timur$q$, $q$tekstil$q$, $q$[{"name": "ERIA: Kain tenun Sumba Timur (Rambu Raing McCullagh)", "url": "https://www.eria.org/uploads/7_ch_3-Sumba-Timur-Tenun.pdf"}]$q$::jsonb),
($q$mbaru-niang-wae-rebo$q$, $q$Mbaru Niang Wae Rebo$q$,
 $q$Rumah adat kerucut berlantai lima di Kampung Wae Rebo, Manggarai, Flores; pembangunan kembalinya meraih UNESCO Asia-Pacific Heritage Award of Excellence 2012.$q$,
 $q$Mbaru niang berarti rumah kerucut. Atapnya dari ijuk dan ilalang yang menutup hampir sampai ke tanah. Rumah ini memiliki lima tingkat dengan fungsi berbeda; tingkat pertama (lutur) menjadi tempat tinggal keluarga besar.

Wae Rebo adalah kampung terakhir di Manggarai yang masih mempertahankan rumah jenis ini. Pembangunan kembali rumah-rumahnya dilakukan secara gotong royong bersama warga.

Pada 2012 kampung ini menerima Award of Excellence dalam UNESCO Asia-Pacific Awards for Cultural Heritage Conservation.$q$,
 $q$karya$q$::public.content_kind, $q${"mbaru niang","wae rebo","arsitektur","flores","rumah adat"}$q$::text[], 4,
 $q$Indonesia Travel (Kemenparekraf): Wae Rebo$q$, $q$https://www.indonesia.travel/id/id/destination/bali-nusa-tenggara/east-nusa-tenggara/flores---wae-rebo-village$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nusa Tenggara Timur$q$, $q$arsitektur$q$, $q$[{"name": "The Best in Heritage: Mbaru Niang (2013)", "url": "https://presentations.thebestinheritage.com/2013/Mbaru Niang"}]$q$::jsonb),
($q$tari-bali-tiga-genre$q$, $q$Tiga Genre Tari Tradisional Bali$q$,
 $q$Tari Bali dalam tiga kelompok, yaitu tari wali (sakral), bebali (semi-sakral), dan balih-balihan (hiburan); tercatat UNESCO pada 2015.$q$,
 $q$UNESCO mencatat sembilan tari Bali yang mewakili tiga genre: wali yang dipentaskan di bagian dalam pura, bebali untuk upacara, dan balih-balihan sebagai tontonan masyarakat.

Tari Bali kaya unsur rupa: busana, hiasan kepala, kipas, topeng, serta ekspresi mata dan jari yang sangat khas.

Unsur rupa itu dapat menjadi bahan pengamatan dan sketsa gerak di kelas.$q$,
 $q$karya$q$::public.content_kind, $q${"tari bali","pertunjukan","bali","busana"}$q$::text[], 4,
 $q$UNESCO Intangible Cultural Heritage: Three genres of traditional dance in Bali (00617)$q$, $q$https://ich.unesco.org/en/RL/three-genres-of-traditional-dance-in-bali-00617$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Bali$q$, $q$seni_pertunjukan$q$, $q$[]$q$::jsonb),
($q$sasirangan$q$, $q$Kain Sasirangan$q$,
 $q$Kain khas Banjar, Kalimantan Selatan, yang motifnya dibuat dengan menjelujur (menyirang) kain, menariknya, lalu mencelupnya; ditetapkan sebagai Warisan Budaya Takbenda Indonesia pada 2013.$q$,
 $q$Nama sasirangan berasal dari kata sirang, yaitu menjelujur atau menjahit dengan tangan. Kain dijahit jelujur mengikuti pola, benangnya ditarik dan disimpul agar kain mengerut, lalu dicelup. Bagian yang terlipat rapat tidak terkena warna sehingga terbentuk motif.

Menurut cerita rakyat, sasirangan pertama kali dibuat pada masa Patih Lambung Mangkurat. Dahulu kain ini dibuat untuk keperluan ritual dan pengobatan; kini dipakai sebagai busana dan aneka produk.

Teknik ini termasuk teknik rintang warna, sekerabat dengan jumputan, dan dapat dicoba di kelas dengan kain katun dan pewarna.$q$,
 $q$teknik$q$::public.content_kind, $q${"sasirangan","jelujur","rintang warna","banjar","tekstil"}$q$::text[], 4,
 $q$RRI Banjarmasin: Sasirangan tetap lestari lewat inovasi dan ekonomi kreatif$q$, $q$https://rri.co.id/banjarmasin/budaya/2618285/sasirangan-tetap-lestari-lewat-inovasi-dan-ekonomi-kreatif$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Kalimantan Selatan$q$, $q$teknik$q$, $q$[{"name": "Jurnal Pendidikan Seni Rupa UNY: Kain tradisional sasirangan", "url": "https://journal.student.uny.ac.id/serupa/article/download/3422/3112"}]$q$::jsonb),
($q$rumah-radakng$q$, $q$Rumah Radakng$q$,
 $q$Rumah panjang (betang) suku Dayak Kanayatn di Kalimantan Barat; replikanya di Pontianak, diresmikan 2013, berukuran panjang 138 meter.$q$,
 $q$Radakng adalah sebutan Dayak Kanayatn untuk rumah panjang, yaitu rumah panggung memanjang yang dihuni banyak keluarga sekaligus. Rumah seperti ini mencerminkan nilai kebersamaan dan gotong royong.

Rumah radakng mulai langka sejak 1960-an. Untuk melestarikannya, replika besar dibangun di Pontianak dan diresmikan pada 2 Juli 2013. Bangunan itu kini dipakai untuk kegiatan adat dan kesenian Dayak.

Bagi pelajar, rumah panjang menarik dikaji dari bentuk panggung, pengulangan bilik, dan ornamen Dayak pada bangunannya.$q$,
 $q$karya$q$::public.content_kind, $q${"rumah betang","radakng","dayak","arsitektur"}$q$::text[], 4,
 $q$Indonesia Travel (Kemenparekraf): Rumah Radakng$q$, $q$https://www.indonesia.travel/id-id/destination/kalimantan/west-kalimantan/rumah-radakng/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Kalimantan Barat$q$, $q$arsitektur$q$, $q$[{"name": "GNFI: Rumah Radakng Pontianak (2026)", "url": "https://www.goodnewsfromindonesia.id/2026/06/26/rumah-radakng-pontianak-rumah-adat-terpanjang-di-indonesia-kebanggaan-dayak-kanayatn"}]$q$::jsonb),
($q$huma-betang$q$, $q$Huma Betang$q$,
 $q$Rumah panjang tradisional Dayak Ngaju di Kalimantan Tengah yang berdiri di tepian sungai; melambangkan kebersamaan, kesetaraan, dan musyawarah.$q$,
 $q$Huma betang adalah rumah panggung memanjang yang dihuni banyak keluarga, dibangun di atas tiang kayu tinggi untuk menghindari banjir. Permukimannya berada di sepanjang sungai besar seperti Kapuas, Kahayan, Barito, Mentaya, dan Katingan.

Di halaman depan dapat ditemukan sapundu, patung kayu berbentuk manusia yang diukir khas Dayak Ngaju dan dipakai dalam upacara.

Contoh yang dikaji para peneliti antara lain Huma Gantung Buntoi di Pulang Pisau dan Betang Toyoi di Gunung Mas.$q$,
 $q$karya$q$::public.content_kind, $q${"huma betang","dayak ngaju","arsitektur","sapundu"}$q$::text[], 4,
 $q$Jurnal Arsitektur Melayu dan Lingkungan: Studi arsitektur rumah betang Kalimantan Tengah (2014)$q$, $q$https://journal.unilak.ac.id/index.php/arsitektur/article/view/795$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Kalimantan Tengah$q$, $q$arsitektur$q$, $q$[{"name": "Indonesia Travel: Rumah Adat Huma Betang", "url": "https://www.indonesia.travel/id-id/travel-ideas/heritage/huma-betang-traditional-house/"}]$q$::jsonb),
($q$ulap-doyo$q$, $q$Tenun Ulap Doyo$q$,
 $q$Tenun suku Dayak Benuaq di Tanjung Isuy, Kutai Barat, Kalimantan Timur, yang benangnya dibuat dari serat daun doyo; salah satu dari 33 kain yang ditetapkan sebagai Warisan Budaya Takbenda.$q$,
 $q$Ulap doyo berarti daun doyo. Serat daun doyo kuat sehingga dapat dipilin menjadi benang lalu ditenun. Pewarnaannya secara tradisional memakai bahan alam.

Kain ini dipakai dalam upacara adat dan tarian, dan kini juga dibuat menjadi tas, dompet, dan pakaian.

Ulap doyo adalah contoh bagaimana bahan tumbuhan setempat menjadi dasar sebuah tradisi tekstil.$q$,
 $q$karya$q$::public.content_kind, $q${"ulap doyo","tenun","dayak benuaq","serat alam","tekstil"}$q$::text[], 4,
 $q$Jurnal Selonding ISI Yogyakarta: Pemayuq dan tenun ulap doyo Dayak Benuaq$q$, $q$https://journal.isi.ac.id/index.php/selonding/article/download/12501/3614$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Kalimantan Timur$q$, $q$tekstil$q$, $q$[{"name": "Jurnal Dimensi Trisakti: pewarna alami tenun doyo", "url": "https://e-journal.trisakti.ac.id/index.php/dimensi/article/download/2864/2500"}]$q$::jsonb),
($q$rumah-baloy-mayo$q$, $q$Rumah Baloy Mayo$q$,
 $q$Rumah adat suku Tidung di Kalimantan Utara yang kini dipakai sebagai balai adat dan tempat wisata budaya.$q$,
 $q$Baloy Mayo, atau Baloy Adat Tidung Mayo, adalah rumah adat suku Tidung, salah satu suku asli Kalimantan Utara yang mendiami sekitar Tarakan, Bulungan, dan Nunukan.

Bangunan ini menjadi simbol identitas budaya masyarakat Tidung dan kini dimanfaatkan sebagai balai adat sekaligus tujuan wisata budaya.

Kalimantan Utara adalah salah satu provinsi termuda di Indonesia, sehingga dokumentasi budayanya masih terus bertambah.$q$,
 $q$karya$q$::public.content_kind, $q${"baloy","tidung","arsitektur","kalimantan utara"}$q$::text[], 4,
 $q$GNFI: Melihat Rumah Baloy Mayo, ikon budaya suku Tidung (2026)$q$, $q$https://www.goodnewsfromindonesia.id/2026/05/19/melihat-rumah-baloy-mayo-ikon-budaya-suku-tidung-di-kalimantan-utara$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Kalimantan Utara$q$, $q$arsitektur$q$, $q$[]$q$::jsonb),
($q$ubek-dayak$q$, $q$Ubek Dayak$q$,
 $q$Karya budaya Dayak dari Kalimantan Utara yang ditetapkan sebagai Warisan Budaya Takbenda Indonesia.$q$,
 $q$Pemerintah menetapkan Ubek Dayak dari Kalimantan Utara sebagai Warisan Budaya Takbenda Indonesia. Pada acara yang sama, Batu Narit Pa'manit ditetapkan sebagai cagar budaya peringkat nasional.

Sumber yang kami temukan belum menjelaskan bentuk dan teknik Ubek Dayak secara rinci. Guru dapat menelusurinya bersama siswa melalui dinas kebudayaan setempat sebagai tugas riset kecil.$q$,
 $q$karya$q$::public.content_kind, $q${"dayak","kalimantan utara","warisan budaya"}$q$::text[], 7,
 $q$VOI: Ubek Dayak dan Batu Narit Pa'manit Kaltara masuk daftar warisan budaya nasional$q$, $q$https://voi.id/en/news/543879$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Kalimantan Utara$q$, $q$kriya$q$, $q$[]$q$::jsonb),
($q$sulaman-karawo$q$, $q$Sulaman Karawo$q$,
 $q$Sulaman khas Gorontalo yang dibuat dengan mengiris dan mencabut benang kain sebelum menyulam mengikuti pola kotak-kotak; ditetapkan sebagai Warisan Budaya Takbenda pada 2014.$q$,
 $q$Karawo berarti sulaman. Pengerjaannya dimulai dengan membuat desain di atas kertas berpetak, lalu benang kain diiris dan dicabut sesuai pola. Ruang yang terbentuk kemudian diisi sulaman dengan jarum.

Jumlah benang yang dicabut harus tepat dan disesuaikan dengan jenis serta kerapatan kain, sehingga pekerjaan ini menuntut ketelitian tinggi. Tradisinya diwariskan perempuan Gorontalo, diperkirakan sejak abad ke-17.

Pola berpetak karawo mirip dengan piksel: siswa dapat merancang motif karawo di kertas kotak.$q$,
 $q$teknik$q$::public.content_kind, $q${"karawo","sulam","gorontalo","tekstil","pola"}$q$::text[], 4,
 $q$InfoPublik: Sulam karawo, warisan abad ke-17$q$, $q$https://infopublik.id/kategori/sorot-sosial-budaya/940906/sulam-karawo-warisan-abad-ke-17-yang-berbenah-untuk-go-internasional$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Gorontalo$q$, $q$teknik$q$, $q$[{"name": "Antara Gorontalo: Karawo diusulkan ke UNESCO", "url": "https://gorontalo.antaranews.com/berita/199589/karawo-khas-gorontalo-diusulkan-menjadi-warisan-budaya-tak-benda-ke-unesco"}, {"name": "Jambura History and Culture Journal: Pergeseran motif karawo (2025)", "url": "https://ejurnal.ung.ac.id/index.php/jhcj/article/download/32337/11124"}]$q$::jsonb),
($q$tenun-donggala$q$, $q$Tenun Donggala (Buya Sabe)$q$,
 $q$Tenun khas Donggala, Sulawesi Tengah, yang disebut buya sabe; jenisnya antara lain buya bomba (tenun ikat) dan buya subi (songket).$q$,
 $q$Masyarakat setempat menyebut sarung tenun Donggala buya sabe. Jenis tenun ikatnya dikenal sebagai buya bomba, sedangkan jenis songketnya disebut buya subi. Buya bomba dianggap yang paling sulit dibuat dan memiliki belasan motif lama.

Sarung Donggala dipakai pada pernikahan, khitanan, dan upacara adat. Tenun Donggala telah memperoleh indikasi geografis.

Pemerintah daerah mendorong regenerasi penenun, karena jumlah penenun muda terus berkurang.$q$,
 $q$karya$q$::public.content_kind, $q${"donggala","buya bomba","tenun ikat","kaili","tekstil"}$q$::text[], 4,
 $q$Jurnal Societies UNM: Analisis ikonografi kain tenun Donggala bermotif buya bomba$q$, $q$https://ojs.unm.ac.id/societies/article/view/73950$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sulawesi Tengah$q$, $q$tekstil$q$, $q$[{"name": "Google Arts & Culture (Unit Pengelola Museum Seni): Buya Bomba Kota' Sarong", "url": "https://artsandculture.google.com/incognito/asset/buya-bomba-kota-sarong/UwHFSGXLjoEl6w"}]$q$::jsonb),
($q$perahu-sandeq$q$, $q$Perahu Sandeq$q$,
 $q$Perahu layar bercadik suku Mandar, Sulawesi Barat, yang ramping, berlayar segitiga, dan dikenal sangat cepat; tercatat sebagai Warisan Budaya Takbenda Indonesia sejak 2014.$q$,
 $q$Sandeq, atau lopi sandeq, adalah perahu layar tanpa mesin milik masyarakat Mandar di pesisir Sulawesi Barat. Bentuknya kecil dan runcing dengan layar segitiga, sehingga lincah dan cepat.

Sandeq digunakan untuk melaut dan menangkap ikan. Pembuatannya diwariskan turun-temurun dan disertai doa serta pantangan adat. Setiap tahun pemerintah daerah menggelar lomba Sandeq.

Bagi pelajar seni rupa, sandeq adalah contoh desain yang memadukan fungsi, keseimbangan, dan keindahan bentuk.$q$,
 $q$karya$q$::public.content_kind, $q${"sandeq","perahu","mandar","desain","maritim"}$q$::text[], 4,
 $q$Jurnal Environmental Science UNM: Kearifan lokal lopi sandeq (2022)$q$, $q$https://ojs.unm.ac.id/JES/article/view/38016$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sulawesi Barat$q$, $q$kriya$q$, $q$[{"name": "GNFI: Lopi Sandeq, perahu layar suku Mandar", "url": "https://www.goodnewsfromindonesia.id/2022/11/09/lopi-sandeq-perahu-layar-tercepat-di-dunia-peninggalan-suku-mandar"}]$q$::jsonb),
($q$kolintang$q$, $q$Kolintang$q$,
 $q$Alat musik pukul bilah kayu dari Minahasa, Sulawesi Utara; tercatat UNESCO pada 2024 bersama balafon dari Mali, Burkina Faso, dan Pantai Gading.$q$,
 $q$Kolintang terdiri atas bilah-bilah kayu yang disusun dari nada rendah ke tinggi dan dipukul dengan pemukul. Biasanya dimainkan dalam ansambel beberapa kolintang dengan ukuran dan wilayah nada berbeda.

UNESCO mencatatnya pada 2024 sebagai elemen bersama: praktik budaya yang terkait balafon dan kolintang. Ini menunjukkan bahwa alat musik serupa dapat tumbuh di tempat yang sangat berjauhan.

Dalam seni rupa, kolintang dapat diamati dari bentuk resonator dan ukiran pada rangkanya.$q$,
 $q$karya$q$::public.content_kind, $q${"kolintang","minahasa","musik","kriya kayu"}$q$::text[], 4,
 $q$UNESCO Intangible Cultural Heritage: Balafon and kolintang (02131)$q$, $q$https://ich.unesco.org/en/RL/cultural-practices-and-expressions-linked-to-balafon-and-kolintang-in-mali-burkina-faso-cote-d-ivoire-and-indonesia-02131$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sulawesi Utara$q$, $q$seni_pertunjukan$q$, $q$[]$q$::jsonb),
($q$waruga-minahasa$q$, $q$Waruga$q$,
 $q$Kubur batu peninggalan tradisi megalitik Minahasa, Sulawesi Utara, berbentuk kotak beratap dengan ragam hias manusia, hewan, tumbuhan, dan geometris; dilindungi sebagai cagar budaya.$q$,
 $q$Waruga terdiri atas wadah berbentuk kotak dan tutup menyerupai atap rumah. Batu yang dipakai umumnya batuan lunak sejenis tras. Banyak waruga kini tertata di Sawangan, Minahasa Utara.

Permukaannya dihias pahatan berpola manusia, hewan, tumbuhan, dan geometris, sebagian distilasi atau digayakan. Ragam hias ini kini juga menjadi sumber motif batik Minahasa.

Waruga dilindungi sebagai cagar budaya dan menjadi sumber belajar sejarah sekaligus seni pahat.$q$,
 $q$karya$q$::public.content_kind, $q${"waruga","megalitik","minahasa","seni pahat","ragam hias"}$q$::text[], 7,
 $q$Repositori Kemendikbud: Kubur batu waruga di sub-etnis Tou'mbulu, Sulawesi Utara$q$, $q$https://repositori.kemdikbud.go.id/4191/1/kubur%20batu%20waruga.pdf$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sulawesi Utara$q$, $q$motif$q$, $q$[{"name": "Jurnal Kompetensi UNIMA: Makna simbolis ragam hias waruga di Maumbi", "url": "https://ejurnal.unima.ac.id/index.php/kompetensi/article/download/2892/1204/9216"}]$q$::jsonb),
($q$tongkonan-passura$q$, $q$Tongkonan dan Ukiran Passura'$q$,
 $q$Rumah adat Toraja, Sulawesi Selatan, beratap melengkung seperti perahu, yang dindingnya dihias ukiran passura' berwarna; tiap motif memiliki nama dan makna.$q$,
 $q$Tongkonan adalah rumah panggung keluarga Toraja dengan atap melengkung tinggi. Di bagian depan sering dipasang kabongo, patung kepala kerbau, sebagai penanda kehormatan keluarga.

Dindingnya dihias ukiran yang disebut passura'. Motifnya banyak diambil dari hewan dan tumbuhan, misalnya pa' tedong (kerbau), pa' manuk londong (ayam jantan), dan pa' barre allo (matahari). Ukiran dipahat sebelum dinding dipasang dan diwarnai.

Passura' menjadi media pesan moral para leluhur kepada keturunannya.$q$,
 $q$karya$q$::public.content_kind, $q${"tongkonan","toraja","ukiran","passura","arsitektur"}$q$::text[], 4,
 $q$Indonesian Journal of Pedagogical and Social Sciences UNM: Simbol passura' pada tongkonan (2021)$q$, $q$https://ojs.unm.ac.id/ijpss/article/view/24653/0$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sulawesi Selatan$q$, $q$arsitektur$q$, $q$[{"name": "Indonesia Travel: Rumah Adat Tongkonan", "url": "https://www.indonesia.travel/id-id/travel-ideas/heritage/tongkonan-traditional-house/"}, {"name": "Badan Bahasa Kemendikbud: Tongkonan, Mahakarya Arsitektur Tradisional Suku Toraja (2017)", "url": "https://lobo.apps01.yorku.ca/wp-content/uploads/2021/09/Rahayu-2017.pdf"}]$q$::jsonb),
($q$pinisi$q$, $q$Pinisi$q$,
 $q$Seni pembuatan kapal layar dari Sulawesi Selatan, terutama Tana Beru, Bira, dan Batu Licin di Bulukumba; tercatat UNESCO pada 2017.$q$,
 $q$Pinisi adalah kapal layar kayu bertiang dua dengan tujuh layar. Yang diakui UNESCO adalah keterampilan membangunnya: pengetahuan tentang kayu, perhitungan bentuk, kerja tim tukang, dan upacara yang menyertai setiap tahap.

Keterampilan ini diwariskan turun-temurun di antara para tukang kapal di Bulukumba.

Pinisi adalah contoh desain dan rekayasa tradisional yang memadukan fungsi, kekuatan, dan keindahan.$q$,
 $q$karya$q$::public.content_kind, $q${"pinisi","kapal","bulukumba","desain","maritim"}$q$::text[], 4,
 $q$UNESCO Intangible Cultural Heritage: Pinisi, art of boatbuilding in South Sulawesi (01197)$q$, $q$https://ich.unesco.org/en/RL/pinisi-art-of-boatbuilding-in-south-sulawesi-01197$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sulawesi Selatan$q$, $q$kriya$q$, $q$[]$q$::jsonb),
($q$tenun-kamohu-buton$q$, $q$Tenun Kamohu dan Tenun Buton$q$,
 $q$Tenun Kamohu dari Desa Watarumbe, Buton Tengah, ditetapkan sebagai Warisan Budaya Takbenda; tenun Buton dari Baubau dikenal dengan motif garis dan kotak serta pewarna alam.$q$,
 $q$Tenun Kamohu berasal dari Desa Watarumbe, Kabupaten Buton Tengah, dan dipakai sebagai pakaian adat. Kemendikbud menetapkannya sebagai Warisan Budaya Takbenda.

Di Kota Baubau, terutama Kampung Sulaa, tenun Buton masih dikerjakan. Motifnya banyak berupa garis dan kotak dengan makna simbolis, dan sebagian penenun kembali memakai pewarna alam dari tumbuhan sekitar rumah.

Tenun Buton berkembang sejak masa Kesultanan Buton.$q$,
 $q$karya$q$::public.content_kind, $q${"tenun","buton","kamohu","sulawesi tenggara","tekstil"}$q$::text[], 4,
 $q$Merahputih: Kain Tenun Kumohu jadi Warisan Budaya Tak Benda (2021)$q$, $q$https://merahputih.com/post/read/kain-tenun-kumohu-jadi-warisan-budaya-tak-benda$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sulawesi Tenggara$q$, $q$tekstil$q$, $q$[{"name": "Mongabay: Menjaga tenun Buton di tengah krisis iklim (2024)", "url": "https://mongabay.co.id/2024/05/31/menjaga-tenun-buton-di-tengah-krisis-iklim/"}, {"name": "Repositori Kemendikdasmen: Tenunan tradisional Buton (2001)", "url": "https://repositori.kemendikdasmen.go.id/28141/"}]$q$::jsonb),
($q$tenun-ikat-tanimbar$q$, $q$Tenun Ikat Tanimbar$q$,
 $q$Tenun ikat dari Kepulauan Tanimbar, Maluku, yang dipakai untuk keperluan adat, tarian, dan hadiah penyambutan; ditetapkan sebagai warisan budaya oleh SK Mendikbud.$q$,
 $q$Benang tenun ikat Tanimbar diikat sesuai pola lalu dicelup, sehingga bagian yang terikat tidak terkena warna. Setelah ditenun, pola itu muncul pada kain.

Kain ini dipakai dalam adat, tarian daerah, dan sebagai hadiah penyambutan. Pola-polanya juga menarik dikaji dari sisi geometri, termasuk pengulangan dan simetri.

Tenun ikat Tanimbar telah memperoleh sertifikat kekayaan intelektual untuk melindungi para perajinnya.$q$,
 $q$karya$q$::public.content_kind, $q${"tenun ikat","tanimbar","maluku","tekstil","geometri"}$q$::text[], 4,
 $q$Antara Ambon: Tenun ikat Tanimbar dapat sertifikat HKI$q$, $q$https://ambon.antaranews.com/berita/41286/tenun-ikat-tanimbar-dapat-sertifikat-hki$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Maluku$q$, $q$tekstil$q$, $q$[{"name": "Jurnal Moda UC: Tenun ikat Tanimbar", "url": "https://journal.uc.ac.id/index.php/moda/article/download/1802/1485"}]$q$::jsonb),
($q$tari-soya-soya$q$, $q$Tari Soya-Soya$q$,
 $q$Tari tradisional dari Ternate dan Tidore, Maluku Utara, yang menggambarkan semangat juang; salah satu dari beberapa tari perang di Maluku Utara.$q$,
 $q$Soya-soya adalah tari tradisional Maluku Utara yang berasal dari wilayah Ternate dan Tidore. Tari ini menggambarkan semangat juang dan biasa dipentaskan dalam penyambutan tamu atau upacara adat.

Selain soya-soya, Maluku Utara juga memiliki tari perang lain seperti cakalele dan wo wa.

Untuk pengamatan seni rupa, perhatikan properti yang dibawa penari serta warna dan bentuk busananya.$q$,
 $q$karya$q$::public.content_kind, $q${"soya-soya","tari","ternate","tidore","maluku utara"}$q$::text[], 4,
 $q$Indonesia Travel (Kemenparekraf): Tari Soya-Soya$q$, $q$https://www.indonesia.travel/th-en/travel-ideas/tari-soya-soya$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Maluku Utara$q$, $q$seni_pertunjukan$q$, $q$[{"name": "RRI Ternate: Gubernur Malut terima penghargaan 10 WBTb (2025)", "url": "https://rri.co.id/ternate/daerah/2044068/gubernur-malut-terima-penghargaan-10-warisan-budaya-takbenda"}]$q$::jsonb),
($q$ukiran-asmat$q$, $q$Ukiran Asmat$q$,
 $q$Seni ukir kayu suku Asmat di Papua Selatan yang berkaitan dengan penghormatan kepada leluhur; pemahatnya disebut wow ipits.$q$,
 $q$Bagi orang Asmat, mengukir bukan sekadar membuat hiasan. Ukiran dan patung, seperti patung mbis, menghubungkan masyarakat dengan arwah leluhur dan dipakai dalam upacara. Pemahat Asmat disebut wow ipits.

Menurut legenda Asmat, manusia pertama, Fumeripits, memahat patung lalu menghidupkannya dengan tabuhan tifa. Kisah ini menunjukkan betapa sakralnya kegiatan memahat.

Karya Asmat dipamerkan di museum dunia. Tantangan pelestariannya antara lain bahan kayu yang makin sulit didapat dan berkurangnya minat generasi muda.$q$,
 $q$karya$q$::public.content_kind, $q${"asmat","ukiran","patung","papua","kriya kayu"}$q$::text[], 4,
 $q$Jubi: Seni ukir Asmat, warisan budaya yang mendunia (2024)$q$, $q$https://jubi.id/tanah-papua/2024/seni-ukir-asmat-warisan-budaya-yang-mendunia$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Papua Selatan$q$, $q$kriya$q$, $q$[{"name": "RRI Nabire: Tradisi ukiran Asmat di Papua (2026)", "url": "https://rri.co.id/nabire/budaya/2386893/tradisi-ukiran-asmat-di-papua-identitas-spiritualitas-dan-warisan-leluhur"}, {"name": "Mongabay: Kala kayu besi menipis, budaya ukir Asmat bisa terkikis (2016)", "url": "https://mongabay.co.id/2016/09/13/kala-kayu-besi-menipis-budaya-ukir-asmat-bisa-terkikis/"}]$q$::jsonb),
($q$honai$q$, $q$Honai$q$,
 $q$Rumah adat bulat beratap kerucut jerami dari pegunungan tengah Papua, terutama Lembah Baliem, yang dibangun suku Dani, Lani, dan Yali.$q$,
 $q$Honai berdinding kayu rapat, tanpa jendela, dengan atap kerucut dari jerami yang menjulur hampir menyentuh tanah. Bentuk ini menahan panas di dalam rumah sehingga cocok untuk udara malam pegunungan yang dingin.

Selain tempat tinggal, honai menjadi tempat musyawarah dan pendidikan adat. Dalam pembagian ruang masyarakat setempat dikenal rumah untuk laki-laki, untuk perempuan, dan untuk ternak.

Honai adalah contoh arsitektur yang menjawab iklim setempat dengan bahan dari alam sekitar.$q$,
 $q$karya$q$::public.content_kind, $q${"honai","papua","arsitektur","dani","baliem"}$q$::text[], 1,
 $q$Indonesia Travel (Kemenparekraf): Rumah Honai$q$, $q$https://www.indonesia.travel/id-id/travel-ideas/culture/rumah-honai/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Papua Pegunungan$q$, $q$arsitektur$q$, $q$[{"name": "RRI: Honai, the Papuan House", "url": "https://rri.co.id/en/art-and-culture/2631329/honai-the-papuan-house-now-recognized-as-indonesian-national-cultural-heritage"}]$q$::jsonb),
($q$lukisan-kulit-kayu-khombow$q$, $q$Lukisan Kulit Kayu Khombow$q$,
 $q$Lukisan di atas kulit kayu khombow dari Kampung Asei, Danau Sentani, Papua; ditetapkan sebagai Warisan Budaya Takbenda Indonesia pada 2016.$q$,
 $q$Masyarakat Pulau Asei di Danau Sentani melukis di atas kulit kayu khombow dengan pewarna alami. Dahulu lukisan ini diterapkan pada pakaian kulit kayu para ondoafi (pemimpin adat); kini dibuat sebagai lukisan.

Motifnya antara lain matahari, ular, cicak, ikan, kura-kura, kaki burung, dan pola geometris. Setiap motif bermakna dalam budaya Sentani.

Khombow adalah contoh seni lukis tradisional dengan media non-kertas yang dapat menginspirasi eksplorasi media di kelas.$q$,
 $q$karya$q$::public.content_kind, $q${"khombow","lukisan kulit kayu","sentani","papua","seni lukis"}$q$::text[], 4,
 $q$Antara Papua: Lukisan Khombouw, jejak budaya tetap lestari di Sentani$q$, $q$https://papua.antaranews.com/berita/737297/artikel-lukisan-khombouw-jejak-budaya-tetap-lestari-di-sentani$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Papua$q$, $q$kriya$q$, $q$[{"name": "Berkala Arkeologi BRIN: Perkembangan lukisan kulit kayu di Kampung Asei", "url": "https://ejournal.brin.go.id/berkalaarkeologi/article/view/6654"}, {"name": "Mongabay: Lukisan kulit kayu Khombow di Sentani (2018)", "url": "https://mongabay.co.id/2018/06/01/ketika-hiu-gergaji-satwa-dan-manusia-diabadikan-dalam-lukisan-kulit-kayu-khombow-di-sentani/"}]$q$::jsonb),
($q$noken$q$, $q$Noken$q$,
 $q$Tas rajut atau anyam dari serat kayu atau daun buatan masyarakat Papua; tercatat UNESCO dalam Daftar Warisan yang Memerlukan Pelindungan Mendesak (2012).$q$,
 $q$Noken dibuat dari serat kulit kayu atau daun yang dipilin menjadi benang lalu dirajut atau dianyam. Noken dipakai membawa hasil kebun, barang dagangan, bahkan bayi, dan biasanya digantung dari kepala.

Bagi masyarakat Papua, noken melambangkan kerja keras, kebersamaan, dan identitas. Keterampilan membuatnya banyak diwariskan para mama Papua.

UNESCO mencatat noken pada 2012 karena jumlah pembuatnya menurun dan bahan alamnya makin sulit didapat.$q$,
 $q$karya$q$::public.content_kind, $q${"noken","papua","anyaman","serat alam","kriya"}$q$::text[], 1,
 $q$UNESCO Intangible Cultural Heritage: Noken multifunctional knotted or woven bag (00619)$q$, $q$https://ich.unesco.org/en/USL/noken-multifunctional-knotted-or-woven-bag-handcraft-of-the-people-of-papua-00619$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Papua$q$, $q$kriya$q$, $q$[]$q$::jsonb),
($q$rumah-kaki-seribu$q$, $q$Rumah Kaki Seribu (Mod Aki Aksa)$q$,
 $q$Rumah adat suku Arfak di Papua Barat yang berdiri di atas puluhan hingga ratusan tiang kayu; ditetapkan sebagai Warisan Budaya Takbenda Indonesia pada 2016.$q$,
 $q$Masyarakat Arfak menyebutnya mod aki aksa atau igkojei. Rumah ini berdiri di atas banyak tiang kayu yang rapat sehingga tampak seperti berkaki seribu, hanya memiliki dua pintu, dan tanpa jendela.

Satu rumah dapat dihuni lebih dari satu keluarga. Bentuk panggungnya melindungi penghuni dari hewan dan udara dingin pegunungan, dan pembangunannya dilakukan secara gotong royong.

Rumah ini kini mulai ditinggalkan, sehingga dokumentasi dan pelestariannya penting.$q$,
 $q$karya$q$::public.content_kind, $q${"rumah kaki seribu","arfak","papua barat","arsitektur"}$q$::text[], 4,
 $q$Direktorat Warisan dan Diplomasi Budaya: Mod Aki Aksa/Igkojei/Rumah Kaki Seribu, WBTb 2016$q$, $q$https://kebudayaan.kemdikbud.go.id/ditwdb/mod-aki-aksaigkojeirumah-kaki-seribu-warisan-budaya-takbenda-indonesia-2016/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Papua Barat$q$, $q$arsitektur$q$, $q$[{"name": "GNFI: Rumah Kaki Seribu, rumah adat suku Arfak", "url": "https://www.goodnewsfromindonesia.id/ragam/budaya/tidak-hanya-hewan-rumah-khas-suku-arfak-pun-berkaki-seribu"}]$q$::jsonb),
($q$ukiran-kamoro$q$, $q$Ukiran Kamoro$q$,
 $q$Seni ukir kayu suku Kamoro di pesisir Mimika, Papua Tengah, dengan gaya memanjang dan kontur tegas; motifnya terkait marga dan alam sekitar.$q$,
 $q$Suku Kamoro tinggal di pesisir Mimika dan dekat dengan sungai, sagu, dan perahu. Ukirannya memakai kayu dari hutan bakau dan hutan pantai.

Ciri yang menonjol adalah bentuk memanjang dengan kontur tegas. Motifnya diambil dari alam, seperti insang ikan, sungai, dan awan, dan sebagian terkait marga: seorang pengukir hanya boleh mengukir lambang leluhurnya sendiri kecuali diizinkan.

Kini pemerintah daerah menggelar lomba ukir agar generasi muda Kamoro terus mengukir.$q$,
 $q$karya$q$::public.content_kind, $q${"kamoro","ukiran","mimika","papua tengah","kriya kayu"}$q$::text[], 4,
 $q$Indonesia Travel (Kemenparekraf): Kamoro Wood Carving$q$, $q$https://www.indonesia.travel/au-en/destination/maluku-papua/papua-tengah/ukiran-kamoro$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Papua Tengah$q$, $q$kriya$q$, $q$[{"name": "Detik: Nuansa magis di balik ukiran suku Kamoro (2021)", "url": "https://news.detik.com/berita/d-5833409/nuansa-magis-di-balik-ukiran-eksotis-suku-kamoro-papua"}]$q$::jsonb),
($q$kain-timur-papua$q$, $q$Kain Timur$q$,
 $q$Kain tenun bernilai tinggi yang menjadi harta adat dan mas kawin di kawasan Kepala Burung Papua, antara lain bagi masyarakat Maybrat dan Moi di Papua Barat Daya.$q$,
 $q$Di Sorong, Sorong Selatan, dan Maybrat, kain timur dipertukarkan dalam pernikahan dan penyelesaian urusan adat. Banyak kain ini berasal dari wilayah timur Nusantara seperti Timor dan Flores, sehingga disebut kain timur.

Dalam budaya Maybrat, orang yang menyimpan banyak kain, terutama kain pusaka, disebut bobot dan berpengaruh dalam masyarakat. Nilai kain ditentukan oleh asal dan usianya.

Kain timur menunjukkan bagaimana sebuah karya tekstil dapat menjadi penghubung antardaerah dan penanda nilai sosial.$q$,
 $q$karya$q$::public.content_kind, $q${"kain timur","maybrat","moi","papua barat daya","tekstil"}$q$::text[], 7,
 $q$Proceedings I-CMME 2021 (Atlantis Press): Ethnomathematics in Kain Timur making, Moi tribe$q$, $q$https://www.atlantis-press.com/proceedings/icmme-21/125964056$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Papua Barat Daya$q$, $q$tekstil$q$, $q$[{"name": "Jurnal STFT Fajar Timur: Kepemimpinan bobot dan kain timur Maybrat", "url": "https://jurnal.stft-fajartimur.ac.id/index.php/lim/article/download/162/143/518"}]$q$::jsonb),
($q$gamelan$q$, $q$Gamelan$q$,
 $q$Orkestra perkusi tradisional Indonesia beserta perangkat alat musiknya; tercatat UNESCO dalam Daftar Representatif pada 2021.$q$,
 $q$Gamelan merujuk pada ansambel musik dan sekaligus seperangkat alatnya, antara lain gong, bilah-bilah logam, kendang, simbal, alat musik gesek, dan suling bambu. Gamelan berkembang dengan ciri berbeda di Jawa, Bali, Sunda, dan Lombok.

Diwariskan di sekolah maupun di keluarga dan sanggar, gamelan mengiringi upacara, tari, dan wayang. Memainkannya bersama melatih sikap saling menghargai.

Dalam seni rupa, perangkat gamelan dapat diamati dari ukiran rancakan (rangka) dan bentuk gong yang dibuat pandai logam.$q$,
 $q$karya$q$::public.content_kind, $q${"gamelan","musik","jawa","bali","sunda"}$q$::text[], 1,
 $q$UNESCO Intangible Cultural Heritage: Gamelan (01607)$q$, $q$https://ich.unesco.org/en/RL/gamelan-01607$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nasional$q$, $q$seni_pertunjukan$q$, $q$[{"name": "UNESCO: Decision 16.COM 8.B.16", "url": "https://ich.unesco.org/en/decisions/16.COM/8.B.16"}]$q$::jsonb),
($q$angklung$q$, $q$Angklung$q$,
 $q$Alat musik dari tabung-tabung bambu yang digantung pada rangka bambu dan diikat rotan, berasal dari tanah Sunda; tercatat UNESCO pada 2010.$q$,
 $q$Satu angklung terdiri atas dua sampai empat tabung bambu yang menghasilkan satu nada ketika digoyangkan. Karena itu, sebuah lagu dimainkan bersama: setiap pemain memegang nada tertentu dan harus masuk tepat waktu.

Angklung tradisional memakai tangga nada pentatonis. Pada 1938, Daeng Soetigna mengembangkan angklung bertangga nada diatonis yang kemudian banyak dipakai di sekolah.

UNESCO mendorong pelestariannya, termasuk keterampilan membuat angklung dan budidaya bambu sebagai bahannya.$q$,
 $q$karya$q$::public.content_kind, $q${"angklung","bambu","sunda","musik"}$q$::text[], 1,
 $q$UNESCO Intangible Cultural Heritage: Indonesian Angklung (00393)$q$, $q$https://ich.unesco.org/en/RL/00393$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jawa Barat$q$, $q$seni_pertunjukan$q$, $q$[{"name": "UNESCO: Decision 5.COM 6.18", "url": "https://ich.unesco.org/en/decisions/5.COM/6.18"}]$q$::jsonb),
($q$pencak-silat$q$, $q$Tradisi Pencak Silat$q$,
 $q$Seni bela diri Indonesia yang mencakup aspek mental-spiritual, bela diri, olahraga, dan seni; tercatat UNESCO pada 2019.$q$,
 $q$Istilah pencak lebih dikenal di Jawa, sedangkan silat lebih dikenal di Sumatera Barat. Setiap daerah menyerap pencak silat ke dalam budayanya, termasuk musik pengiring, busana, dan ungkapan lisan.

Gerak pencak silat dipengaruhi unsur seni: ada kesatuan tubuh dan gerak yang selaras dengan musik. Pengetahuannya diajarkan di perguruan, termasuk salam, ungkapan filosofis, pantun, dan cara memainkan alat musik.

UNESCO menilai tradisi ini mempererat persahabatan dan saling menghormati.$q$,
 $q$karya$q$::public.content_kind, $q${"pencak silat","bela diri","seni gerak","musik"}$q$::text[], 4,
 $q$UNESCO Intangible Cultural Heritage: Traditions of Pencak Silat (01391)$q$, $q$https://ich.unesco.org/en/RL/traditions-of-pencak-silat-01391$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nasional$q$, $q$seni_pertunjukan$q$, $q$[{"name": "UNESCO: Decision 14.COM 10.B.15", "url": "https://ich.unesco.org/en/decisions/14.COM/10.B.15"}]$q$::jsonb),
($q$kebaya$q$, $q$Kebaya$q$,
 $q$Busana atasan berbukaan depan yang sering bersulam dan dipadukan dengan sarung; tercatat UNESCO pada 2024 sebagai elemen bersama lima negara termasuk Indonesia.$q$,
 $q$Kebaya dikancing dengan bros atau kancing, panjangnya beragam, dan biasanya dipadukan dengan kain atau sarung. Kebaya dipakai dalam acara sehari-hari maupun resmi, dan juga dalam tari, teater, dan film.

Membuat kebaya melibatkan keterampilan memilih dan memotong kain, merancang, menjahit, dan menyulam. Dahulu keterampilan ini diwariskan dari ibu ke anak perempuan; kini juga diajarkan di sekolah dan lokakarya.

Elemen ini diajukan bersama oleh Brunei Darussalam, Indonesia, Malaysia, Singapura, dan Thailand.$q$,
 $q$karya$q$::public.content_kind, $q${"kebaya","busana","sulam","tekstil"}$q$::text[], 4,
 $q$UNESCO Intangible Cultural Heritage: Kebaya, knowledge, skills, traditions and practices (02090)$q$, $q$https://ich.unesco.org/en/RL/kebaya-knowledge-skills-traditions-and-practices-02090$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nasional$q$, $q$tekstil$q$, $q$[]$q$::jsonb),
($q$raden-saleh$q$, $q$Raden Saleh$q$,
 $q$Pelukis (1811–1880) yang lama belajar dan berkarya di Eropa; lukisannya Penangkapan Pangeran Diponegoro (1857) menjadi salah satu lukisan paling terkenal di Indonesia.$q$,
 $q$Raden Saleh Sjarif Boestaman dianggap seniman Indonesia pertama yang secara serius mempelajari seni lukis Barat di Eropa. Ia dikenal dengan lukisan hewan, alam, dan peristiwa sejarah.

Penangkapan Pangeran Diponegoro (1857, cat minyak di kanvas, sekitar 112 × 178 cm) dibuatnya sebagai tanggapan atas lukisan serupa karya Nicolaas Pieneman. Dalam versi Raden Saleh, Diponegoro tampil bermartabat dan tidak ada bendera Belanda. Lukisan ini kini menjadi koleksi Istana Kepresidenan.

Bahan diskusi kelas: bandingkan dua versi lukisan itu dan bagaimana komposisi dapat menyampaikan sudut pandang.$q$,
 $q$tokoh$q$::public.content_kind, $q${"raden saleh","seni lukis","sejarah seni","diponegoro"}$q$::text[], 7,
 $q$Sekretariat Kabinet RI: Mengenal Koleksi Benda Seni Kenegaraan (Bag. 3)$q$, $q$https://setkab.go.id/mengenal-koleksi-benda-seni-kenegaraan-bag-3/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nasional$q$, $q$tokoh$q$, $q$[{"name": "Smarthistory: Raden Saleh, The Arrest of Prince Diponegoro", "url": "https://smarthistory.org/?p=78363"}, {"name": "National Gallery Singapore: Stealing Raden Saleh (Elly Kent, 2025)", "url": "https://www.nationalgallery.sg/sg/en/learn-about-art/magazine/stealing-raden-saleh--war-and-art-in-indonesia.html"}]$q$::jsonb),
($q$affandi$q$, $q$Affandi$q$,
 $q$Maestro seni lukis Indonesia (1907–1990) bergaya ekspresionis yang terkenal dengan teknik memencet cat langsung dari tube ke kanvas lalu membentuknya dengan jari.$q$,
 $q$Affandi Koesoema banyak berpameran di luar negeri sejak 1950-an dan melukis lebih dari 2.000 karya. Ia menyebut dirinya pelukis kerbau, julukan rendah hati yang sering ia pakai.

Teknik khasnya: cat dipencet langsung dari tube ke kanvas, kemudian disapukan dan dibentuk dengan jari, bukan kuas. Hasilnya garis tebal dan berenergi yang menonjolkan perasaan pelukis.

Karya-karyanya dapat dilihat di Museum Affandi, Yogyakarta, yang ia bangun di tepi Sungai Gajah Wong.$q$,
 $q$tokoh$q$::public.content_kind, $q${"affandi","seni lukis","ekspresionisme","teknik"}$q$::text[], 4,
 $q$Dinas Perpustakaan dan Arsip DIY: Museum Affandi Yogyakarta$q$, $q$https://dpad.jogjaprov.go.id/article/news/download/museum-affandi-yogyakarta-153$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nasional$q$, $q$tokoh$q$, $q$[{"name": "GNFI: Menikmati karya seni sang maestro di Museum Affandi", "url": "https://www.goodnewsfromindonesia.id/indonesiana/wisata/menikmati-karya-seni-sang-maestro-di-museum-affandi-yogyakarta"}]$q$::jsonb),
($q$s-sudjojono$q$, $q$S. Sudjojono$q$,
 $q$Pelukis yang disebut Bapak Seni Lukis Indonesia Baru; turut mendirikan PERSAGI dan merumuskan prinsip seni sebagai jiwa ketok (jiwa yang tampak).$q$,
 $q$Sudjojono menentang gaya Mooi Indie (Hindia molek) yang menurutnya hanya menampilkan pemandangan indah dan tidak menggambarkan kehidupan rakyat yang sebenarnya di bawah penjajahan.

Bersama Agus Djaya dan kawan-kawan, ia mendirikan Persatuan Ahli Gambar Indonesia (PERSAGI) dan menjadi juru bicaranya. Ia juga terlibat dalam Seniman Indonesia Muda.

Gagasannya tentang jiwa ketok menekankan bahwa karya seni adalah pancaran jiwa senimannya, bukan sekadar kecakapan teknik.$q$,
 $q$tokoh$q$::public.content_kind, $q${"sudjojono","persagi","seni lukis modern","jiwa ketok"}$q$::text[], 7,
 $q$Sekretariat Kabinet RI: Cerita di balik lukisan Mengungsi karya S. Sudjojono$q$, $q$https://setkab.go.id/cerita-di-balik-lukisan-mengungsi-salah-satu-lukisan-maestro-koleksi-istana-kepresidenan-karya-s-sudjojono/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nasional$q$, $q$tokoh$q$, $q$[{"name": "Sekretariat Kabinet RI: Mengenal Koleksi Benda Seni Kenegaraan (Bag. 7)", "url": "https://setkab.go.id/?p=27923"}, {"name": "Journal of Urban Society's Arts ISI Yogyakarta: Ikonografi Sudjojono", "url": "https://journal.isi.ac.id/index.php/JOUSA/article/download/784/142"}]$q$::jsonb),
($q$basoeki-abdullah$q$, $q$Basoeki Abdullah$q$,
 $q$Pelukis Indonesia (1915–1993) yang dikenal dengan lukisan potretnya; rumah dan koleksinya kini menjadi Museum Basoeki Abdullah di Jakarta.$q$,
 $q$Basoeki Abdullah termasuk pelukis penting abad ke-20 di Indonesia. Banyak karyanya menjadi koleksi Istana dan Museum Nasional.

Sebelum wafat pada 5 November 1993, ia berwasiat agar lukisan, koleksi pribadi, dan rumahnya di Cilandak, Jakarta Selatan, diserahkan kepada pemerintah. Wasiat itu terwujud menjadi Museum Basoeki Abdullah.

Potret membutuhkan pengamatan cermat terhadap proporsi dan ekspresi wajah, sehingga karyanya cocok dijadikan bahan belajar menggambar wajah.$q$,
 $q$tokoh$q$::public.content_kind, $q${"basoeki abdullah","seni lukis","potret"}$q$::text[], 4,
 $q$Indonesia Travel (Kemenparekraf): Basoeki Abdullah Museum$q$, $q$https://www.indonesia.travel/de-en/destination/java/jakarta/museum-basoeki-abdullah2$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nasional$q$, $q$tokoh$q$, $q$[{"name": "CNN Indonesia: Sulitnya menelusuri jejak karya Basoeki Abdullah (2015)", "url": "https://www.cnnindonesia.com/hiburan/20150930155149-241-81891/sulitnya-menelusuri-jejak-karya-basoeki-abdullah"}]$q$::jsonb),
($q$galeri-nasional-indonesia$q$, $q$Galeri Nasional Indonesia$q$,
 $q$Lembaga dan museum seni rupa di Jalan Medan Merdeka Timur, Jakarta, yang diresmikan 8 Mei 1999 dan menyimpan sekitar 1.700 koleksi.$q$,
 $q$Galeri Nasional Indonesia bertugas mengumpulkan, merawat, mendokumentasikan, dan memperkenalkan karya seni rupa kepada masyarakat melalui pameran dan program edukasi.

Koleksinya menggambarkan perjalanan seni rupa Indonesia dari berbagai zaman. Galeri ini juga menggelar pameran keliling koleksi negara ke berbagai kota.

Letaknya dekat Stasiun Gambir, sehingga mudah dikunjungi rombongan sekolah.$q$,
 $q$panduan$q$::public.content_kind, $q${"galeri nasional","museum","seni rupa","jakarta"}$q$::text[], 1,
 $q$Repositori Kemendikbud: Mengenal Lebih Dekat Galeri Nasional Indonesia$q$, $q$https://repositori.kemdikbud.go.id/29548/3/MENGENAL%20LEBIH%20DEKAT%20GALERI%20NASIONAL%20INDONESIA.PDF$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$DKI Jakarta$q$, $q$museum$q$, $q$[{"name": "Indonesia Travel: National Gallery of Indonesia", "url": "https://www.indonesia.travel/gb-en/destination/java/jakarta/galeri-nasional-indonesia2/"}]$q$::jsonb),
($q$museum-basoeki-abdullah$q$, $q$Museum Basoeki Abdullah$q$,
 $q$Museum seni di bekas rumah pelukis Basoeki Abdullah di Cilandak, Jakarta Selatan, diresmikan 25 September 2001; menyimpan 123 lukisan dan 720 benda koleksi pribadi.$q$,
 $q$Museum ini berdiri atas wasiat Basoeki Abdullah. Koleksinya meliputi lukisan, buku dan majalah, serta benda pribadi seperti patung, topeng, wayang, senjata tradisional, pakaian, dan peralatan melukis.

Museum juga menggelar pameran dan kompetisi seni, serta ruang memorial yang menggambarkan perjalanan hidup sang pelukis.

Museum ini dikelola pemerintah di bawah Kementerian Kebudayaan.$q$,
 $q$panduan$q$::public.content_kind, $q${"museum","basoeki abdullah","jakarta","seni lukis"}$q$::text[], 1,
 $q$RRI: Discovering the Artistic Legacy of Basoeki Abdullah$q$, $q$https://rri.co.id/en/art-and-culture/2537498/discovering-the-artistic-legacy-of-indonesian-maestro-basoeki-abdullah$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$DKI Jakarta$q$, $q$museum$q$, $q$[{"name": "Republika: Menengok perjalanan singkat Basoeki Abdullah (2018)", "url": "https://news.republika.co.id/berita/pjmty8330/menengok-perjalanan-singkat-basoeki-abdullah"}]$q$::jsonb),
($q$museum-affandi$q$, $q$Museum Affandi$q$,
 $q$Museum di Jalan Laksda Adisucipto, Yogyakarta, tepi Sungai Gajah Wong, yang dibangun Affandi sendiri dan menyimpan karya-karyanya.$q$,
 $q$Berbeda dengan banyak museum lain, Museum Affandi dibangun oleh senimannya sendiri dari hasil penjualan lukisan. Kompleksnya terdiri atas beberapa galeri dan sebuah sanggar untuk membina bakat melukis anak-anak.

Galeri 1 menampilkan karya Affandi, sedangkan galeri lain memajang karya pelukis yang pernah ia bantu. Affandi dimakamkan di lingkungan museum ini.

Kunjungan ke museum ini cocok untuk mengamati langsung tekstur cat tebal pada lukisan ekspresionis.$q$,
 $q$panduan$q$::public.content_kind, $q${"museum","affandi","yogyakarta","seni lukis"}$q$::text[], 1,
 $q$Dinas Perpustakaan dan Arsip DIY: Museum Affandi Yogyakarta$q$, $q$https://dpad.jogjaprov.go.id/article/news/download/museum-affandi-yogyakarta-153$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$DI Yogyakarta$q$, $q$museum$q$, $q$[{"name": "Situs resmi Museum Affandi", "url": "https://www.affandi.org/?p=1537"}]$q$::jsonb),
($q$museum-batik-pekalongan$q$, $q$Museum Batik Pekalongan$q$,
 $q$Museum batik di Jalan Jetayu, Pekalongan, yang diresmikan Presiden pada 12 Juli 2006; menjadi pusat pelestarian dan pelatihan batik, khususnya batik pesisir.$q$,
 $q$Museum ini menempati bangunan bersejarah dan menyimpan ribuan koleksi batik tua hingga modern dari berbagai daerah serta beberapa dari luar negeri. Koleksinya dipamerkan bergiliran dengan tema berbeda.

Selain pameran, museum menyediakan pelatihan membatik untuk pelajar dan umum. Program pendidikan batik di Pekalongan termasuk dalam elemen UNESCO tentang pendidikan dan pelatihan batik.

Museum ini dikelola Pemerintah Kota Pekalongan.$q$,
 $q$panduan$q$::public.content_kind, $q${"museum","batik","pekalongan","pelatihan"}$q$::text[], 1,
 $q$Visit Jawa Tengah (Pemprov Jateng): Museum Batik Pekalongan$q$, $q$https://visitjawatengah.jatengprov.go.id/en/destinations/museum-batik-pekalongan$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jawa Tengah$q$, $q$museum$q$, $q$[{"name": "UNESCO: Education and training in Indonesian Batik (BSP 00318)", "url": "https://ich.unesco.org/en/BSP/00318"}]$q$::jsonb),
($q$museum-seni-rupa-dan-keramik$q$, $q$Museum Seni Rupa dan Keramik$q$,
 $q$Museum di kawasan Kota Tua Jakarta yang menyimpan lukisan, patung, sketsa, grafis, dan keramik; dikelola Dinas Kebudayaan DKI Jakarta.$q$,
 $q$Gedungnya dahulu adalah Raad van Justitie (lembaga peradilan masa Belanda). Pada 1976 gedung ini menjadi Balai Seni Rupa, lalu digabung dengan museum keramik pada 1990.

Museum ini memamerkan karya seniman Indonesia, termasuk beberapa lukisan Raden Saleh, serta ruang keramik dari dalam dan luar negeri. Menurut data Dinas Kebudayaan 2025, koleksinya merupakan yang terbanyak di antara museum di Jakarta.

Letaknya di sisi timur Taman Fatahillah, berdekatan dengan Museum Sejarah Jakarta dan Museum Wayang.$q$,
 $q$panduan$q$::public.content_kind, $q${"museum","keramik","kota tua","jakarta"}$q$::text[], 1,
 $q$Indonesia Travel (Kemenparekraf): Museum Seni Rupa dan Keramik$q$, $q$https://www.indonesia.travel/hk-en/destination/java/jakarta/museum-seni-rupa-dan-keramik$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$DKI Jakarta$q$, $q$museum$q$, $q$[{"name": "GoodStats: 10 museum dengan koleksi terbanyak di Jakarta 2025", "url": "https://goodstats.id/article/10-museum-dengan-koleksi-terbanyak-di-jakarta-2025-mayoritas-berada-di-kota-tua-3JrTD"}]$q$::jsonb),
($q$museum-tekstil-jakarta$q$, $q$Museum Tekstil Jakarta$q$,
 $q$Museum khusus wastra Nusantara di dekat Tanah Abang, dibuka 28 Juli 1976; koleksinya meliputi kain tenun, batik, peralatan, dan koleksi campuran.$q$,
 $q$Museum Tekstil berfokus pada pelestarian, pengkajian, dan penyajian kain tradisional Indonesia, mulai dari fungsi sosial, makna simbolik, hingga teknik pembuatannya.

Di halaman belakang terdapat Taman Pewarna Alam berisi tanaman bahan pewarna. Pengunjung juga dapat mencoba membatik.

Museum ini dikelola Dinas Kebudayaan DKI Jakarta dan berjarak sekitar 500 meter dari Stasiun Tanah Abang.$q$,
 $q$panduan$q$::public.content_kind, $q${"museum","tekstil","wastra","jakarta","pewarna alam"}$q$::text[], 1,
 $q$Indonesia Travel (Kemenparekraf): Museum Tekstil$q$, $q$https://www.indonesia.travel/id/id/destination/java/jakarta/museum-tekstil$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$DKI Jakarta$q$, $q$museum$q$, $q$[{"name": "Antara: HWP dan Museum Tekstil hadirkan pameran wastra langka (2026)", "url": "https://m.antaranews.com/amp/berita/5620876/hwp-dan-museum-tekstil-hadirkan-pameran-wastra-langka"}]$q$::jsonb),
($q$motif-mega-mendung$q$, $q$Motif Mega Mendung$q$,
 $q$Motif batik Cirebon berbentuk awan bergumpal yang digayakan (distilasi); lahir dari perpaduan budaya Cirebon dan Tiongkok.$q$,
 $q$Mega mendung berarti awan mendung. Bentuk awannya disusun dari garis lengkung berlapis dengan gradasi warna, lalu digayakan sehingga menjadi dekoratif tanpa kehilangan ciri awannya.

Kajian ikonografi menghubungkan motif ini dengan ragam hias pada keramik dan barang dari Tiongkok yang masuk ke Cirebon, lalu dipadukan dengan budaya setempat. Motif ini sering dimaknai sebagai lambang kesabaran dan ketenangan.

Latihan kelas: gambar awan nyata, lalu ubah bertahap menjadi motif bergaya mega mendung.$q$,
 $q$konsep$q$::public.content_kind, $q${"mega mendung","batik","cirebon","stilisasi","motif"}$q$::text[], 4,
 $q$Jurnal Harmoni Unismuh: Kajian ikonografi motif Mega Mendung Cirebon$q$, $q$https://journal.unismuh.ac.id/index.php/harmoni/article/view/12698$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jawa Barat$q$, $q$motif$q$, $q$[{"name": "Indonesia Travel: Batik Motif Mega Mendung", "url": "https://www.indonesia.travel/id-id/travel-ideas/culture/batik-motif-mega-mendung/"}]$q$::jsonb),
($q$motif-kawung$q$, $q$Motif Kawung$q$,
 $q$Motif batik klasik berupa empat bentuk elips yang mengelilingi satu titik pusat dan diulang secara geometris; diilhami buah kawung (aren).$q$,
 $q$Kawung tersusun dari empat bulatan lonjong yang saling berhadapan mengelilingi satu poros, lalu diulang ke segala arah. Bentuknya sering dikaitkan dengan irisan buah aren (kolang-kaling).

Dalam filosofi Jawa, motif ini dimaknai sebagai harapan agar pemakainya berhati bersih dan hidupnya bermanfaat. Beberapa motif klasik dahulu termasuk corak yang penggunaannya dibatasi di lingkungan keraton.

Kawung adalah contoh pola ulang (repetisi) dan simetri putar. Coba susun di Art Lab: /art-lab/pola.$q$,
 $q$konsep$q$::public.content_kind, $q${"kawung","batik","motif geometris","simetri"}$q$::text[], 4,
 $q$Jurnal Filsafat UGM: Nilai kearifan lokal batik tradisional Kawung (2013)$q$, $q$https://journal.ugm.ac.id/wisdom/article/download/13217/9459$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Jawa Tengah$q$, $q$motif$q$, $q$[{"name": "Mudra ISI Denpasar: Nilai filosofis motif Kawung (2020)", "url": "https://jurnal.isi-dps.ac.id/index.php/mudra/article/download/1001/469"}]$q$::jsonb),
($q$motif-parang$q$, $q$Motif Parang$q$,
 $q$Motif batik klasik Jawa berupa susunan diagonal berbentuk huruf S yang bersambung; dimaknai sebagai pesan untuk tidak mudah menyerah.$q$,
 $q$Parang tersusun dari deretan bentuk menyerupai huruf S yang miring dan bersambung, sehingga tercipta irama diagonal yang kuat. Variasinya antara lain parang rusak dan parang barong.

Motif parang dimaknai sebagai semangat pantang menyerah dan perjuangan mengendalikan diri. Pada masa lalu, beberapa jenis parang hanya boleh dipakai kalangan keraton.

Dalam seni rupa, parang mengajarkan unsur arah, irama, dan pengulangan.$q$,
 $q$konsep$q$::public.content_kind, $q${"parang","batik","motif","irama"}$q$::text[], 4,
 $q$Jurnal Filsafat UGM: batik tradisional dan corak larangan$q$, $q$https://journal.ugm.ac.id/wisdom/article/download/31609/19135$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$DI Yogyakarta$q$, $q$motif$q$, $q$[{"name": "NU Online: 6 motif batik masyhur dan filosofinya", "url": "https://nu.or.id/nasional/6-motif-batik-masyhur-di-indonesia-dan-filosofinya-q6qNr"}]$q$::jsonb),
($q$kerawang-gayo$q$, $q$Kerawang Gayo$q$,
 $q$Ragam hias khas suku Gayo, Aceh, yang diterapkan pada kain, kayu, dan logam; ditetapkan sebagai Warisan Budaya Takbenda melalui Kepmendikbud No. 270/P/2014.$q$,
 $q$Kerawang Gayo adalah sebutan untuk motif hias pada pakaian adat Gayo di Aceh Tengah dan sekitarnya. Motif yang sama diterapkan pada berbagai media: pada tenun disebut lintem, pada kayu disebut pahat, pada logam disebut ukiran, dan pada kain disebut bordir.

Kain kerawang biasanya berdasar gelap dengan motif berwarna cerah seperti merah, kuning, hijau, dan putih. Setiap motif memiliki makna, termasuk pesan moral.

Kerawang dari Gayo Lues, Aceh Tengah, dan Bener Meriah memiliki perbedaan warna, nama motif, dan maknanya.$q$,
 $q$karya$q$::public.content_kind, $q${"kerawang","gayo","aceh","motif","bordir"}$q$::text[], 4,
 $q$Aceh Anthropological Journal: Kerawang Gayo$q$, $q$https://garuda.kemdiktisaintek.go.id/documents/detail/2782475$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Aceh$q$, $q$motif$q$, $q$[{"name": "Gondang Unimed: Kerawang Gayo cloth's symbolic meaning (2024)", "url": "https://jurnal.unimed.ac.id/2012/index.php/GDG/article/view/64567"}, {"name": "RRI Takengon: Warisan Budaya Indonesia Kerawang Gayo (2023)", "url": "https://rri.co.id/daerah/390490/warisan-budaya-indonesia-kerawang-gayo"}]$q$::jsonb),
($q$jumputan$q$, $q$Jumputan (Kain Pelangi)$q$,
 $q$Teknik ikat-celup: kain dijumput, diikat, lalu dicelup sehingga bagian terikat membentuk pola; di Palembang dikenal dengan warna cerah dan disebut kain pelangi.$q$,
 $q$Kata jumput berarti memungut dengan ujung jari. Bagian kain dicubit dan diikat kuat, lalu kain dicelup pewarna. Bagian yang terikat tidak terkena warna sehingga muncul pola bulatan, garis, atau bentuk berulang.

Di Palembang, jumputan berkembang sejak masa Kesultanan Palembang Darussalam dan dipakai dalam acara seperti pernikahan. Warnanya cenderung cerah dan berani. Di Jawa, kain sejenis disebut kain kembangan.

Jumputan mudah dicoba di kelas dengan kain katun, karet gelang, dan pewarna.$q$,
 $q$teknik$q$::public.content_kind, $q${"jumputan","ikat celup","rintang warna","palembang","tekstil"}$q$::text[], 1,
 $q$Jurnal Kalpataru Univ. PGRI Palembang: Melestarikan budaya seni kain jumputan Palembang$q$, $q$https://jurnal.univpgri-palembang.ac.id/index.php/Kalpa/article/view/1312/1389$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Sumatera Selatan$q$, $q$teknik$q$, $q$[{"name": "Google Arts & Culture: Unraveling Jumputan", "url": "https://artsandculture.google.com/story/2QUh26K86E8fng"}, {"name": "Jurnal Brikolase ISI Surakarta: Kain jumputan Palembang", "url": "https://jurnal.isi-ska.ac.id/index.php/brikolase/article/download/8432/4635/25477"}]$q$::jsonb),
($q$tenun-sasak-sukarara$q$, $q$Tenun Sasak Sukarara$q$,
 $q$Tenun songket dan tenun ikat suku Sasak dari Desa Sukarara, Lombok Tengah; menenun secara tradisional menjadi keterampilan yang diwariskan kepada anak perempuan.$q$,
 $q$Desa Sukarara di Kecamatan Jonggat dikenal sebagai desa tenun. Motifnya antara lain burung, tumbuhan, garis simetris, dan zigzag; sebagian diperkaya benang emas atau perak. Salah satu motif belah ketupat dikenal dengan nama subahnala.

Menurut tradisi Sasak, anak perempuan belajar menenun sejak kecil, dan dahulu kemampuan menenun dianggap tanda kedewasaan sebelum menikah. Setiap keluarga dapat memiliki motif khasnya sendiri.

Selain songket, ada tenun ikat untuk keperluan sehari-hari seperti selimut dan bedong bayi.$q$,
 $q$karya$q$::public.content_kind, $q${"tenun","sasak","lombok","songket","tekstil"}$q$::text[], 4,
 $q$Indonesia Travel (Kemenparekraf): Tenun Sasak$q$, $q$https://www.indonesia.travel/id-id/travel-ideas/culture/tenun-sasak-kain-tradisional-suku-sasak-yang-penuh-makna/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nusa Tenggara Barat$q$, $q$tekstil$q$, $q$[{"name": "CNN Indonesia: Dulu, menenun sempat dilarang (2015)", "url": "https://www.cnnindonesia.com/gaya-hidup/20151126115957-269-94201/dulu-menenun-sempat-dilarang"}]$q$::jsonb),
($q$tenun-endek$q$, $q$Tenun Endek$q$,
 $q$Kain tenun ikat Bali yang motifnya dibuat dengan mengikat dan mewarnai benang pakan sebelum ditenun; tercatat sebagai Kekayaan Intelektual Komunal pada 2020.$q$,
 $q$Pada endek, yang diikat dan diberi warna adalah benang pakan (benang melintang). Setelah ditenun bersama benang lungsi polos, pola pada pakan membentuk motif. Ini berbeda dari gringsing yang mengikat kedua benang.

Endek berkembang di beberapa sentra seperti Gianyar, Klungkung, Karangasem, dan Buleleng. Sebagian motif hanya dipakai untuk upacara adat, sedangkan yang lain untuk sehari-hari.

Pemerintah Provinsi Bali mendorong penggunaannya melalui Surat Edaran Gubernur Bali Nomor 4 Tahun 2021.$q$,
 $q$teknik$q$::public.content_kind, $q${"endek","tenun ikat","bali","tekstil"}$q$::text[], 4,
 $q$Antara Bali: Kain endek Sekar Jepun, kain tenun asli Kota Denpasar$q$, $q$https://bali.antaranews.com/berita/309729/kain-endek-sekar-jepun-kain-tenun-asli-kota-denpasar$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Bali$q$, $q$teknik$q$, $q$[{"name": "Indonesia Travel: Tenun Endek", "url": "https://www.indonesia.travel/id-id/travel-ideas/culture/tenun-endek/"}, {"name": "Jurnal Pendidikan Teknologi dan Kejuruan Undiksha: Motif kain tenun endek (2023)", "url": "https://ejournal.undiksha.ac.id/index.php/JPTK/article/download/68108/27395/193054"}]$q$::jsonb),
($q$motif-pucuk-rebung$q$, $q$Motif Pucuk Rebung (Tumpal)$q$,
 $q$Ragam hias Melayu berbentuk segitiga yang diambil dari tunas bambu; pada kain sering ditempatkan di kepala kain dan disebut motif tumpal.$q$,
 $q$Pucuk rebung adalah motif paling dominan pada tenun Melayu. Bentuk dasarnya segitiga menyerupai tunas bambu, sering dikelilingi sulur dan daun. Pada songket, motif ini banyak ditempatkan di ujung atau kepala kain sehingga disebut tumpal.

Maknanya berkaitan dengan kesuburan, kesabaran, dan kekuatan yang tumbuh dari dalam. Motif ini berkembang menjadi puluhan variasi bentuk dan juga dipakai pada ukiran serta anyaman.

Segitiga tumpal adalah contoh bagaimana bentuk geometris sederhana dapat menjadi motif yang kaya makna.$q$,
 $q$konsep$q$::public.content_kind, $q${"pucuk rebung","tumpal","melayu","motif","segitiga"}$q$::text[], 4,
 $q$Jurnal Gramatika: Pucuk rebung sebagai simbol Melayu Riau (2022)$q$, $q$https://garuda.kemdikbud.go.id/documents/detail/2710781$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Riau$q$, $q$motif$q$, $q$[{"name": "Jurnal Rupa Telkom University: motif pucuk rebung pada songket Melayu Riau", "url": "https://journals.telkomuniversity.ac.id/rupa/article/download/3773/1770"}]$q$::jsonb),
($q$tanjak-melayu$q$, $q$Tanjak Melayu$q$,
 $q$Penutup kepala tradisional laki-laki Melayu yang dibuat dengan melipat dan mengikat kain songket atau kain bermotif; setiap bentuk lipatan memiliki nama dan makna.$q$,
 $q$Tanjak, juga disebut tengkolok atau destar, dibentuk dari selembar kain yang dilipat dengan teknik khusus hingga berbentuk mahkota yang simetris.

Setiap gaya lipatan memiliki nama dan makna. Penelitian di Siak, misalnya, mencatat tanjak elang menyongsong angin (kebijaksanaan dan ketelitian) dan pial ayam (keberanian). Tanjak dahulu juga menandai kedudukan pemakainya.

Membuat tanjak dari kertas dapat menjadi latihan melipat dan memahami simetri tiga dimensi.$q$,
 $q$karya$q$::public.content_kind, $q${"tanjak","melayu","busana","lipat","simetri"}$q$::text[], 4,
 $q$Indonesia Travel (Kemenparekraf): Riau Malay Tanjak$q$, $q$https://www.indonesia.travel/ru-ru/destination/sumatra/riau/tanjak-melayu-riau$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Riau$q$, $q$kriya$q$, $q$[{"name": "Jurnal Serupa UNP: Bentuk, motif, dan makna tanjak di Siak", "url": "https://ejournal.unp.ac.id/index.php/serupa/article/view/100277/100111"}]$q$::jsonb),
($q$teknik-tenun-ikat$q$, $q$Teknik Tenun Ikat$q$,
 $q$Teknik membuat motif kain dengan mengikat bagian benang sesuai pola lalu mencelupnya sebelum ditenun; dikenal ikat lungsi, ikat pakan, dan ikat ganda.$q$,
 $q$Pada tenun ikat, benang diikat rapat di bagian tertentu lalu dicelup pewarna. Bagian yang terikat tidak terkena warna. Setelah ikatan dibuka dan benang ditenun, pola itu muncul pada kain.

Berdasarkan benang yang diikat, ada ikat lungsi (misalnya hinggi Sumba), ikat pakan (misalnya endek Bali), dan ikat ganda (gringsing Tenganan) yang mengikat kedua jenis benang.

Pola ikat biasanya tampak sedikit kabur di tepinya karena pewarna merembes; ciri ini menjadi keindahan tersendiri.$q$,
 $q$teknik$q$::public.content_kind, $q${"tenun ikat","teknik","tekstil","rintang warna"}$q$::text[], 4,
 $q$Jurnal Moda UC: tenun ikat Tanimbar (penjelasan proses ikat-celup)$q$, $q$https://journal.uc.ac.id/index.php/moda/article/download/1802/1485$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nasional$q$, $q$teknik$q$, $q$[{"name": "Australian Museum: Double Ikat Gringsing", "url": "https://australian.museum/learn/news/blog/balinese-expressions-double-ikat-gringsing/"}]$q$::jsonb),
($q$teknik-songket$q$, $q$Teknik Songket$q$,
 $q$Teknik tenun yang membentuk motif dengan menyisipkan benang tambahan, sering benang emas atau perak, sambil menjungkit benang lungsi.$q$,
 $q$Nama songket berkaitan dengan proses menjungkit (mengungkit) benang lungsi untuk menyisipkan benang tambahan. Benang tambahan itu membentuk motif yang tampak timbul di permukaan kain.

Songket berkembang di banyak daerah Melayu dan sekitarnya, antara lain Palembang, Minangkabau, Riau, Bangka Belitung (bersama teknik ikat pada cual), Lombok, dan Bali.

Karena motifnya disusun dari titik silang benang, pola songket mirip gambar piksel dan dapat dirancang di kertas berpetak.$q$,
 $q$teknik$q$::public.content_kind, $q${"songket","teknik","tenun","tekstil"}$q$::text[], 4,
 $q$Jurnal Dimensi Trisakti: Tafsir kain tenun songket Bukittinggi$q$, $q$https://e-journal.trisakti.ac.id/index.php/dimensi/article/download/1778/1538/3617$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Nasional$q$, $q$teknik$q$, $q$[]$q$::jsonb),
($q$pakaian-adat-kepulauan-riau$q$, $q$Kebaya Labuh dan Teluk Belanga$q$,
 $q$Pakaian adat Melayu Kepulauan Riau: kebaya labuh untuk perempuan yang panjang hingga di bawah lutut, dan teluk belanga untuk laki-laki yang dipadukan dengan kain songket.$q$,
 $q$Busana adat Melayu di Kepulauan Riau mencerminkan nilai kesopanan dengan potongan longgar dan tertutup. Kebaya labuh adalah kebaya panjang untuk perempuan, sedangkan teluk belanga dipakai laki-laki bersama kain samping songket.

Aksesori seperti tanjak melengkapi busana laki-laki pada acara adat.

Busana ini dapat dipelajari dari potongan, panjang, dan kain pendampingnya untuk tugas desain busana sederhana.$q$,
 $q$karya$q$::public.content_kind, $q${"busana adat","melayu","kepulauan riau","kebaya labuh"}$q$::text[], 4,
 $q$Indonesia Travel (Kemenparekraf): Pakaian Adat Kepulauan Riau$q$, $q$https://www.indonesia.travel/id-id/travel-ideas/culture/traditional-clothing-of-the-riau-island-a-symbol-of-elegance/$q$,
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, $q$Kepulauan Riau$q$, $q$tekstil$q$, $q$[]$q$::jsonb)
on conflict (slug) do nothing;

-- Entri awal migrasi 10 masuk kelompok Nasional agar tampil pada filter daerah.
update public.public_items set region = 'Nasional' where slug in ('batik-indonesia', 'keris-indonesia', 'wayang') and region like 'Indonesia%';
