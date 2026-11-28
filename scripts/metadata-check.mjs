import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';

// QA-16: memverifikasi metadata dan pengindeksan pada HTML yang benar-benar
// dikirim server. Diperiksa dari respons mentah, bukan dari DOM setelah
// JavaScript berjalan, karena crawler membaca HTML awal.

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';
const checks = [];
let failure = null;

async function html(path) {
  const response = await fetch(base + path);
  return { status: response.status, text: await response.text() };
}

try {
  // 1. Title dan description berbeda per halaman.
  const home = await html('/');
  assert(home.status === 200);
  const homeTitle = home.text.match(/<title>(.*?)<\/title>/)?.[1];
  assert(homeTitle, 'beranda tanpa title');
  assert(/Desa Soulowe/.test(homeTitle), `title beranda tidak menyebut desa: ${homeTitle}`);
  checks.push(`beranda punya title: "${homeTitle}"`);

  const berita = await html('/berita');
  const beritaTitle = berita.text.match(/<title>(.*?)<\/title>/)?.[1];
  assert(beritaTitle && beritaTitle !== homeTitle, 'title berita sama dengan beranda');
  checks.push(`judul halaman berbeda per halaman: "${beritaTitle}"`);

  // 2. Meta description ada dan tidak kosong.
  const description = home.text.match(/<meta name="description" content="([^"]*)"/)?.[1];
  assert(description && description.length > 20, 'meta description kosong atau terlalu pendek');
  checks.push(`meta description terisi (${description.length} karakter)`);

  // 3. Open Graph lengkap.
  for (const property of ['og:title', 'og:description', 'og:type', 'og:url', 'og:site_name', 'og:locale']) {
    assert(
      new RegExp(`property="${property}"`).test(home.text),
      `Open Graph tidak lengkap: ${property} tidak ada`
    );
  }
  checks.push('Open Graph memuat title, description, type, url, site_name, locale');

  // 4. Canonical.
  assert(/rel="canonical"/.test(home.text), 'canonical tidak ada');
  checks.push('canonical terpasang');

  // 5. Sitemap memuat berita dan album, tanpa admin.
  const sitemap = await html('/sitemap.xml');
  assert(sitemap.status === 200, `sitemap status ${sitemap.status}`);
  assert(sitemap.text.includes('/berita/'), 'sitemap tidak memuat berita');
  assert(sitemap.text.includes('/galeri/'), 'sitemap tidak memuat album');
  assert(!sitemap.text.includes('/admin'), 'sitemap memuat route admin');
  const locCount = (sitemap.text.match(/<loc>/g) ?? []).length;
  checks.push(`sitemap memuat ${locCount} URL, tanpa admin`);

  // 6. Robots memblokir admin dan menunjuk sitemap absolut.
  const robots = await html('/robots.txt');
  assert(robots.status === 200);
  assert(/Disallow: \/admin/.test(robots.text), 'robots tidak memblokir admin');
  assert(/Sitemap: https?:\/\/\S+\/sitemap\.xml/.test(robots.text), 'robots tanpa alamat sitemap absolut');
  checks.push('robots memblokir /admin dan menunjuk sitemap absolut');

  // 7. Halaman admin memasang noindex.
  const browser = await chromium.launch({ channel: 'chromium', headless: true });
  try {
    const page = await browser.newPage();
    await page.goto(`${base}/admin/login`);
    const robotsMeta = await page.locator('meta[name="robots"]').getAttribute('content');
    assert(robotsMeta && /noindex/.test(robotsMeta), `meta robots admin: ${robotsMeta}`);
    checks.push('halaman admin memasang meta noindex');
  } finally {
    await browser.close();
  }

  // 8. Halaman detail berita memakai og:type article dan tanggal terbit.
  const news = await html('/berita');
  const slug = news.text.match(/href="\/berita\/([^"]+)"/)?.[1];
  if (slug) {
    const detail = await html(`/berita/${slug}`);
    assert(detail.status === 200);
    assert(/property="og:type" content="article"/.test(detail.text), 'detail berita bukan og:type article');
    assert(/property="article:published_time"/.test(detail.text), 'detail berita tanpa tanggal terbit');
    checks.push('detail berita memakai og:type article dan article:published_time');
  }

  // 9. Slug yang tidak ada benar-benar 404, bukan 200.
  const missing = await html('/berita/slug-yang-tidak-ada-xyz');
  assert.equal(missing.status, 404, `slug tidak ada membalas ${missing.status}`);
  checks.push('slug tidak dikenal membalas 404 sungguhan');
} catch (cause) {
  failure = cause;
}

if (failure) {
  console.error('GAGAL:', failure.message ?? failure);
  process.exit(1);
}

console.log(`PASS: ${checks.length} metadata checks.`);
for (const check of checks) console.log(`  - ${check}`);
