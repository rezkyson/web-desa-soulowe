import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

// Uji alur nyata lewat browser: login → simpan → lihat publik → hapus → logout.
//
// Berbeda dari scripts/admin-flow.mjs yang memanggil API langsung, skrip ini
// menggerakkan antarmuka seperti operator sungguhan. Tujuannya membuktikan
// bahwa yang tersambung benar-benar formulirnya, bukan hanya endpoint-nya.
//
// Kredensial dibaca dari environment, dan skrip ini menghapus data ujinya
// sendiri SELAGI sesi masih aktif.

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';

function clean(value) {
  if (!value) return '';
  return value.trim().replace(/^["']|["']$/g, '').trim();
}

const email = clean(process.env.OPERATOR_EMAIL);
const password = clean(process.env.OPERATOR_PASSWORD);

// Kredensial ditanyakan langsung kalau tidak ada di environment. Ini penting:
// variabel dari jendela cmd lain tidak terbawa, dan pesan "belum diisi" mudah
// terlewat sehingga skrip tampak tidak melakukan apa pun.
let emailValue = email;
let passwordValue = password;

if (!emailValue || !passwordValue) {
  const { createInterface } = await import('node:readline/promises');
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  try {
    if (!emailValue) emailValue = clean(await terminal.question('Email operator: '));
    if (!passwordValue) passwordValue = clean(await terminal.question('Password operator: '));
  } finally {
    terminal.close();
  }
}

if (!emailValue || !passwordValue) {
  console.error('Email atau password kosong. Dibatalkan.');
  process.exit(1);
}

const checks = [];
const stamp = Date.now();
const newsTitle = `Uji browser ${stamp}`;

const browser = await chromium.launch({ channel: 'chromium', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();

const pageErrors = [];
page.on('pageerror', error => pageErrors.push(error.message));

let failure = null;

/**
 * Menghapus berita uji lewat API, memakai sesi browser yang sedang aktif.
 *
 * Wajib ada: tanpa ini, setiap kegagalan di tengah alur meninggalkan berita
 * uji di database produksi. Itu sudah terjadi sekali dan baru ketahuan dari
 * pemeriksaan manual.
 *
 * Mencari berdasarkan judul, bukan hanya id, supaya sisa dari percobaan
 * sebelumnya (yang id-nya tidak tercatat) juga ikut dibersihkan.
 */
async function cleanup() {
  const response = await context.request.get(`${base}/api/public/news`);
  if (!response.ok()) return [`gagal membaca daftar berita (${response.status()})`];

  const payload = await response.json();
  const leftovers = (payload.data ?? []).filter(
    item => typeof item.title === 'string' && item.title.startsWith('Uji browser ')
  );

  const failed = [];
  for (const item of leftovers) {
    const del = await context.request.delete(`${base}/api/admin/news/${item.id}`);
    if (!del.ok()) failed.push(`${item.title} (${del.status()})`);
  }

  if (leftovers.length && !failed.length) {
    console.log(`Pembersihan: ${leftovers.length} berita uji dihapus.`);
  }
  return failed;
}

try {
  // 1. Route admin tanpa sesi harus mengalihkan ke login.
  await page.goto(`${base}/admin/berita`);
  await page.waitForURL('**/admin/login**', { timeout: 20000 });
  checks.push('admin route redirects to login without a session');

  // 2. Login lewat formulir.
  await page.getByLabel('Email', { exact: true }).fill(emailValue);
  await page.getByLabel('Password', { exact: true }).fill(passwordValue);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await page.waitForURL(url => !url.pathname.includes('/login'), { timeout: 30000 });
  await page.getByRole('heading', { name: 'Dashboard' }).waitFor();
  checks.push('login through the form reaches the dashboard');

  // 3. Dashboard menampilkan angka, bukan placeholder.
  const newsCount = await page.locator('.admin-stat-grid strong').first().textContent();
  assert(Number(newsCount) >= 0, 'dashboard news count is not a number');
  checks.push(`dashboard shows ${newsCount?.trim()} news from the database`);

  // 4. Tambah berita lewat formulir.
  await page.goto(`${base}/admin/berita`);
  await page.getByRole('button', { name: /Tambah berita/i }).click();
  await page.getByLabel('Judul berita').fill(newsTitle);
  await page.getByLabel('Tanggal berita').fill('2026-11-29');
  await page.getByLabel('Kategori', { exact: true }).fill('Informasi');
  await page.getByLabel('Ringkasan').fill('Dibuat oleh uji browser, akan dihapus otomatis.');
  await page.getByLabel('Isi berita').fill('Isi berita dari uji alur browser.');
  await page.getByRole('button', { name: /Simpan & terbitkan/i }).click();

  // 5. Berita harus muncul di tabel admin.
  await page.getByRole('cell', { name: newsTitle, exact: true }).waitFor({ timeout: 20000 });
  checks.push('news created through the form appears in the admin table');

  // 6. Dan langsung terlihat di halaman publik.
  const publicResponse = await page.goto(`${base}/berita`);
  assert.equal(publicResponse?.status(), 200);
  await page.getByRole('link', { name: newsTitle }).first().waitFor({ timeout: 20000 });
  checks.push('the new news is immediately visible on the public page');

  // 7. Halaman detail berita bisa dibuka.
  //    Menunggu heading saja tidak cukup: di halaman daftar, judul berita juga
  //    berupa heading di dalam kartu, sehingga pemeriksaan lolos sebelum
  //    navigasi selesai. Yang ditunggu harus perpindahan URL-nya.
  const detailLink = page.getByRole('link', { name: newsTitle }).first();
  const detailHref = await detailLink.getAttribute('href');
  assert(detailHref?.includes('/berita/'), `link does not point to a detail page: ${detailHref}`);

  await detailLink.click();
  await page.waitForURL(url => url.pathname === detailHref, { timeout: 20000 });
  await page.getByRole('heading', { level: 1, name: newsTitle }).waitFor({ timeout: 20000 });
  const detailUrl = page.url();
  assert(detailUrl.includes('/berita/'), `unexpected detail URL: ${detailUrl}`);
  checks.push('the news detail page opens');

  // 8. Edit berita: judul berubah, slug tetap.
  await page.goto(`${base}/admin/berita`);
  await page.getByRole('button', { name: `Edit ${newsTitle}` }).click();
  await page.getByLabel('Judul berita').fill(`${newsTitle} (diubah)`);
  await page.getByRole('button', { name: /Simpan perubahan/i }).click();
  await page.getByRole('cell', { name: `${newsTitle} (diubah)`, exact: true }).waitFor({ timeout: 20000 });
  assert.equal(page.url().includes('/login'), false, 'editing logged the operator out');

  const stillThere = await page.goto(detailUrl);
  assert.equal(stillThere?.status(), 200, 'detail URL broke after the title changed');
  await page.getByRole('heading', { level: 1, name: `${newsTitle} (diubah)` }).waitFor({ timeout: 20000 });
  checks.push('editing the title keeps the old URL working and shows the new title');

  // 9. Hapus lewat modal konfirmasi.
  await page.goto(`${base}/admin/berita`);
  await page.getByRole('button', { name: `Hapus ${newsTitle} (diubah)` }).click();
  await page.getByRole('dialog').waitFor();
  checks.push('deleting asks for confirmation first');

  // Batal dulu: data harus tetap ada.
  await page.getByRole('button', { name: 'Batal', exact: true }).click();
  await page.getByRole('cell', { name: `${newsTitle} (diubah)`, exact: true }).waitFor({ timeout: 10000 });
  checks.push('cancelling the confirmation keeps the data');

  // Lalu hapus sungguhan.
  await page.getByRole('button', { name: `Hapus ${newsTitle} (diubah)` }).click();
  await page.getByRole('dialog').waitFor();
  await page.getByRole('dialog').getByRole('button', { name: 'Hapus' }).click();
  await page.getByRole('cell', { name: `${newsTitle} (diubah)`, exact: true }).waitFor({ state: 'detached', timeout: 20000 });
  checks.push('confirming the deletion removes the news');

  // 10. Halaman publik tidak lagi memuatnya.
  await page.goto(`${base}/berita`);
  assert.equal(await page.getByRole('link', { name: `${newsTitle} (diubah)`, exact: true }).count(), 0,
    'deleted news is still listed publicly');
  checks.push('the deleted news disappears from the public page');

  // 11. Logout.
  await page.goto(`${base}/admin`);
  await page.getByRole('button', { name: /Keluar/i }).click();
  await page.waitForURL('**/admin/login**', { timeout: 20000 });
  checks.push('logout returns to the login page');

  // 12. Setelah logout, route admin tertutup lagi.
  await page.goto(`${base}/admin/berita`);
  await page.waitForURL('**/admin/login**', { timeout: 20000 });
  checks.push('admin route is closed again after logout');

  assert.deepEqual(pageErrors, [], `browser errors: ${pageErrors.join(' | ')}`);
  checks.push('no JavaScript errors in the browser');
} catch (cause) {
  failure = cause;
  // Simpan tangkapan layar supaya kegagalan bisa dilihat, bukan ditebak.
  await mkdir('docs/screenshots', { recursive: true });
  await page.screenshot({ path: 'docs/screenshots/admin-flow-failure.png', fullPage: true }).catch(() => {});
} finally {
  // Dibersihkan SEBELUM logout, selama sesi masih bisa dipakai. Kalau alur
  // gagal di tengah, sesi mungkin sudah tertutup; hasilnya dilaporkan, bukan
  // disembunyikan.
  const remaining = await cleanup().catch(error => [String(error)]);
  if (remaining.length) {
    console.warn(`PERINGATAN: data uji gagal dibersihkan: ${remaining.join(', ')}`);
    console.warn('Jalankan scripts/cleanup-test-data.mjs untuk membersihkannya.');
    if (!failure) failure = new Error(`data uji tidak bersih: ${remaining.join(', ')}`);
  }

  await browser.close();
}

await mkdir('docs', { recursive: true });
await writeFile('docs/browser-flow-results.json', JSON.stringify({
  base,
  checkedAt: new Date().toISOString(),
  checks,
  error: failure ? String(failure.message ?? failure) : null
}, null, 2));

if (failure) {
  console.error('GAGAL:', failure.message ?? failure);
  process.exit(1);
}

console.log(`PASS: ${checks.length} browser flow checks.`);
for (const c of checks) console.log(`  - ${c}`);
