import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';

// Menghapus sisa data uji dari scripts/admin-flow.mjs dan browser-flow.mjs.
//
// KENAPA DIBATASI KETAT
//
// Versi sebelumnya menghapus berdasarkan pola nama, termasuk `village_officials`
// dengan nama berawalan "Uji ". Itu berbahaya: data resmi bisa terhapus kalau
// kebetulan namanya cocok. Kejadian nyata: satu perangkat desa dari dokumen
// profil ikut terhapus karena pola pencocokan terlalu longgar.
//
// Aturan sekarang:
//   1. Hanya berita dan album — keduanya punya slug, dan slug uji memakai
//      awalan yang sangat spesifik ("uji-alur-admin", "uji-browser",
//      "album-uji"). Data resmi tidak akan pernah memakai awalan itu.
//   2. Tidak ada penghapusan berdasarkan nama orang. Perangkat, BPD, dan
//      fasilitas tidak pernah disentuh skrip ini.
//   3. Setiap baris ditampilkan sebelum dihapus, dan yang dihapus harus punya
//      penanda is_dummy = true ATAU slug uji. Dua syarat, bukan satu.
//   4. Ada mode `--dry` untuk melihat apa yang akan dihapus tanpa menghapus.
//
// Kredensial ditanyakan langsung, bukan lewat variabel environment: variabel
// dari jendela cmd lain tidak terbawa, dan skrip berhenti diam-diam.

const env = readFileSync('.env', 'utf8');
const url = env.match(/^PUBLIC_SUPABASE_URL=(.+)$/m)?.[1]?.trim();
const key = env.match(/^PUBLIC_SUPABASE_PUBLISHABLE_KEY=(.+)$/m)?.[1]?.trim();

function clean(value) {
  if (!value) return '';
  return value.trim().replace(/^["']|["']$/g, '').trim();
}

if (!url || !key) {
  console.error('PUBLIC_SUPABASE_URL / PUBLIC_SUPABASE_PUBLISHABLE_KEY tidak ada di .env');
  process.exit(1);
}

const dryRun = process.argv.includes('--dry');

let email = clean(process.env.OPERATOR_EMAIL);
let password = clean(process.env.OPERATOR_PASSWORD);

if (!email || !password) {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  try {
    if (!email) email = clean(await terminal.question('Email operator: '));
    if (!password) password = clean(await terminal.question('Password operator: '));
  } finally {
    terminal.close();
  }
}

if (!email || !password) {
  console.error('Email atau password kosong. Dibatalkan.');
  process.exit(1);
}

console.log(`\nMasuk sebagai ${email}…`);

const auth = await fetch(`${url}/auth/v1/token?grant_type=password`, {
  method: 'POST',
  headers: { apikey: key, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password })
});

if (!auth.ok) {
  const detail = await auth.text();
  console.error(`Login gagal (${auth.status}): ${detail.slice(0, 200)}`);
  process.exit(1);
}

const session = await auth.json();
const headers = {
  apikey: key,
  Authorization: `Bearer ${session.access_token}`,
  'Content-Type': 'application/json'
};

/**
 * Awalan slug yang HANYA dibuat oleh skrip uji. Tidak ada konten resmi yang
 * memakai awalan ini, jadi aman dijadikan penanda.
 */
const SLUG_PREFIXES = ['uji-alur-admin', 'uji-browser', 'uji-toast', 'album-uji'];

/** Tabel yang boleh disentuh, beserta kolom penandanya. */
const TARGETS = [
  { table: 'news', column: 'slug', label: 'berita uji' },
  { table: 'gallery_albums', column: 'slug', label: 'album uji' }
];

let removed = 0;
let skipped = 0;

for (const { table, column, label } of TARGETS) {
  // Ambil semua baris, lalu saring di sini. Lebih aman daripada LIKE: bisa
  // memeriksa dua syarat sekaligus (slug uji DAN is_dummy).
  const response = await fetch(
    `${url}/rest/v1/${table}?select=id,${column},is_dummy`,
    { headers }
  );

  if (!response.ok) {
    console.log(`${label}: gagal membaca (${response.status})`);
    continue;
  }

  const rows = await response.json();
  const matches = rows.filter(row => {
    const value = String(row[column] ?? '');
    const looksLikeTest = SLUG_PREFIXES.some(prefix => value.startsWith(prefix));
    // Dua syarat sekaligus: penanda slug DAN is_dummy. Konten resmi tidak akan
    // lolos keduanya.
    return looksLikeTest && row.is_dummy === true;
  });

  // Baris yang punya awalan uji tapi TIDAK ditandai dummy: jangan dihapus,
  // tetapi laporkan supaya bisa diperiksa manusia.
  const suspicious = rows.filter(row => {
    const value = String(row[column] ?? '');
    return SLUG_PREFIXES.some(prefix => value.startsWith(prefix)) && row.is_dummy !== true;
  });

  if (suspicious.length) {
    for (const row of suspicious) {
      console.log(`${label}: DILEWATI "${row[column]}" — berawalan uji tetapi is_dummy=false. Periksa manual.`);
      skipped++;
    }
  }

  if (!matches.length) {
    console.log(`${label}: tidak ada sisa uji`);
    continue;
  }

  for (const row of matches) {
    if (dryRun) {
      console.log(`${label}: AKAN dihapus "${row[column]}"`);
      removed++;
      continue;
    }

    const del = await fetch(`${url}/rest/v1/${table}?id=eq.${row.id}`, {
      method: 'DELETE',
      headers
    });

    if (del.ok) {
      removed++;
      console.log(`${label}: dihapus "${row[column]}"`);
    } else {
      console.log(`${label}: GAGAL menghapus "${row[column]}" (${del.status})`);
    }
  }
}

console.log(
  dryRun
    ? `\nMode uji (--dry): ${removed} baris AKAN dihapus, tidak ada yang diubah.`
    : `\n${removed} baris sisa uji dihapus.`
);
if (skipped) console.log(`${skipped} baris dilewati dan perlu diperiksa manual.`);

// Pengingat: skrip ini sengaja tidak menyentuh perangkat, BPD, fasilitas,
// statistik, keuangan, atau media. Kalau ada sisa uji di sana, itu harus
// dibersihkan manual lewat panel admin dengan mata manusia.
console.log('\nCatatan: perangkat, BPD, fasilitas, statistik, keuangan, dan media');
console.log('tidak disentuh skrip ini. Sisa data di sana dibersihkan lewat panel admin.');
