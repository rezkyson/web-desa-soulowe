import { readFileSync } from 'node:fs';

// Menelusuri keluhan: menghapus foto dari galeri membuat foto pendukung di
// berita hilang di panel admin, tetapi masih tampil di halaman publik.
//
// Dua kemungkinan yang dibedakan di sini:
//   A. Berkas/baris media benar-benar terhapus -> publik seharusnya juga rusak
//   B. Data utuh, tetapi panel admin gagal memuatnya -> murni bug tampilan
//
// Yang diperiksa: apakah baris news_images masih ada, apakah media_assets
// masih ada, dan apakah berkasnya masih bisa diunduh dari Storage.

const env = readFileSync('.env', 'utf8');
const url = env.match(/^PUBLIC_SUPABASE_URL=(.+)$/m)?.[1]?.trim();
const key = env.match(/^PUBLIC_SUPABASE_PUBLISHABLE_KEY=(.+)$/m)?.[1]?.trim();
const headers = { apikey: key, Authorization: `Bearer ${key}` };

async function get(path) {
  const response = await fetch(`${url}/rest/v1/${path}`, { headers });
  if (!response.ok) {
    console.log(`  GAGAL ${response.status}: ${(await response.text()).slice(0, 160)}`);
    return [];
  }
  return response.json();
}

console.log('=== FOTO PENDUKUNG BERITA (news_images) ===');
const newsImages = await get('news_images?select=id,news_id,media_id,alt,display_order');
console.log(`  jumlah baris: ${newsImages.length}`);
for (const row of newsImages) {
  console.log(`  ${row.id.slice(0, 8)}  news ${row.news_id.slice(0, 8)}  media ${row.media_id.slice(0, 8)}  "${row.alt}"`);
}

console.log('\n=== FOTO GALERI (gallery_images) ===');
const galleryImages = await get('gallery_images?select=id,album_id,media_id,alt');
console.log(`  jumlah baris: ${galleryImages.length}`);
for (const row of galleryImages) {
  console.log(`  ${row.id.slice(0, 8)}  album ${row.album_id.slice(0, 8)}  media ${row.media_id.slice(0, 8)}`);
}

console.log('\n=== MEDIA YANG DIRUJUK ===');
const allIds = new Set([
  ...newsImages.map(r => r.media_id),
  ...galleryImages.map(r => r.media_id)
]);

for (const id of allIds) {
  const assets = await get(`media_assets?select=id,storage_path,mime_type&id=eq.${id}`);
  const asset = assets[0];
  const usedByNews = newsImages.some(r => r.media_id === id);
  const usedByGallery = galleryImages.some(r => r.media_id === id);

  if (!asset) {
    console.log(`  ${id.slice(0, 8)}  HILANG dari media_assets  (berita: ${usedByNews}, galeri: ${usedByGallery})`);
    continue;
  }

  // Apakah berkasnya masih bisa diunduh?
  const fileUrl = `${url}/storage/v1/object/public/media/${asset.storage_path}`;
  const fileResponse = await fetch(fileUrl);
  console.log(
    `  ${id.slice(0, 8)}  ${asset.storage_path}\n` +
    `      berita: ${usedByNews}, galeri: ${usedByGallery}, berkas: ${fileResponse.status}`
  );
}

console.log('\n=== KESIMPULAN ===');
const missingRows = [...allIds].filter(async id => (await get(`media_assets?select=id&id=eq.${id}`)).length === 0);
console.log(`  media dirujuk: ${allIds.size}`);
console.log(`  baris news_images utuh: ${newsImages.length}`);
console.log('  Kalau baris news_images masih ada tetapi panel admin tidak menampilkannya,');
console.log('  masalahnya di query atau pemetaan panel admin, bukan data hilang.');
