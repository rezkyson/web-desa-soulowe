import { readFileSync } from 'node:fs';

const env = readFileSync('.env', 'utf8');
const url = env.match(/^PUBLIC_SUPABASE_URL=(.+)$/m)?.[1]?.trim();
const key = env.match(/^PUBLIC_SUPABASE_PUBLISHABLE_KEY=(.+)$/m)?.[1]?.trim();
const headers = { apikey: key, Authorization: `Bearer ${key}` };

const get = async path => (await fetch(`${url}/rest/v1/${path}`, { headers })).json();

console.log('=== PRINCIPAL ===');
const principal = await get('principal_profile?select=name,is_dummy,greeting');
for (const row of principal) {
  console.log(`  name: ${row.name}`);
  console.log(`  is_dummy: ${row.is_dummy}`);
  console.log(`  greeting: ${row.greeting.slice(0, 200)}...`);
}

console.log('\n=== CONTACT ===');
const contact = await get('service_contacts?select=phone,message,is_dummy');
for (const row of contact) {
  console.log(`  phone: ${row.phone}`);
  console.log(`  message: ${row.message}`);
  console.log(`  is_dummy: ${row.is_dummy}`);
}

console.log('\n=== MEDIA ===');
const media = await get('media_assets?select=storage_path,is_dummy,alt');
for (const row of media) {
  console.log(`  dummy=${row.is_dummy}  ${row.storage_path}`);
  console.log(`      alt: ${row.alt}`);
}

console.log('\n=== is_dummy per tabel konten ===');
for (const table of ['news', 'gallery_albums']) {
  const rows = await get(`${table}?select=is_dummy,id`);
  const dummy = rows.filter(r => r.is_dummy).length;
  console.log(`  ${table}: ${dummy} dummy dari ${rows.length} baris`);
}
