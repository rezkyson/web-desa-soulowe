-- Membersihkan data dummy yang tidak sesuai dokumen, dan menandai konten yang
-- sudah nyata sebagai bukan dummy lagi.
--
-- Yang dihapus:
--   * Berita contoh bertanda is_dummy (tiga berita seed). Isinya teks
--     pengembangan, bukan berita desa. Operator akan menulis berita asli.
--   * Album contoh bertanda is_dummy beserta fotonya (foto ilustrasi Unsplash,
--     bukan dokumentasi desa).
--
-- Yang dipertahankan:
--   * Profil Kepala Desa, kontak, statistik, keuangan, perangkat, BPD, dan
--     fasilitas — semuanya berasal dari dokumen profil desa.
--   * Media bawaan aplikasi (logo). Tetap dipakai sebagai lambang.
--
-- Aman dijalankan berulang.

-- 1. Hapus berita contoh. news_images ikut terhapus lewat cascade.
delete from public.news where is_dummy = true;

-- 2. Hapus album contoh. gallery_images ikut terhapus lewat cascade.
delete from public.gallery_albums where is_dummy = true;

-- 3. Profil Kepala Desa dan kontak sekarang bukan lagi "data contoh": isinya
--    dari dokumen, dan penandanya membuat UI menampilkan catatan teknis yang
--    tidak perlu dibaca pengunjung.
update public.principal_profile set is_dummy = false where id = true;
update public.service_contacts set is_dummy = false where id = true;

-- 4. Media ilustrasi Unsplash yang tidak lagi dipakai dibuang. Logo tetap,
--    karena masih dipakai di header dan footer.
delete from public.media_assets
where is_dummy = true
  and storage_path in (
    'images/landscape.jpg', 'images/field.jpg',
    'images/fields.jpg', 'images/seedlings.jpg'
  )
  and not exists (select 1 from public.news where cover_media_id = media_assets.id)
  and not exists (select 1 from public.news_images where media_id = media_assets.id)
  and not exists (select 1 from public.gallery_albums where cover_media_id = media_assets.id)
  and not exists (select 1 from public.gallery_images where media_id = media_assets.id)
  and not exists (select 1 from public.village_officials where photo_media_id = media_assets.id)
  and not exists (select 1 from public.bpd_members where photo_media_id = media_assets.id)
  and not exists (select 1 from public.facilities where photo_media_id = media_assets.id)
  and not exists (select 1 from public.principal_profile where photo_media_id = media_assets.id);

-- 5. Hero sekarang menunjuk media yang mungkin sudah dihapus. Kosongkan supaya
--    beranda tidak menunjuk berkas hilang; operator memilih foto hero baru.
update public.site_settings
set hero_media_id = null
where hero_media_id is not null
  and not exists (
    select 1 from public.media_assets m where m.id = site_settings.hero_media_id
  );

-- Hasil: apa yang tersisa.
select 'berita' as tabel, count(*) as jumlah from public.news
union all select 'album', count(*) from public.gallery_albums
union all select 'media', count(*) from public.media_assets
union all select 'perangkat', count(*) from public.village_officials
union all select 'statistik', count(*) from public.statistics
union all select 'keuangan', count(*) from public.financial_data;
