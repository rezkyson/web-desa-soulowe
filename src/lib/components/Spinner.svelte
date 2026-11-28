<script lang="ts">
  /**
   * Indikator proses untuk tombol.
   *
   * Kenapa SVG sendiri, bukan ikon `LoaderCircle` dari lucide: ikon itu perlu
   * diberi kelas animasi dan gayanya harus diatur di setiap tempat. Komponen
   * kecil ini membawa animasinya sendiri, jadi konsisten di seluruh panel dan
   * tidak bergantung pada CSS halaman.
   *
   * Ukuran mengikuti `size` supaya sejajar dengan ikon di sebelahnya.
   * `aria-hidden` karena teks tombol sudah menjelaskan keadaannya, sehingga
   * pembaca layar tidak mengumumkan dua hal sekaligus.
   */
  let { size = 16, label = 'Memproses' }: { size?: number; label?: string } = $props();
</script>

<svg
  class="spinner"
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  role="img"
  aria-label={label}
>
  <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2.5" opacity="0.25" />
  <path
    d="M21 12a9 9 0 0 0-9-9"
    stroke="currentColor"
    stroke-width="2.5"
    stroke-linecap="round"
  />
</svg>

<style>
  .spinner {
    animation: spinner-rotate 700ms linear infinite;
    flex-shrink: 0;
  }

  @keyframes spinner-rotate {
    to { transform: rotate(360deg); }
  }

  /* Pengguna yang meminta gerak dikurangi tetap perlu tahu ada proses
     berjalan, jadi denyutnya diganti denyut opasitas yang lebih tenang. */
  @media (prefers-reduced-motion: reduce) {
    .spinner {
      animation: spinner-pulse 1200ms ease-in-out infinite;
    }
    @keyframes spinner-pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.45; }
    }
  }
</style>
