import sharp from 'sharp';
import type { OutputInfo } from 'sharp';

/**
 * Mengoptimalkan gambar sebelum disimpan.
 *
 * Kenapa perlu: operator mengunggah foto langsung dari ponsel, yang bisa 4–5 MB
 * dan berukuran 4000px. Tanpa pengecilan, satu halaman beranda bisa berbobot
 * belasan megabyte dan lambat dibuka di jaringan desa.
 *
 * Aturan yang dipegang:
 *   - dimensi maksimum 1600px sisi terpanjang, cukup untuk layar retina pada
 *     lebar tata letak 1240px
 *   - kualitas 82: pada ukuran ini mata tidak membedakan, tetapi berkasnya
 *     jauh lebih kecil
 *   - format dipertahankan, kecuali PNG yang difoto (lihat di bawah)
 *   - orientasi EXIF dirapikan, supaya foto ponsel tidak tampil miring
 *   - metadata lokasi (GPS) dibuang: itu data pribadi yang tidak perlu tayang
 *
 * Kalau gambar sudah kecil, hasilnya bisa lebih besar dari aslinya. Dalam
 * kasus itu berkas asli dipakai, dan fungsi memberi tahu pemanggil.
 */

const MAX_DIMENSION = 1600;
const QUALITY = 82;

export interface OptimizedImage {
  bytes: Buffer;
  mime: string;
  ext: string;
  width: number;
  height: number;
  /** Benar bila hasil olahan lebih besar dari berkas asli. */
  keptOriginal: boolean;
}

export async function optimizeImage(
  input: Uint8Array,
  detected: { mime: string; ext: string }
): Promise<OptimizedImage> {
  const pipeline = sharp(input, { failOn: 'none' })
    // Memutar sesuai EXIF lalu membuang orientasinya, supaya foto ponsel tidak
    // tampil miring di peramban yang mengabaikan EXIF.
    .rotate()
    .resize({
      width: MAX_DIMENSION,
      height: MAX_DIMENSION,
      fit: 'inside',
      withoutEnlargement: true
    });

  let output: { data: Buffer; info: OutputInfo };
  let mime = detected.mime;
  let ext = detected.ext;

  if (detected.mime === 'image/png') {
    // PNG cocok untuk logo dan gambar bergaris. Untuk foto, PNG bisa berkali
    // lipat lebih besar daripada JPEG, jadi foto disimpan sebagai JPEG.
    const stats = await sharp(input, { failOn: 'none' }).stats();
    const isPhotographic = stats.channels.length >= 3 && stats.entropy > 6;

    if (isPhotographic) {
      output = await pipeline.jpeg({ quality: QUALITY, mozjpeg: true }).toBuffer({ resolveWithObject: true });
      mime = 'image/jpeg';
      ext = 'jpg';
    } else {
      output = await pipeline.png({ compressionLevel: 9, palette: true }).toBuffer({ resolveWithObject: true });
    }
  } else if (detected.mime === 'image/webp') {
    output = await pipeline.webp({ quality: QUALITY }).toBuffer({ resolveWithObject: true });
  } else {
    output = await pipeline.jpeg({ quality: QUALITY, mozjpeg: true }).toBuffer({ resolveWithObject: true });
  }

  // Kalau hasil olahan justru lebih besar, berkas asli yang dipakai. Ini bisa
  // terjadi pada gambar yang sudah kecil dan sudah dioptimalkan.
  if (output.data.length >= input.length) {
    const meta = await sharp(input, { failOn: 'none' }).metadata();
    return {
      bytes: Buffer.from(input),
      mime: detected.mime,
      ext: detected.ext,
      width: meta.width ?? 0,
      height: meta.height ?? 0,
      keptOriginal: true
    };
  }

  return {
    bytes: output.data,
    mime,
    ext,
    width: output.info.width,
    height: output.info.height,
    keptOriginal: false
  };
}
