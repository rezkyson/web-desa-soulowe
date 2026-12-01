import type { LayoutServerLoad } from './$types';
import { setPublicCache } from '$lib/server/cache';
import { getSettings, getContact } from '$lib/server/public-data';

/**
 * Data yang dibutuhkan seluruh halaman publik: logo dan nomor layanan.
 *
 * Ditaruh di layout supaya header, footer, dan halaman tidak memuat ulang
 * data yang sama. Kalau salah satu gagal, seluruh situs publik menampilkan
 * halaman error, bukan header tanpa logo.
 *
 * Di-cache 60 detik di CDN. Logo dan nomor layanan hampir tidak pernah
 * berubah, jadi memukul database pada setiap request hanya menambah waktu
 * tunggu tanpa manfaat.
 */
export const load: LayoutServerLoad = async ({ setHeaders }) => {
  setPublicCache({ setHeaders });

  const [settings, contact] = await Promise.all([getSettings(), getContact()]);
  return { settings, contact };
};
