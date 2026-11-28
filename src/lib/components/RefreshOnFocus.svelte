<script lang="ts">
  import { onMount } from 'svelte';
  import { invalidateAll } from '$app/navigation';
  import { publicDataStale } from '$lib/public-freshness';

  /**
   * Menyegarkan data halaman publik saat datanya mungkin sudah basi.
   *
   * Kenapa begini, bukan header invalidasi: SvelteKit tidak punya mekanisme
   * "segarkan semua tab" dari sebuah respons API. Sudah diperiksa langsung di
   * kode sumber versi 2.70.4 — header `x-sveltekit-invalidate-all` tidak
   * dibaca di mana pun. `invalidateAll()` hanya berlaku di tab tempat ia
   * dipanggil.
   *
   * Dua pemicu, keduanya murah:
   *   1. Tab kembali dilihat (operator pindah dari panel ke website).
   *   2. Ada penanda bahwa konten berubah, ditulis tab admin ke localStorage.
   *
   * Penanda localStorage juga membuat perilaku ini bisa diuji tanpa bergantung
   * pada event tab, yang tidak terpicu di browser headless.
   */
  const MIN_INTERVAL = 1500;
  let lastRefresh = 0;

  function refresh() {
    const now = Date.now();
    if (now - lastRefresh < MIN_INTERVAL) return;
    lastRefresh = now;
    // Hanya load function yang dijalankan ulang: posisi scroll dan state
    // komponen tetap, jadi pembaca tidak terlempar ke atas halaman.
    invalidateAll()
      .then(() => publicDataStale.clear())
      .catch(() => {
        // Kegagalan di sini tidak boleh merusak halaman yang sedang dibaca.
      });
  }

  onMount(() => {
    // Kalau sudah ada penanda basi saat halaman dimuat, segarkan sekali.
    if (publicDataStale.isStale()) refresh();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };

    // `pageshow` menangani kembali dari cache back/forward, di mana data bisa
    // jauh lebih tua daripada yang terlihat.
    const onPageShow = () => refresh();

    // Tab admin menulis penanda ini setelah menyimpan. Tab publik mendengarnya
    // lewat event `storage`, yang hanya terkirim ke tab lain di origin sama.
    const onStorage = (event: StorageEvent) => {
      if (event.key === publicDataStale.key) refresh();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('storage', onStorage);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('storage', onStorage);
    };
  });
</script>
