import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';

// Memastikan foto pendukung berita tampil di panel admin.
//
// Bug yang pernah terjadi: berita menyimpan foto pendukung di `images`,
// sedangkan album di `photos`. Formulir hanya membaca `photos`, sehingga foto
// pendukung berita tidak pernah tampil dan tidak bisa dikelola. Data di
// database tetap utuh, jadi halaman publik terlihat normal — itulah sebabnya
// bug ini sempat lolos.
//
// Nama berita diambil dari `aria-label` tombol Edit, bukan dari posisi kolom,
// karena susunan sel tabel berbeda antar modul.

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';

function clean(value) {
  if (!value) return '';
  return value.trim().replace(/^["']|["']$/g, '').trim();
}

let email = clean(process.env.OPERATOR_EMAIL);
let password = clean(process.env.OPERATOR_PASSWORD);

if (!email || !password) {
  const { createInterface } = await import('node:readline/promises');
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

const checks = [];
let failure = null;

const browser = await chromium.launch({ channel: 'chromium', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1200 } });

try {
  await page.goto(`${base}/admin/login`);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await page.waitForURL(u => !u.pathname.includes('/login'), { timeout: 30000 });

  await page.goto(`${base}/admin/berita`, { waitUntil: 'networkidle' });

  const names = await page.getByRole('button', { name: /^Edit / }).evaluateAll(buttons =>
    buttons.map(button => button.getAttribute('aria-label')?.replace(/^Edit /, '') ?? '')
  );
  assert(names.length > 0, 'tidak ada berita di panel admin');
  checks.push(`${names.length} berita tampil di panel`);

  let withPhotos = 0;

  for (const name of names) {
    const row = page.locator('tbody tr').filter({ has: page.getByRole('button', { name: `Edit ${name}` }) });
    const claimed = Number((await row.innerText()).match(/(\d+) foto pendukung/)?.[1] ?? -1);

    await page.getByRole('button', { name: `Edit ${name}` }).click();
    await page.locator('.editor-panel').waitFor({ timeout: 20000 });

    const photoCount = await page.locator('.upload-grid > div').count();

    if (photoCount > 0) {
      withPhotos++;
      assert.equal(
        claimed,
        photoCount,
        `"${name}": tabel bilang ${claimed} foto, formulir menampilkan ${photoCount}`
      );
    }

    await page.getByRole('button', { name: 'Batal', exact: true }).click();
    await page.locator('.editor-panel').waitFor({ state: 'detached', timeout: 15000 });
  }

  assert(withPhotos > 0, 'tidak ada berita dengan foto pendukung untuk diuji');
  checks.push(`${withPhotos} berita menampilkan foto pendukung di formulir`);
  checks.push('jumlah foto di tabel cocok dengan jumlah di formulir');
} catch (cause) {
  failure = cause;
  await page.screenshot({ path: 'docs/screenshots/admin-news-photos-failure.png', fullPage: true }).catch(() => {});
} finally {
  await browser.close();
}

if (failure) {
  console.error('GAGAL:', failure.message ?? failure);
  process.exit(1);
}

console.log(`PASS: ${checks.length} admin news photo checks.`);
for (const check of checks) console.log(`  - ${check}`);
