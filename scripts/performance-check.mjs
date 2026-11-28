import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';

// QA-15: performa dan pemuatan gambar.
//
// Yang diukur bukan angka yang mengesankan, melainkan hal yang bisa
// ditindaklanjuti: ukuran berkas yang benar-benar diunduh, gambar yang tidak
// perlu dimuat di awal, dan permintaan yang gagal.

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';
const checks = [];
let failure = null;

const browser = await chromium.launch({ channel: 'chromium', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

try {
  // 1. Berapa byte yang diunduh beranda, dan berapa gambar.
  const transferred = [];
  const failed = [];

  page.on('response', async response => {
    if (response.status() >= 400) failed.push(`${response.status()} ${response.url()}`);
    try {
      const length = Number(response.headers()['content-length'] ?? 0);
      if (length) transferred.push({ url: response.url(), length });
    } catch { /* diabaikan */ }
  });

  const started = Date.now();
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  const elapsed = Date.now() - started;

  const totalKb = Math.round(transferred.reduce((sum, item) => sum + item.length, 0) / 1024);
  const images = transferred.filter(item => /\.(jpg|jpeg|png|webp)/i.test(item.url));
  const imageKb = Math.round(images.reduce((sum, item) => sum + item.length, 0) / 1024);

  checks.push(`beranda: ${totalKb} KB total, ${imageKb} KB gambar, selesai ${elapsed} ms`);
  assert(failed.length === 0, `permintaan gagal di beranda: ${failed.join(', ')}`);
  checks.push('tidak ada permintaan gagal di beranda');

  // 2. Gambar konten di bawah lipatan harus lazy. Logo dan ikon dikecualikan:
  //    ukurannya beberapa kilobyte dan sudah terunduh bersama halaman, jadi
  //    lazy loading tidak menghemat apa pun dan hanya menunda tampilannya.
  const imageAttrs = await page.locator('img').evaluateAll(images =>
    images
      .filter(img => {
        const src = img.getAttribute('src') ?? '';
        // Tile peta dimuat oleh Leaflet, bukan <img> di dokumen.
        return !src.includes('/images/logo') && !src.includes('tile.openstreetmap');
      })
      .map(img => ({
        src: img.getAttribute('src')?.slice(0, 60) ?? '',
        loading: img.getAttribute('loading'),
        inViewport: img.getBoundingClientRect().top < window.innerHeight
      }))
  );

  const eagerBelowFold = imageAttrs.filter(img => !img.inViewport && img.loading !== 'lazy');
  assert.equal(
    eagerBelowFold.length,
    0,
    `gambar di bawah lipatan tidak lazy: ${eagerBelowFold.map(i => i.src).join(', ')}`
  );
  checks.push(`${imageAttrs.length} gambar konten diperiksa, semua di bawah lipatan lazy`);

  // 2b. Peta tidak boleh mengunduh tile sebelum terlihat.
  const tileRequests = transferred.filter(item => item.url.includes('tile.openstreetmap')).length;
  assert.equal(tileRequests, 0, `peta mengunduh ${tileRequests} tile sebelum terlihat`);
  checks.push('peta tidak mengunduh tile sebelum mendekati layar');

  // 3. Hero tidak boleh lazy: itu gambar pertama yang dilihat pengunjung.
  const heroImg = imageAttrs.find(img => img.inViewport);
  if (heroImg) {
    assert.notEqual(heroImg.loading, 'lazy', 'gambar hero memakai lazy loading, memperlambat tampilan awal');
    checks.push('gambar hero dimuat langsung, bukan lazy');
  }

  // 4. Detail berita: foto utama dimuat langsung, foto tambahan lazy.
  //    Diperiksa berdasarkan perannya, bukan posisi piksel: foto utama memang
  //    harus segera tampil, sedangkan foto di bawahnya tidak.
  const newsList = await page.goto(base + '/berita', { waitUntil: 'networkidle' });
  assert.equal(newsList?.status(), 200);
  const slug = await page.locator('a[href^="/berita/"]').first().getAttribute('href');
  if (slug) {
    await page.goto(base + slug, { waitUntil: 'networkidle' });

    const coverLoading = await page.locator('.article-image img').first().getAttribute('loading');
    assert.notEqual(coverLoading, 'lazy', 'foto utama berita memakai lazy loading');

    const galleryImages = await page.locator('.photo-grid img').evaluateAll(images =>
      images.map(img => img.getAttribute('loading'))
    );
    assert(
      galleryImages.every(loading => loading === 'lazy'),
      `foto tambahan berita tidak lazy: ${galleryImages.join(', ')}`
    );
    checks.push(`detail berita: foto utama langsung, ${galleryImages.length} foto tambahan lazy`);
  }

  // 5. Tidak ada error console.
  const consoleErrors = [];
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  assert.deepEqual(consoleErrors, [], `error console: ${consoleErrors.join(' | ')}`);
  checks.push('tidak ada error console di beranda');

  // 6. Ukuran gambar: peringatkan bila ada satu berkas di atas 500 KB.
  const heavy = images.filter(item => item.length > 500 * 1024);
  if (heavy.length) {
    checks.push(`catatan: ${heavy.length} gambar di atas 500 KB — ${heavy.map(i => `${Math.round(i.length / 1024)}KB`).join(', ')}`);
  } else {
    checks.push('semua gambar di beranda di bawah 500 KB');
  }
} catch (cause) {
  failure = cause;
} finally {
  await browser.close();
}

if (failure) {
  console.error('GAGAL:', failure.message ?? failure);
  process.exit(1);
}

console.log(`PASS: ${checks.length} performance checks.`);
for (const check of checks) console.log(`  - ${check}`);
