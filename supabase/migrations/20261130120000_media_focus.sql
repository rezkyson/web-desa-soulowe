-- Posisi fokus foto, supaya operator bisa menentukan bagian foto yang tampil
-- ketika rasio kartu berbeda dari rasio foto aslinya.
--
-- Masalah yang diperbaiki: foto portrait 3:4 dipaksa masuk kotak kartu yang
-- lebih lebar, sehingga hanya bagian atas (dahi dan rambut) yang terlihat dan
-- wajah terpotong.
--
-- Nilai 0–100 adalah persen: 50/50 berarti tengah. Disimpan per media, bukan
-- per konten, karena yang dipotong adalah fotonya — kalau foto yang sama
-- dipakai dua tempat dengan rasio berbeda, titik fokusnya tetap sama.
--
-- `object-position` peramban memakai persen, jadi nilainya dipakai langsung
-- tanpa perhitungan tambahan.

alter table public.media_assets
  add column if not exists focus_x smallint not null default 50,
  add column if not exists focus_y smallint not null default 50;

alter table public.media_assets
  drop constraint if exists media_assets_focus_range;

alter table public.media_assets
  add constraint media_assets_focus_range check (
    focus_x between 0 and 100 and focus_y between 0 and 100
  );

comment on column public.media_assets.focus_x is
  'Titik fokus horizontal, persen 0-100. Dipakai sebagai object-position.';
comment on column public.media_assets.focus_y is
  'Titik fokus vertikal, persen 0-100. Dipakai sebagai object-position.';

select 'kolom fokus siap' as status,
       count(*) as jumlah_media,
       min(focus_x) as min_x, max(focus_x) as max_x,
       min(focus_y) as min_y, max(focus_y) as max_y
from public.media_assets;
