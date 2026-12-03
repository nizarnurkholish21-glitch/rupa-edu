-- RUPA EDU — Foto berlisensi terbuka untuk entri pengetahuan/Nusantara (4 Des 2026).
-- Hanya dari upload.wikimedia.org (Wikimedia Commons). Setiap foto wajib punya halaman sumber, pembuat, dan lisensi terbuka.
alter table public.public_items
  add column if not exists image_url text check (image_url ~ '^https://upload\.wikimedia\.org/wikipedia/commons/' and char_length(image_url) <= 500),
  add column if not exists image_page text check (image_page ~ '^https://commons\.wikimedia\.org/wiki/File:' and char_length(image_page) <= 500),
  add column if not exists image_author text check (char_length(image_author) between 1 and 200),
  add column if not exists image_license text check (image_license in ('CC0', 'Public domain', 'CC BY 2.0', 'CC BY 3.0', 'CC BY 4.0', 'CC BY-SA 2.0', 'CC BY-SA 3.0', 'CC BY-SA 4.0')),
  add column if not exists image_alt text check (char_length(image_alt) between 5 and 300);

-- Foto tampil hanya bila datanya lengkap.
alter table public.public_items drop constraint if exists public_items_image_lengkap;
alter table public.public_items add constraint public_items_image_lengkap check (
  image_url is null or (image_page is not null and image_author is not null and image_license is not null and image_alt is not null));
