const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';

// Memeriksa HTML yang dikirim server, tanpa JavaScript sama sekali.
// Slideshow hero sebelumnya kosong di sini karena datanya diisi lewat
// `$effect`, yang tidak berjalan saat SSR.

const response = await fetch(base + '/');
const html = await response.text();

const start = html.indexOf('hero-slides');
const end = html.indexOf('hero-card-body');
const block = html.slice(start, end);

const images = [...block.matchAll(/<img[^>]+>/g)].map(match => match[0]);
console.log(`gambar di HTML server: ${images.length}`);

for (const image of images) {
  const src = image.match(/src="([^"]+)"/)?.[1] ?? '?';
  const loading = image.match(/loading="([^"]+)"/)?.[1] ?? '(tidak ada)';
  const active = /is-active/.test(image) ? 'aktif' : '';
  console.log(`  loading=${loading.padEnd(6)} ${src} ${active}`);
}

if (images.length === 0) {
  console.log('\nGAGAL: slideshow tidak dirender di server.');
  process.exit(1);
}

console.log('\nLulus: slideshow tampil tanpa JavaScript.');
