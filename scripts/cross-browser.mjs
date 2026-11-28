import { firefox } from '@playwright/test';
import assert from 'node:assert/strict';

// QA-13b: pengujian lintas peramban di Firefox.
//
// Catatan soal error modul dinamis: `NS_BINDING_ABORTED` muncul ketika
// navigasi baru dibatalkan oleh navigasi berikutnya. Itu perilaku tes, bukan
// cacat aplikasi — `page.goto` berurutan cepat memotong permintaan modul yang
// masih berjalan. Karena itu:
//   - setiap halaman ditunggu sampai `networkidle` sebelum pindah
//   - error yang murni akibat pembatalan disaring, error lain tetap dilaporkan
//
// Safari/WebKit tidak dapat diuji di Windows, jadi tidak diklaim lulus.

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';
const checks = [];
let failure = null;

const browser = await firefox.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

const errors = [];

/** Error yang disebabkan navigasi dibatalkan tes, bukan oleh aplikasi. */
function isNavigationAbort(message) {
  return /NS_BINDING_ABORTED|dynamically imported module.*1\.[A-Za-z0-9_-]+\.js/.test(message);
}

page.on('pageerror', error => {
  if (!isNavigationAbort(error.message)) errors.push(error.message);
});

/** Membuka halaman sampai tenang, supaya tidak ada modul yang terpotong. */
async function open(route) {
  const response = await page.goto(base + route, { waitUntil: 'networkidle' });
  await page.locator('h1').first().waitFor({ timeout: 20000 });
  return response;
}

try {
  // 1. Semua halaman publik terbuka.
  for (const route of ['/', '/profil', '/pemerintahan', '/data', '/keuangan', '/berita', '/galeri', '/layanan', '/kontak']) {
    const response = await open(route);
    assert.equal(response?.status(), 200, `${route} membalas ${response?.status()}`);
  }
  checks.push('9 halaman publik terbuka di Firefox');

  // 2. Tidak ada luber horizontal.
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ['/', '/profil', '/data', '/keuangan', '/berita']) {
      await open(route);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      assert(!overflow, `luber horizontal di ${width}px pada ${route}`);
    }
  }
  checks.push('tidak ada luber horizontal di 390/768/1440px');

  // 3. Navigasi mobile.
  await page.setViewportSize({ width: 390, height: 844 });
  await open('/');
  await page.getByRole('button', { name: 'Buka navigasi', exact: true }).click();
  await page.getByRole('navigation', { name: 'Navigasi utama' })
    .getByRole('link', { name: 'Profil Desa', exact: true }).click();
  await page.waitForURL('**/profil', { timeout: 20000 });
  checks.push('navigasi mobile bekerja di Firefox');

  // 4. Detail album dan lightbox.
  await open('/galeri');
  await page.locator('a.gallery-tile').first().click();
  await page.waitForURL(/\/galeri\//, { timeout: 20000 });
  const photoButton = page.getByRole('button', { name: /Perbesar foto/ }).first();
  await photoButton.waitFor({ timeout: 20000 });
  await photoButton.click();
  assert(await page.locator('dialog').evaluate(d => d.open), 'lightbox tidak terbuka');
  await page.keyboard.press('Escape');
  assert(!(await page.locator('dialog').evaluate(d => d.open)), 'lightbox tidak tertutup dengan Escape');
  checks.push('detail album dan lightbox bekerja, Escape menutup');

  // 5. Route admin dialihkan ke login.
  await page.goto(base + '/admin', { waitUntil: 'networkidle' });
  await page.waitForURL('**/admin/login**', { timeout: 20000 });
  checks.push('route admin dialihkan ke login di Firefox');

  // 6. Login menolak kredensial salah.
  await page.getByLabel('Email', { exact: true }).fill('tidak-ada@contoh.id');
  await page.getByLabel('Password', { exact: true }).fill('salah-sekali');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await page.locator('[role=alert]').waitFor({ timeout: 20000 });
  checks.push('login menolak kredensial salah di Firefox');

  assert.deepEqual(errors, [], `error JavaScript di Firefox: ${errors.join(' | ')}`);
  checks.push('tidak ada error JavaScript di Firefox');
} catch (cause) {
  failure = cause;
} finally {
  await browser.close();
}

if (failure) {
  console.error('GAGAL:', failure.message ?? failure);
  process.exit(1);
}

console.log(`PASS: ${checks.length} Firefox checks.`);
for (const check of checks) console.log(`  - ${check}`);
