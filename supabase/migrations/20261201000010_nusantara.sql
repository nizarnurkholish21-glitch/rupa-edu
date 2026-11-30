-- RUPA EDU — Tahap D: Warna Nusantara (§14). Memakai public_items dengan kolom budaya: daerah, kategori,
-- dan sumber tambahan. Setiap entri wajib bersumber (source_name/url) dan diterbitkan oleh staf (moderator/super admin).
alter table public.public_items add column region text check (char_length(region) <= 120);
alter table public.public_items add column culture_category text check (culture_category in ('motif', 'kriya', 'tekstil', 'arsitektur', 'seni_pertunjukan', 'museum', 'tokoh', 'teknik'));
alter table public.public_items add column extra_sources jsonb not null default '[]'::jsonb
  check (jsonb_typeof(extra_sources) = 'array' and jsonb_array_length(extra_sources) <= 10);
alter table public.public_items add column image_credit text check (char_length(image_credit) <= 300);
create index public_items_culture_idx on public.public_items (culture_category) where culture_category is not null;

-- Contoh awal Warna Nusantara: fakta pencatatan UNESCO, ringkasan ditulis RUPA EDU, sumber tertaut. Bukan demo.
insert into public.public_items (slug, title, summary, body, kind, topics, min_grade, source_name, source_url, license, published, region, culture_category, extra_sources)
values
('batik-indonesia', 'Batik Indonesia',
 'Kain bermotif yang dibuat dengan teknik rintang warna (malam/lilin), tercatat UNESCO sebagai warisan budaya takbenda sejak 2009.',
 E'Batik adalah teknik menghias kain dengan menutup bagian tertentu memakai malam (lilin) sebelum kain dicelup, sehingga bagian yang tertutup tidak terkena warna. Prosesnya umumnya: membuat pola, menutup dengan malam memakai canting atau cap, mencelup, lalu melepas malam.\n\nUNESCO mencatat Batik Indonesia dalam Daftar Representatif Warisan Budaya Takbenda Kemanusiaan pada 2009. Pada tahun yang sama, program pendidikan dan pelatihan batik untuk pelajar bersama Museum Batik Pekalongan dipilih dalam Register of Good Safeguarding Practices UNESCO.\n\nCoba proses tutup-celup di Art Lab RUPA EDU: /art-lab/batik.',
 'teknik', '{batik,tekstil,kriya,warisan budaya}', 4,
 'UNESCO Intangible Cultural Heritage: Indonesian Batik (00170)', 'https://ich.unesco.org/en/RL/00170',
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, 'Indonesia (antara lain Jawa)', 'tekstil',
 '[{"name":"UNESCO: Pendidikan dan pelatihan batik bersama Museum Batik Pekalongan (00318)","url":"https://ich.unesco.org/en/BSP/00318"},{"name":"Kemendikbud: Warisan Budaya Takbenda Indonesia yang tercatat UNESCO","url":"https://warisanbudaya.kemdikbud.go.id/?ichunesco"}]'),
('keris-indonesia', 'Keris Indonesia',
 'Senjata tikam bermata khas yang juga dihargai sebagai karya seni logam dan pusaka; tercatat UNESCO pada 2008.',
 E'Keris dibuat oleh empu melalui proses tempa logam berlapis. Bilahnya dikenal dengan pola pamor dan bentuk lurus atau berlekuk (luk). Selain bilah, keris memiliki bagian hulu (pegangan) dan warangka (sarung) yang sering diukir, sehingga keris juga dipelajari sebagai karya kriya logam dan kayu.\n\nUNESCO mencatat Keris Indonesia dalam Daftar Representatif Warisan Budaya Takbenda Kemanusiaan pada 2008.',
 'karya', '{keris,kriya logam,pusaka,warisan budaya}', 7,
 'UNESCO Intangible Cultural Heritage: Indonesian Kris (00112)', 'https://ich.unesco.org/en/RL/00112',
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, 'Indonesia', 'kriya',
 '[{"name":"Kemendikbud: Warisan Budaya Takbenda Indonesia yang tercatat UNESCO","url":"https://warisanbudaya.kemdikbud.go.id/?ichunesco"}]'),
('wayang', 'Wayang',
 'Seni pertunjukan boneka (antara lain wayang kulit dan wayang golek) yang memadukan seni rupa, cerita, dan musik; tercatat UNESCO pada 2008.',
 E'Dalam seni rupa, wayang dipelajari dari tokoh-tokohnya: wayang kulit dibuat dari kulit yang ditatah (dilubangi berpola) lalu disungging (diwarnai), sedangkan wayang golek berupa boneka kayu tiga dimensi. Bentuk, warna, dan ornamen setiap tokoh menggambarkan wataknya.\n\nUNESCO mencatat Pertunjukan Wayang dalam Daftar Representatif Warisan Budaya Takbenda Kemanusiaan pada 2008.\n\nLatihan terkait di Art Lab: tata cahaya panggung (/art-lab/panggung).',
 'karya', '{wayang,seni pertunjukan,ornamen,warisan budaya}', 4,
 'UNESCO Intangible Cultural Heritage: Wayang Puppet Theatre (00063)', 'https://ich.unesco.org/en/RL/00063',
 'Ringkasan disusun RUPA EDU dengan kata-kata sendiri; fakta mengacu sumber tertaut.', true, 'Indonesia (antara lain Jawa dan Bali)', 'seni_pertunjukan',
 '[{"name":"Kemendikbud: Warisan Budaya Takbenda Indonesia yang tercatat UNESCO","url":"https://warisanbudaya.kemdikbud.go.id/?ichunesco"}]')
on conflict (slug) do nothing;

-- Explore: cari karya Galeri (hanya yang tayang publik, kolom aman).
create or replace function public.gallery_search(p_query text, p_limit int default 12)
returns table (id uuid, title text, technique text, images text[], credit text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.title, a.technique, a.images, a.public_credit from public.artworks a
  where a.published_at is not null and public.artwork_is_public(a.id)
    and (a.title ilike '%' || replace(replace(trim(p_query), '%', ''), '_', '') || '%' or a.technique ilike '%' || replace(replace(trim(p_query), '%', ''), '_', '') || '%')
    and char_length(trim(p_query)) >= 2
  order by a.published_at desc limit least(greatest(p_limit, 1), 30);
$$;
revoke execute on function public.gallery_search(text, int) from public;
grant execute on function public.gallery_search(text, int) to anon, authenticated;
