import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';

// Menguji panel admin menampilkan foto yang SUDAH ADA, dan tombolnya berubah
// dari "Pilih foto" menjadi "Ganti foto".
//
// Bug yang diperbaiki: data perangkat menyimpan foto di `photo`, sedangkan
// formulir hanya membaca `cover`. Akibatnya foto yang sudah terpasang tidak
// tampil di panel, dan tombolnya tetap menawarkan "Pilih foto".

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
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

try {
  await page.goto(`${base}/admin/login`);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await page.waitForURL(url => !url.pathname.includes('/login'), { timeout: 30000 });

  // Buka form edit perangkat yang punya foto.
  await page.goto(`${base}/admin/pemerintahan`);
  await page.getByRole('button', { name: /Edit Harjan/ }).click();
  await page.locator('.editor-panel').waitFor({ timeout: 20000 });

  // 1. Pratinjau foto harus muncul.
  const preview = page.locator('.focus-frame img');
  await preview.waitFor({ timeout: 20000 });
  const src = await preview.getAttribute('src');
  assert(src && src.length > 10, 'pratinjau foto tidak punya src');
  checks.push(`foto yang sudah ada tampil di panel: ${src.slice(0, 60)}`);

  // 2. Pengatur titik fokus muncul, bukan sekadar gambar statis.
  await page.locator('.focus-frame').waitFor({ timeout: 10000 });
  checks.push('pengatur titik fokus tersedia untuk foto yang sudah ada');

  // 3. Tombolnya harus "Ganti foto", bukan "Pilih foto".
  const changeButton = page.getByText('Ganti foto', { exact: true });
  assert.equal(await changeButton.count(), 1, 'tombol tidak berubah menjadi "Ganti foto"');
  assert.equal(await page.getByText('Pilih foto', { exact: true }).count(), 0, 'tombol masih "Pilih foto"');
  checks.push('tombol berubah menjadi "Ganti foto"');

  // 4. Nilai titik fokus yang tersimpan dimuat, bukan selalu 50/50.
  const position = await preview.evaluate(el => getComputedStyle(el).objectPosition);
  checks.push(`titik fokus yang tersimpan dimuat: ${position}`);
  assert(!/^50% 50%$/.test(position), `titik fokus tidak dimuat, masih ${position}`);
} catch (cause) {
  failure = cause;
  await page.screenshot({ path: 'docs/screenshots/admin-photo-failure.png', fullPage: true }).catch(() => {});
} finally {
  await browser.close();
}

if (failure) {
  console.error('GAGAL:', failure.message ?? failure);
  process.exit(1);
}

console.log(`PASS: ${checks.length} admin photo checks.`);
for (const check of checks) console.log(`  - ${check}`);
