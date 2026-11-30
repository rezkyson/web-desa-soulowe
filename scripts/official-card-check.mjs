import { chromium } from '@playwright/test';

// Memeriksa tampilan kartu perangkat setelah foto dibuat mengisi seluruh kartu.
// Diukur dari kotak yang sebenarnya dirender, bukan dari CSS yang ditulis:
// yang penting foto memenuhi kartu dan teks tidak bertumpuk di luar batas.

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';
const browser = await chromium.launch({ channel: 'chromium', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

await page.goto(base + '/pemerintahan', { waitUntil: 'networkidle' });

const cards = page.locator('.official-card.has-photo');
const count = await cards.count();
console.log(`kartu dengan foto: ${count}`);

if (count === 0) {
  console.log('\nCATATAN: belum ada perangkat dengan foto. Unggah satu lewat admin lalu jalankan lagi.');
  await browser.close();
  process.exit(0);
}

const first = cards.first();
const box = await first.boundingBox();
const image = first.locator('img');
const imageBox = await image.boundingBox();
const textBox = await first.locator('.official-card-text').boundingBox();

console.log(`\nkartu   : ${Math.round(box.width)} x ${Math.round(box.height)}  (rasio ${(box.width / box.height).toFixed(2)})`);
console.log(`foto    : ${Math.round(imageBox.width)} x ${Math.round(imageBox.height)}`);
console.log(`teks    : y ${Math.round(textBox.y - box.y)} dari atas kartu, tinggi ${Math.round(textBox.height)}`);

const problems = [];
if (Math.abs(imageBox.width - box.width) > 2) problems.push('foto tidak selebar kartu');
if (Math.abs(imageBox.height - box.height) > 2) problems.push('foto tidak setinggi kartu');
if (textBox.y + textBox.height > box.y + box.height + 2) problems.push('teks keluar dari kartu');
if (textBox.y < box.y + box.height * 0.4) problems.push('teks terlalu tinggi, menutupi wajah');

const objectPosition = await image.evaluate(el => getComputedStyle(el).objectPosition);
const objectFit = await image.evaluate(el => getComputedStyle(el).objectFit);
console.log(`object-fit: ${objectFit}, object-position: ${objectPosition}`);

if (objectFit !== 'cover') problems.push(`object-fit ${objectFit}, seharusnya cover`);

// Kontras teks terhadap gradien: warna teks harus terang.
const color = await first.locator('.official-card-text h3').evaluate(el => getComputedStyle(el).color);
console.log(`warna nama: ${color}`);

await page.screenshot({ path: 'docs/screenshots/official-card.png', clip: box });
// Tangkapan kedua: seluruh bagian pemerintahan, supaya kartu terlihat dalam
// konteksnya bersama kartu lain.
await page.locator('.official-grid').screenshot({ path: 'docs/screenshots/official-grid.png' });

if (problems.length) {
  console.log(`\nMASALAH: ${problems.join('; ')}`);
  await browser.close();
  process.exit(1);
}

console.log('\nLulus: foto memenuhi kartu, teks di bagian bawah, tidak keluar batas.');
await browser.close();
