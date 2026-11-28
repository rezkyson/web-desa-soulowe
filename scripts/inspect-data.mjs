import { readFileSync } from 'node:fs';

// Melihat keadaan database apa adanya, untuk memastikan apakah percobaan
// operator lewat panel admin benar-benar tersimpan.
//
// Dibuat karena pemeriksaan cepat sebelumnya menunjukkan data masih seperti
// seed, padahal pengguna melaporkan sudah membuat album, menambah perangkat
// dengan foto, dan mengganti logo.

const env = readFileSync('.env', 'utf8');
const url = env.match(/^PUBLIC_SUPABASE_URL=(.+)$/m)?.[1]?.trim();
const key = env.match(/^PUBLIC_SUPABASE_PUBLISHABLE_KEY=(.+)$/m)?.[1]?.trim();

const headers = { apikey: key, Authorization: `Bearer ${key}` };

async function get(path) {
  const response = await fetch(`${url}/rest/v1/${path}`, { headers });
  if (!response.ok) {
    console.log(`  GAGAL ${response.status}: ${(await response.text()).slice(0, 120)}`);
    return [];
  }
  return response.json();
}

console.log('=== ALBUM ===');
for (const album of await get('gallery_albums?select=name,slug,event_date,is_dummy,created_at&order=created_at.desc')) {
  console.log(`  ${album.created_at?.slice(0, 19)}  dummy=${album.is_dummy}  ${album.name}`);
}

console.log('\n=== FOTO GALERI ===');
const photos = await get('gallery_images?select=album_id,alt,created_at,media:media_assets(storage_path,is_dummy)&order=created_at.desc');
console.log(`  total ${photos.length}`);
for (const photo of photos) {
  console.log(`  ${photo.created_at?.slice(0, 19)}  dummy=${photo.media?.is_dummy}  ${photo.media?.storage_path}`);
}

console.log('\n=== PERANGKAT DESA ===');
for (const official of await get('village_officials?select=name,role,created_at,photo:media_assets(storage_path)&order=created_at.desc')) {
  console.log(`  ${official.created_at?.slice(0, 19)}  ${official.name} (${official.role}) foto=${official.photo?.storage_path ?? '-'}`);
}

console.log('\n=== MEDIA ===');
for (const asset of await get('media_assets?select=storage_path,is_dummy,created_at&order=created_at.desc')) {
  console.log(`  ${asset.created_at?.slice(0, 19)}  dummy=${asset.is_dummy}  ${asset.storage_path}`);
}

console.log('\n=== PENGATURAN ===');
const settings = await get('site_settings?select=logo:media_assets!site_settings_logo_media_id_fkey(storage_path),hero:media_assets!site_settings_hero_media_id_fkey(storage_path),updated_at');
console.log('  ', JSON.stringify(settings[0] ?? null));
