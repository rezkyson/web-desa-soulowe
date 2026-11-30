import type { Handle } from '@sveltejs/kit';
import { getOperator } from '$lib/server/supabase';

/**
 * Membaca sesi operator sekali per request dan menaruhnya di locals.
 *
 * Sengaja tidak melempar error kalau Supabase belum dikonfigurasi: halaman
 * publik harus tetap bisa dibuka tanpa .env. Endpoint yang benar-benar butuh
 * data akan gagal sendiri dengan pesan yang jelas.
 */

/**
 * Header keamanan dasar.
 *
 * `frame-ancestors` dan `X-Frame-Options` mencegah halaman ini dibingkai situs
 * lain (clickjacking pada panel admin). `nosniff` mencegah peramban menebak
 * tipe berkas. `Referrer-Policy` membatasi kebocoran alamat ke situs luar.
 *
 * CSP sengaja tidak dipasang: halaman memuat peta OpenStreetMap dan tile
 * eksternal, serta gaya inline dari Svelte. CSP yang salah akan mematahkan
 * halaman, dan menyusunnya dengan benar butuh pengujian tersendiri. Ini dicatat
 * sebagai pekerjaan lanjutan, bukan dianggap selesai.
 */
const SECURITY_HEADERS = {
  'x-frame-options': 'SAMEORIGIN',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'geolocation=(), microphone=(), camera=()'
};

export const handle: Handle = async ({ event, resolve }) => {
  try {
    event.locals.operator = await getOperator(event.cookies);
  } catch {
    event.locals.operator = null;
  }

  const response = await resolve(event);

  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    // Tidak menimpa header yang sudah diset lebih spesifik oleh route.
    if (!response.headers.has(name)) response.headers.set(name, value);
  }

  return response;
};
