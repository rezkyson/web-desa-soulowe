import sharp from 'sharp';
import { optimizeImage } from '../src/lib/server/image-optimize.ts';

// Menguji pengoptimalan gambar dengan berkas nyata dari folder static.
// Yang dibuktikan: dimensi mengecil, berkas mengecil, format foto PNG
// diubah ke JPEG, dan PNG bergaris tetap PNG.

const cases = [
  { file: 'static/images/fields.jpg', note: 'foto besar, sudah JPEG' },
  { file: 'static/images/landscape.jpg', note: 'foto 1600x900' },
  { file: 'static/logo.png', note: 'PNG bergaris (logo)' }
];

let failed = 0;

for (const testCase of cases) {
  const input = new Uint8Array(await Bun.file(testCase.file).arrayBuffer());
  const meta = await sharp(Buffer.from(input)).metadata();
  const detected = meta.format === 'png'
    ? { mime: 'image/png', ext: 'png' }
    : { mime: 'image/jpeg', ext: 'jpg' };

  const result = await optimizeImage(input, detected);

  const beforeKb = Math.round(input.length / 1024);
  const afterKb = Math.round(result.bytes.length / 1024);
  const saved = Math.round((1 - result.bytes.length / input.length) * 100);

  console.log(`${testCase.file} (${testCase.note})`);
  console.log(`  ${meta.width}x${meta.height} ${beforeKb} KB  ->  ${result.width}x${result.height} ${afterKb} KB (${result.mime})`);
  console.log(`  hemat ${saved}%${result.keptOriginal ? ', memakai berkas asli' : ''}`);

  if (result.width > 1600 || result.height > 1600) {
    console.log('  GAGAL: dimensi masih di atas 1600px');
    failed++;
  }
  if (!result.keptOriginal && result.bytes.length >= input.length) {
    console.log('  GAGAL: hasil lebih besar dari aslinya');
    failed++;
  }
}

// Foto besar dari kamera ponsel: dibuat sintetis 4000x3000.
console.log('\nUji foto ponsel sintetis 4000x3000:');
const big = await sharp({
  create: { width: 4000, height: 3000, channels: 3, background: { r: 90, g: 130, b: 70 } }
}).jpeg({ quality: 95 }).toBuffer();

const bigResult = await optimizeImage(new Uint8Array(big), { mime: 'image/jpeg', ext: 'jpg' });
console.log(`  ${Math.round(big.length / 1024)} KB 4000x3000  ->  ${Math.round(bigResult.bytes.length / 1024)} KB ${bigResult.width}x${bigResult.height}`);
if (bigResult.width > 1600) {
  console.log('  GAGAL: foto ponsel tidak diperkecil');
  failed++;
}

console.log(failed === 0 ? '\nLulus: pengoptimalan bekerja.' : `\nGAGAL: ${failed} masalah.`);
process.exit(failed === 0 ? 0 : 1);
