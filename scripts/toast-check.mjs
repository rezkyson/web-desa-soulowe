import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

// Menguji dua hal yang dikeluhkan pengguna:
//
//   1. Toast notifikasi setelah aksi admin, menggantikan kotak statis yang
//      menggeser tata letak.
//   2. Halaman publik langsung menampilkan perubahan TANPA refresh manual.
//
// Poin kedua diuji dengan cara yang tidak bisa menipu: halaman publik dibuka
// di tab lain SEBELUM perubahan dibuat. Kalau tab itu ikut berubah tanpa
// reload, berarti invalidasi benar-benar bekerja.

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

const stamp = Date.now();
const title = `Uji toast ${stamp}`;
const checks = [];

const browser = await chromium.launch({ channel: 'chromium', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const admin = await context.newPage();
const publicPage = await context.newPage();

let failure = null;

async function cleanup() {
  const response = await context.request.get(`${base}/api/public/news`);
  if (!response.ok()) return [`gagal membaca daftar berita (${response.status()})`];
  const payload = await response.json();
  const leftovers = (payload.data ?? []).filter(
    item => typeof item.title === 'string' && item.title.startsWith('Uji toast ')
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
  // Login.
  await admin.goto(`${base}/admin/login`);
  await admin.getByLabel('Email', { exact: true }).fill(email);
  await admin.getByLabel('Password', { exact: true }).fill(password);
  await admin.getByRole('button', { name: 'Masuk', exact: true }).click();
  await admin.waitForURL(url => !url.pathname.includes('/login'), { timeout: 30000 });

  // Buka halaman publik di tab lain SEBELUM ada perubahan. Ini yang membuat
  // pengujian invalidasi bermakna.
  await publicPage.goto(`${base}/berita`);
  await publicPage.getByRole('heading', { level: 1 }).waitFor();
  assert.equal(
    await publicPage.getByRole('link', { name: title, exact: true }).count(),
    0,
    'judul uji sudah ada sebelum dibuat'
  );
  checks.push('halaman publik dibuka lebih dulu, sebelum ada perubahan');

  // Tambah berita.
  await admin.goto(`${base}/admin/berita`);
  await admin.getByRole('button', { name: /Tambah berita/i }).click();
  await admin.getByLabel('Judul berita').fill(title);
  await admin.getByLabel('Tanggal berita').fill('2026-11-29');
  await admin.getByLabel('Kategori', { exact: true }).fill('Informasi');
  await admin.getByLabel('Ringkasan').fill('Uji toast dan invalidasi.');
  await admin.getByLabel('Isi berita').fill('Isi uji.');
  await admin.getByRole('button', { name: /Simpan & terbitkan/i }).click();

  // 1. Toast sukses harus muncul.
  const toast = admin.locator('.toast-success');
  await toast.waitFor({ timeout: 20000 });
  const toastText = await toast.first().innerText();
  assert(/Berhasil diterbitkan/i.test(toastText), `toast tidak sesuai: ${toastText}`);
  checks.push('toast sukses muncul setelah menyimpan');

  // 2. Toast tidak menggeser tata letak. Yang menentukan itu wadahnya
  //    (.toast-region), bukan toast-nya sendiri: toast berada di dalam wadah
  //    berposisi fixed, jadi elemen toast bisa saja static. Yang diuji harus
  //    wadahnya, dan ditambah pemeriksaan bahwa toast tidak mengambil ruang
  //    di alur dokumen.
  const regionPosition = await admin
    .locator('.toast-region')
    .evaluate(el => getComputedStyle(el).position);
  assert.equal(regionPosition, 'fixed', `wadah toast tidak fixed, melainkan ${regionPosition}`);

  const inFlow = await admin.locator('.toast-region').evaluate(el => {
    // Elemen fixed tidak memengaruhi scrollHeight dokumen.
    const before = document.documentElement.scrollHeight;
    el.style.display = 'none';
    const after = document.documentElement.scrollHeight;
    el.style.display = '';
    return { before, after };
  });
  assert.equal(
    inFlow.before,
    inFlow.after,
    `menyembunyikan toast mengubah tinggi halaman (${inFlow.before} → ${inFlow.after}), berarti ia menggeser tata letak`
  );
  checks.push('toast melayang di atas halaman, tidak menggeser isi');

  // 3. Toast bisa ditutup manual.
  await toast.first().getByRole('button', { name: 'Tutup notifikasi' }).click();
  await toast.first().waitFor({ state: 'detached', timeout: 10000 });
  checks.push('toast bisa ditutup manual');

  // 4. Tab publik yang sudah terbuka ikut berubah tanpa refresh.
  //    Pemicunya penanda localStorage yang ditulis tab admin; event `storage`
  //    hanya terkirim ke tab lain di origin yang sama, jadi ini benar-benar
  //    menguji jalur lintas-tab, bukan sekadar memuat ulang.
  await publicPage.getByRole('link', { name: title, exact: true }).waitFor({ timeout: 25000 });
  checks.push('tab publik yang sudah terbuka memperbarui tanpa refresh');

  // 5. Hapus: toast sukses muncul lagi.
  await admin.goto(`${base}/admin/berita`);
  await admin.getByRole('button', { name: `Hapus ${title}` }).click();
  await admin.getByRole('dialog').waitFor();
  await admin.getByRole('dialog').getByRole('button', { name: 'Hapus' }).click();

  const deleteToast = admin.locator('.toast-success');
  await deleteToast.waitFor({ timeout: 20000 });
  assert(/Berhasil dihapus/i.test(await deleteToast.first().innerText()));
  checks.push('toast sukses muncul setelah menghapus');

  // 6. Tab publik ikut menghilangkan berita saat kembali dilihat.
  await publicPage.getByRole('link', { name: title, exact: true }).waitFor({ state: 'detached', timeout: 25000 });
  checks.push('tab publik ikut menghapus berita tanpa refresh');

  // 7. Error juga memakai toast, bukan hanya sukses.
  //    Memakai judul berisi spasi saja: nilai itu lolos atribut `required`
  //    (karena tidak kosong), tetapi ditolak server sebagai kosong. Kalau
  //    memakai string kosong, validasi HTML bawaan browser menahan submit
  //    sebelum handler dipanggil, sehingga toast tidak pernah muncul.
  await admin.goto(`${base}/admin/berita`);
  await admin.getByRole('button', { name: /Tambah berita/i }).click();
  await admin.getByLabel('Judul berita').fill('   ');
  await admin.getByLabel('Tanggal berita').fill('2026-11-29');
  await admin.getByLabel('Kategori', { exact: true }).fill('Informasi');
  await admin.getByLabel('Ringkasan').fill('Memicu validasi server dengan judul berisi spasi.');
  await admin.getByLabel('Isi berita').fill('Isi uji.');
  await admin.getByRole('button', { name: /Simpan & terbitkan/i }).click();
  const errorToast = admin.locator('.toast-error');
  await errorToast.waitFor({ timeout: 20000 });
  checks.push('kegagalan validasi muncul sebagai toast error');
} catch (cause) {
  failure = cause;
  await mkdir('docs/screenshots', { recursive: true });
  await admin.screenshot({ path: 'docs/screenshots/toast-failure.png', fullPage: true }).catch(() => {});
} finally {
  const remaining = await cleanup().catch(error => [String(error)]);
  if (remaining.length) {
    console.warn(`PERINGATAN: data uji gagal dibersihkan: ${remaining.join(', ')}`);
    if (!failure) failure = new Error(`data uji tidak bersih: ${remaining.join(', ')}`);
  }
  await browser.close();
}

await mkdir('docs', { recursive: true });
await writeFile('docs/toast-results.json', JSON.stringify({
  base,
  checkedAt: new Date().toISOString(),
  checks,
  error: failure ? String(failure.message ?? failure) : null
}, null, 2));

if (failure) {
  console.error('GAGAL:', failure.message ?? failure);
  process.exit(1);
}

console.log(`PASS: ${checks.length} toast and revalidation checks.`);
for (const c of checks) console.log(`  - ${c}`);
