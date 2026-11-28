import type { RequestHandler } from './$types';

/**
 * robots.txt dinamis.
 *
 * Sitemap harus memuat alamat absolut, dan alamat itu baru diketahui saat
 * request (localhost, preview Vercel, atau domain resmi). File statis tidak
 * bisa menyesuaikan diri, jadi dibuat di sini.
 *
 * /admin diblokir untuk semua crawler. Itu lapisan tambahan: halaman admin juga
 * memasang meta noindex, dan tanpa sesi operator ia mengalihkan ke login.
 */
export const GET: RequestHandler = async ({ url, setHeaders }) => {
  const body = [
    'User-agent: *',
    'Disallow: /admin',
    'Disallow: /api/',
    '',
    `Sitemap: ${url.origin}/sitemap.xml`,
    ''
  ].join('\n');

  setHeaders({
    'content-type': 'text/plain; charset=utf-8',
    'cache-control': 'public, max-age=0, s-maxage=3600'
  });

  return new Response(body);
};

export const prerender = false;
