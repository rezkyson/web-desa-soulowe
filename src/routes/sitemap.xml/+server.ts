import type { RequestHandler } from './$types';
import { getNews, getAlbums } from '$lib/server/public-data';

/**
 * Sitemap dinamis.
 *
 * Dibuat saat request, bukan file statis, karena berita dan album bertambah
 * lewat panel admin. Sitemap statis akan basi setiap kali operator menerbitkan
 * konten baru, dan itu tidak terlihat sampai mesin pencari mengeluh.
 *
 * Route admin sengaja tidak dimasukkan: halaman itu bukan konten publik dan
 * sudah diblokir di robots.txt.
 *
 * Kalau database gagal, sitemap tetap dikirim berisi halaman statis saja,
 * dengan status 200. Membalas 500 akan membuat seluruh sitemap dianggap rusak
 * hanya karena satu tabel bermasalah.
 */
const STATIC_PAGES = [
  { path: '/', priority: '1.0', changefreq: 'weekly' },
  { path: '/profil', priority: '0.9', changefreq: 'monthly' },
  { path: '/pemerintahan', priority: '0.8', changefreq: 'monthly' },
  { path: '/data', priority: '0.8', changefreq: 'monthly' },
  { path: '/keuangan', priority: '0.8', changefreq: 'monthly' },
  { path: '/berita', priority: '0.9', changefreq: 'weekly' },
  { path: '/galeri', priority: '0.8', changefreq: 'weekly' },
  { path: '/layanan', priority: '0.6', changefreq: 'yearly' },
  { path: '/kontak', priority: '0.6', changefreq: 'yearly' }
];

/** XML hanya punya lima entitas; karakter lain harus di-escape atau ditolak. */
function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const GET: RequestHandler = async ({ url, setHeaders }) => {
  const origin = url.origin;
  const entries: string[] = [];

  for (const page of STATIC_PAGES) {
    entries.push(
      `<url><loc>${escapeXml(origin + page.path)}</loc>` +
      `<changefreq>${page.changefreq}</changefreq>` +
      `<priority>${page.priority}</priority></url>`
    );
  }

  try {
    const [news, albums] = await Promise.all([getNews(100), getAlbums()]);

    for (const item of news) {
      entries.push(
        `<url><loc>${escapeXml(`${origin}/berita/${item.slug}`)}</loc>` +
        `<lastmod>${escapeXml(item.published_on)}</lastmod>` +
        '<changefreq>monthly</changefreq><priority>0.7</priority></url>'
      );
    }

    for (const album of albums) {
      entries.push(
        `<url><loc>${escapeXml(`${origin}/galeri/${album.slug}`)}</loc>` +
        `<lastmod>${escapeXml(album.event_date)}</lastmod>` +
        '<changefreq>monthly</changefreq><priority>0.6</priority></url>'
      );
    }
  } catch (cause) {
    // Dicatat supaya kegagalan tidak hilang, tetapi sitemap tetap terkirim.
    console.error('[sitemap] gagal memuat konten dinamis', cause);
  }

  const body =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    entries.join('\n') +
    '\n</urlset>\n';

  setHeaders({
    'content-type': 'application/xml; charset=utf-8',
    // Satu menit di CDN: perubahan operator muncul cepat tanpa membebani
    // database pada setiap permintaan crawler.
    'cache-control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300'
  });

  return new Response(body);
};

export const prerender = false;
