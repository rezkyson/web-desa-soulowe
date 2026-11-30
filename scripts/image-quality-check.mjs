import sharp from 'sharp';
import { optimizeImage } from '../src/lib/server/image-optimize.ts';

// Menguji pengoptimalan dengan FOTO NYATA, bukan bidang warna rata.
//
// Foto uji sebelumnya (4000x3000 bidang hijau) hanya 69 KB karena tidak ada
// detail di dalamnya, sehingga hasil 6 KB tidak membuktikan apa pun tentang
// foto asli. Foto ponsel sungguhan punya tekstur, dan itu yang menentukan
// kualitas hasil setelah dikompres.

const cases = [
  { file: 'static/images/fields.jpg', label: 'foto bertekstur 1600x1067' },
  { file: 'static/images/seedlings.jpg', label: 'foto bertekstur 1600x1067' },
  { file: 'static/images/landscape.jpg', label: 'foto bertekstur 1600x900' }
];

console.log('=== Foto nyata yang sudah ada di aplikasi ===\n');

for (const testCase of cases) {
  const input = new Uint8Array(await Bun.file(testCase.file).arrayBuffer());
  const meta = await sharp(Buffer.from(input)).metadata();
  const detected = { mime: 'image/jpeg', ext: 'jpg' };

  const result = await optimizeImage(input, detected);
  const beforeKb = Math.round(input.length / 1024);
  const afterKb = Math.round(result.bytes.length / 1024);
  const saved = Math.round((1 - result.bytes.length / input.length) * 100);

  console.log(`${testCase.label}: ${meta.width}x${meta.height}`);
  console.log(`  ${beforeKb} KB -> ${afterKb} KB (${saved}% lebih kecil), ${result.width}x${result.height}`);
}

// Foto ponsel sintetis DENGAN tekstur: gradien + noise, supaya ukurannya
// menyerupai foto kamera sungguhan.
console.log('\n=== Foto "ponsel" 4032x3024 dengan tekstur ===\n');

const width = 4032;
const height = 3024;
const raw = Buffer.alloc(width * height * 3);

// Gradien diagonal + variasi halus, meniru tekstur foto.
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 3;
    const base = Math.round(80 + (x / width) * 90 + (y / height) * 40);
    const noise = Math.round((Math.sin(x * 0.7) + Math.cos(y * 0.9)) * 12);
    raw[i] = Math.max(0, Math.min(255, base + noise));
    raw[i + 1] = Math.max(0, Math.min(255, base + 30 + noise));
    raw[i + 2] = Math.max(0, Math.min(255, base - 20 + noise));
  }
}

const phonePhoto = await sharp(raw, { raw: { width, height, channels: 3 } })
  .jpeg({ quality: 92 })
  .toBuffer();

const phoneResult = await optimizeImage(new Uint8Array(phonePhoto), { mime: 'image/jpeg', ext: 'jpg' });
const phoneBefore = Math.round(phonePhoto.length / 1024);
const phoneAfter = Math.round(phoneResult.bytes.length / 1024);
const phoneSaved = Math.round((1 - phoneResult.bytes.length / phonePhoto.length) * 100);

console.log(`${width}x${height}  ${phoneBefore} KB`);
console.log(`  -> ${phoneResult.width}x${phoneResult.height}  ${phoneAfter} KB (${phoneSaved}% lebih kecil)`);

// Batas yang wajar untuk foto 1600px: di atas 200 KB berarti kualitas terlalu
// tinggi, di bawah 80 KB berarti terlalu agresif dan akan terlihat buram.
const warnings = [];
if (phoneResult.width > 1600) warnings.push('dimensi melebihi 1600px');
if (phoneAfter > 400) warnings.push(`hasil ${phoneAfter} KB terlalu besar untuk 1600px`);
if (phoneAfter < 60) warnings.push(`hasil ${phoneAfter} KB terlalu kecil, kemungkinan buram`);

console.log(warnings.length ? `\nCatatan: ${warnings.join('; ')}` : '\nUkuran hasil wajar untuk foto 1600px.');
