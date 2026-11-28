<script lang="ts">
  import { fly } from 'svelte/transition';
  import { CircleCheck, CircleAlert, Info, X } from '@lucide/svelte';
  import { toasts, dismissToast, pauseToast, resumeToast } from '$lib/toast';

  // Diletakkan sekali di layout admin, bukan di setiap halaman, supaya posisi
  // dan perilakunya sama di seluruh panel.
  let items = $derived($toasts);
</script>

<!--
  aria-live="polite": pembaca layar mengumumkan pesan tanpa memindahkan fokus
  dari formulir yang sedang diisi. Tombol tutup tetap bisa dijangkau Tab.
-->
<div class="toast-region" aria-live="polite" aria-atomic="false">
  {#each items as item (item.id)}
    <div
      class="toast toast-{item.kind}"
      role={item.kind === 'error' ? 'alert' : 'status'}
      transition:fly={{ y: -14, duration: 220 }}
      onmouseenter={() => pauseToast(item.id)}
      onmouseleave={() => resumeToast(item.id, item.kind)}
      onfocusin={() => pauseToast(item.id)}
      onfocusout={() => resumeToast(item.id, item.kind)}
    >
      <span class="toast-icon" aria-hidden="true">
        {#if item.kind === 'success'}<CircleCheck size={19} />
        {:else if item.kind === 'error'}<CircleAlert size={19} />
        {:else}<Info size={19} />{/if}
      </span>
      <div class="toast-copy">
        <strong>{item.title}</strong>
        {#if item.detail}<span>{item.detail}</span>{/if}
      </div>
      <button
        type="button"
        class="toast-close"
        aria-label="Tutup notifikasi"
        onclick={() => dismissToast(item.id)}
      >
        <X size={15} />
      </button>
    </div>
  {/each}
</div>

<style>
  .toast-region {
    position: fixed;
    /* Di bawah topbar admin, di atas konten. Kanan, karena tombol aksi utama
       juga di kanan, jadi mata sudah berada di sana setelah menyimpan. */
    top: 72px;
    right: 20px;
    z-index: 200;
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: min(380px, calc(100vw - 40px));
    /* Wadah tidak menghalangi klik pada halaman di belakangnya. */
    pointer-events: none;
  }

  .toast {
    pointer-events: auto;
    display: grid;
    grid-template-columns: auto 1fr auto;
    gap: 12px;
    align-items: start;
    padding: 13px 14px;
    border-radius: 8px;
    background: #ffffff;
    border: 1px solid #d7dfd4;
    box-shadow: 0 10px 30px rgba(12, 40, 28, 0.16);
    font-size: 0.84rem;
    line-height: 1.55;
  }

  .toast-icon {
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    margin-top: 1px;
  }

  .toast-success { border-left: 4px solid #4f8a5b; }
  .toast-success .toast-icon { color: #3d7a49; }

  .toast-error { border-left: 4px solid #b4453c; }
  .toast-error .toast-icon { color: #b4453c; }

  .toast-info { border-left: 4px solid #4a6f8a; }
  .toast-info .toast-icon { color: #4a6f8a; }

  .toast-copy {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }
  .toast-copy strong {
    font-weight: 650;
    color: #1d3227;
    font-size: 0.86rem;
  }
  .toast-copy span {
    color: #4c5f53;
    font-size: 0.8rem;
    /* Teks panjang dari server dibungkus, tidak melebar keluar layar. */
    overflow-wrap: anywhere;
  }

  .toast-close {
    display: grid;
    place-items: center;
    /* 32px cukup untuk mouse, dan tetap terjangkau jari di layar sentuh
       karena jarak antar toast memberi ruang. */
    width: 32px;
    height: 32px;
    margin: -4px -4px 0 0;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: #6a7d70;
  }
  .toast-close:hover { background: #eef3ec; color: #1d3227; }
  .toast-close:focus-visible { outline: 2px solid #b1904e; outline-offset: 1px; }

  @media (max-width: 640px) {
    .toast-region {
      top: auto;
      bottom: 16px;
      right: 12px;
      left: 12px;
      width: auto;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    /* Gerak masuk dilewati; toast tetap muncul dan hilang. */
    .toast { transition: none; }
  }
</style>
