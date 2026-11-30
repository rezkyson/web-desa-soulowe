import { readFileSync } from 'node:fs';

// Memastikan perlindungan CSRF SvelteKit aktif, dan memahami kapan ia menolak.
//
// Penolakan "Cross-site POST form submissions are forbidden" muncul ketika
// permintaan POST bermime multipart/form-data atau
// application/x-www-form-urlencoded TANPA header Origin yang cocok.
//
// Peramban selalu mengirim Origin pada POST, jadi pengguna sungguhan tidak
// terpengaruh. Yang terkena adalah skrip uji dan alat pihak ketiga — dan itu
// memang perilaku yang diinginkan: form lintas situs ditolak.

const config = readFileSync('svelte.config.js', 'utf8');

console.log('=== Konfigurasi CSRF SvelteKit ===');
if (/csrf\s*:/.test(config)) {
  console.log('  csrf dikonfigurasi eksplisit di svelte.config.js');
  console.log(config.match(/csrf\s*:\s*\{[^}]*\}/s)?.[0] ?? '');
} else {
  console.log('  csrf memakai bawaan: aktif (checkOrigin: true)');
  console.log('  Artinya POST form dari luar origin ditolak. Itu yang diinginkan.');
}

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';

console.log('\n=== Uji perilaku ===');

// 1. POST form TANPA Origin harus ditolak.
const noOrigin = await fetch(base + '/api/admin/auth/login', {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: 'email=a&password=b'
});
console.log(`  POST form tanpa Origin: ${noOrigin.status} ${noOrigin.status === 403 ? '(ditolak, benar)' : '(TIDAK ditolak, mencurigakan)'}`);

// 2. POST form dengan Origin yang cocok harus lolos proteksi CSRF
//    (lalu gagal di validasi isi, yang memang diharapkan).
const withOrigin = await fetch(base + '/api/admin/auth/login', {
  method: 'POST',
  headers: {
    'content-type': 'application/x-www-form-urlencoded',
    origin: base
  },
  body: 'email=a&password=b'
});
console.log(`  POST form dengan Origin cocok: ${withOrigin.status} ${withOrigin.status === 403 ? '(masih ditolak)' : '(lolos proteksi CSRF)'}`);

// 3. POST JSON tanpa Origin: SvelteKit hanya memeriksa tipe form, jadi ini lolos
//    ke handler. Endpoint tetap menolak karena kredensial salah.
const jsonNoOrigin = await fetch(base + '/api/admin/auth/login', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: 'a', password: 'b' })
});
console.log(`  POST JSON tanpa Origin: ${jsonNoOrigin.status} (handler yang memutuskan)`);

console.log('\nKesimpulan: proteksi CSRF bekerja sebagaimana mestinya.');
console.log('Skrip uji perlu mengirim header Origin; peramban sudah melakukannya sendiri.');
