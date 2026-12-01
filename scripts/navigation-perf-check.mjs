import { chromium } from '@playwright/test';

// Mengukur pengalaman nyata di browser: berapa lama perpindahan halaman, dan
// berapa banyak permintaan yang terjadi. Dijalankan ke server lokal, jadi
// angka absolutnya lebih besar daripada Vercel — yang penting perbandingan
// antar halaman dan jumlah permintaan.

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:5173';

const browser = await chromium.launch({ channel: 'chromium', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

let requests = 0;
let bytes = 0;
page.on('request', () => { requests++; });
page.on('response', async response => {
  const length = Number(response.headers()['content-length'] ?? 0);
  bytes += length;
});

async function measure(label, fn) {
  requests = 0;
  bytes = 0;
  const start = Date.now();
  await fn();
  await page.waitForLoadState('networkidle');
  const ms = Date.now() - start;
  console.log(`  ${label.padEnd(38)} ${String(ms).padStart(6)} ms   ${String(requests).padStart(3)} permintaan   ${Math.round(bytes / 1024)} KB`);
  return ms;
}

console.log('=== Muat pertama ===');
await measure('beranda (cold)', () => page.goto(base + '/'));

console.log('\n=== Perpindahan halaman (klien, setelah hidrasi) ===');
await measure('beranda -> berita', async () => {
  await page.getByRole('link', { name: 'Berita', exact: true }).first().click();
});
await measure('berita -> beranda', async () => {
  await page.getByRole('link', { name: 'Beranda', exact: true }).first().click();
});
await measure('beranda -> pemerintahan', async () => {
  await page.getByRole('link', { name: 'Pemerintahan', exact: true }).first().click();
});
await measure('pemerintahan -> data', async () => {
  await page.getByRole('link', { name: 'Data Desa', exact: true }).first().click();
});
await measure('data -> keuangan', async () => {
  await page.getByRole('link', { name: 'Keuangan', exact: true }).first().click();
});

console.log('\n=== Muat langsung (navigasi penuh) ===');
for (const route of ['/berita', '/pemerintahan', '/data', '/keuangan', '/galeri']) {
  await measure(`muat ${route}`, () => page.goto(base + route));
}

console.log('\n=== Ukuran JS yang dieksekusi ===');
const js = await page.evaluate(() =>
  performance.getEntriesByType('resource')
    .filter(entry => entry.name.endsWith('.js'))
    .reduce((sum, entry) => sum + (entry.transferSize || 0), 0)
);
console.log(`  JS terkirim pada halaman terakhir: ${Math.round(js / 1024)} KB`);

await browser.close();
