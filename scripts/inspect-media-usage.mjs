import { readFileSync } from 'node:fs';

// Menjelaskan dengan angka: untuk setiap media, berapa konten yang memakainya.
// Ini menjawab pertanyaan "foto yang dilepas dari konten itu apa".

const env = readFileSync('.env', 'utf8');
const url = env.match(/^PUBLIC_SUPABASE_URL=(.+)$/m)?.[1]?.trim();
const key = env.match(/^PUBLIC_SUPABASE_PUBLISHABLE_KEY=(.+)$/m)?.[1]?.trim();
const headers = { apikey: key, Authorization: `Bearer ${key}` };

async function get(path) {
  const response = await fetch(`${url}/rest/v1/${path}`, { headers });
  return response.ok ? response.json() : [];
}

const media = await get('media_assets?select=id,storage_path,is_dummy&order=created_at.desc');

// Delapan tempat yang bisa memakai sebuah media.
const refs = {
  'sampul berita': 'news?select=cover_media_id',
  'sampul album': 'gallery_albums?select=cover_media_id',
  'foto berita': 'news_images?select=media_id',
  'foto galeri': 'gallery_images?select=media_id',
  'foto perangkat': 'village_officials?select=photo_media_id',
  'foto BPD': 'bpd_members?select=photo_media_id',
  'foto fasilitas': 'facilities?select=photo_media_id',
  'foto kepala desa': 'principal_profile?select=photo_media_id'
};

const usage = new Map();
for (const [label, path] of Object.entries(refs)) {
  const rows = await get(path);
  for (const row of rows) {
    const id = row.cover_media_id ?? row.media_id ?? row.photo_media_id;
    if (!id) continue;
    if (!usage.has(id)) usage.set(id, []);
    usage.get(id).push(label);
  }
}

console.log('Setiap foto, dan berapa konten yang memakainya:\n');
let orphans = 0;
for (const item of media) {
  const used = usage.get(item.id) ?? [];
  if (!item.is_dummy && !used.length) orphans++;
  const status = item.is_dummy
    ? 'foto bawaan aplikasi'
    : used.length
      ? `DIPAKAI oleh ${used.join(', ')}`
      : 'TIDAK DIPAKAI siapa pun  <-- yatim';
  console.log(`  ${item.storage_path}`);
  console.log(`      ${status}`);
}

console.log(`\nTotal media: ${media.length}`);
console.log(`Media yatim (unggahan yang tidak dipakai): ${orphans}`);
