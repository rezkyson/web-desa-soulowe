import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// QA-12: memastikan kunci rahasia tidak ikut ke dalam berkas yang dikirim ke
// peramban. Ini tidak bisa diperiksa dari source saja, karena yang berbahaya
// adalah hasil build.
//
// Yang dicari: nilai service role key (kalau diisi), dan pola umum kunci
// Supabase rahasia. Kunci publishable memang boleh ada di klien.

const env = readFileSync('.env', 'utf8');
const serviceKey = env.match(/^SUPABASE_SERVICE_ROLE_KEY=(.*)$/m)?.[1]?.trim() ?? '';

console.log('=== QA-12a: kunci rahasia di bundle klien ===');
console.log(`SUPABASE_SERVICE_ROLE_KEY di .env: ${serviceKey ? `terisi (${serviceKey.length} karakter)` : 'kosong'}`);

function walk(dir) {
  const files = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    const stat = statSync(path);
    if (stat.isDirectory()) files.push(...walk(path));
    else if (/\.(js|mjs|css|html|json)$/.test(entry)) files.push(path);
  }
  return files;
}

const clientDir = '.svelte-kit/output/client';
const files = walk(clientDir);
console.log(`Berkas klien diperiksa: ${files.length}`);

let leaks = 0;

// 1. Nilai service role key, kalau ada.
if (serviceKey) {
  for (const file of files) {
    if (readFileSync(file, 'utf8').includes(serviceKey)) {
      console.log(`  BOCOR: service role key ditemukan di ${file}`);
      leaks++;
    }
  }
}

// 2. Pola kunci rahasia Supabase. Kunci publishable baru berawalan
//    `sb_publishable_`, kunci rahasia `sb_secret_`. JWT anon lama diawali
//    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9" dan juga dipakai klien, jadi tidak
//    dianggap bocor.
const secretPatterns = [/sb_secret_[A-Za-z0-9_-]{10,}/g, /service_role/gi];

for (const file of files) {
  const text = readFileSync(file, 'utf8');
  for (const pattern of secretPatterns) {
    const found = text.match(pattern);
    if (found) {
      // "service_role" sebagai nama peran muncul di kode RLS dan tidak
      // berbahaya; yang dicari adalah nilainya, bukan namanya.
      const realSecret = found.filter(match => match.startsWith('sb_secret_'));
      if (realSecret.length) {
        console.log(`  BOCOR: ${file} memuat ${realSecret.length} kunci rahasia`);
        leaks++;
      }
    }
  }
}

console.log(leaks === 0 ? '  lulus: tidak ada kunci rahasia di bundle klien' : `  GAGAL: ${leaks} kebocoran`);

console.log('\n=== QA-12c: sisa jalur mock ===');
let mockFiles = 0;
try {
  walk('src');
} catch { /* diabaikan */ }

function walkSrc(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    const stat = statSync(path);
    if (stat.isDirectory()) walkSrc(path);
    else if (/\.(svelte|ts)$/.test(entry)) {
      const text = readFileSync(path, 'utf8');
      if (/mock\/store|mock\/seed|demoSession/.test(text)) {
        console.log(`  sisa rujukan mock: ${path}`);
        mockFiles++;
      }
    }
  }
}
walkSrc('src');
console.log(mockFiles === 0 ? '  lulus: tidak ada rujukan mock tersisa' : `  GAGAL: ${mockFiles} berkas`);

console.log('\n=== Kunci publishable (boleh ada di klien) ===');
const publishable = env.match(/^PUBLIC_SUPABASE_PUBLISHABLE_KEY=(.*)$/m)?.[1]?.trim() ?? '';
console.log(`  ${publishable ? 'terisi, dan memang diperlukan klien' : 'kosong'}`);

process.exit(leaks === 0 && mockFiles === 0 ? 0 : 1);
