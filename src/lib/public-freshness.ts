/**
 * Penanda "data publik mungkin sudah basi", dibagi antar tab lewat localStorage.
 *
 * Kenapa perlu: SvelteKit tidak bisa menyegarkan tab lain dari sebuah respons
 * API. Tab admin yang menyimpan perubahan tidak punya cara memberi tahu tab
 * website bahwa datanya sudah usang.
 *
 * localStorage dipilih karena:
 *   - event `storage` hanya terkirim ke tab LAIN di origin yang sama, jadi
 *     tab yang menulis tidak ikut menyegarkan diri tanpa perlu
 *   - nilainya bertahan setelah reload, sehingga tab yang baru dibuka tahu
 *     bahwa ada perubahan yang belum ia lihat
 *   - tidak butuh server, WebSocket, atau polling
 *
 * Semua akses dibungkus try/catch: localStorage bisa diblokir oleh pengaturan
 * privasi peramban, dan itu tidak boleh membuat halaman gagal tampil.
 */
const KEY = 'desa-soulowe:public-data-stale';

export const publicDataStale = {
  /** Kunci mentah, dipakai untuk menyaring event `storage`. */
  key: KEY,

  /** Dipanggil tab admin setelah mutasi berhasil. */
  mark() {
    try {
      localStorage.setItem(KEY, String(Date.now()));
    } catch {
      // Diblokir peramban: halaman publik masih punya pemicu visibilitychange.
    }
  },

  /** Benar bila ada penanda yang lebih baru daripada pemuatan terakhir. */
  isStale() {
    try {
      return localStorage.getItem(KEY) !== null;
    } catch {
      return false;
    }
  },

  /** Dipanggil tab publik setelah data dimuat ulang. */
  clear() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      // Tidak berbahaya: paling buruk satu penyegaran tambahan.
    }
  }
};
