import type { RequestEvent } from '@sveltejs/kit';

/**
 * Header cache untuk halaman publik.
 *
 * Kenapa perlu: tanpa `Cache-Control`, setiap kunjungan memukul database.
 * Halaman profil, statistik, dan keuangan berubah paling sering beberapa kali
 * sebulan, jadi menyegarkan data setiap request adalah pemborosan.
 *
 * Angka yang dipilih:
 *   s-maxage=60        CDN Vercel menyimpan 60 detik. Perubahan operator
 *                      muncul paling lambat satu menit kemudian.
 *   stale-while-revalidate=300
 *                      Setelah 60 detik, CDN menyajikan versi lama sambil
 *                      memperbarui di belakang. Pengunjung tidak pernah
 *                      menunggu database.
 *   max-age=0          Browser selalu meminta ulang ke CDN, sehingga tidak ada
 *                      salinan lama yang bertahan di perangkat pengunjung.
 *
 * PENTING: SvelteKit melempar error bila header yang sama diset dua kali.
 * Karena itu fungsi ini HANYA dipanggil di layout publik, satu kali per
 * request. Halaman tidak memanggilnya lagi — layout sudah mencakup semua
 * halaman di bawahnya.
 *
 * Halaman detail boleh lebih lama; itu diatur lewat `cacheMaxAge` di
 * `+page.server.ts` masing-masing, yang dibaca SvelteKit sebagai satu nilai
 * bersama, bukan dua `setHeaders` terpisah.
 */
export function setPublicCache(event: Pick<RequestEvent, 'setHeaders'>) {
  event.setHeaders({
    'cache-control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300'
  });
}
