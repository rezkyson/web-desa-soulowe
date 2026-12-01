<script lang="ts">
  import { onMount } from 'svelte';
  import { navigating } from '$app/state';

  /**
   * Bilah kemajuan tipis di atas halaman saat berpindah route.
   *
   * Kenapa perlu: perpindahan halaman yang memuat data butuh 100–450 ms. Tanpa
   * umpan balik, jeda itu terasa seperti halaman menggantung — keluhan "terasa
   * berat" biasanya soal persepsi ini, bukan kecepatan sebenarnya.
   *
   * Bilah ini sengaja tipis dan tidak menutupi apa pun: tujuannya memberi tanda
   * "sedang berpindah", bukan menarik perhatian. Muncul setelah 120 ms supaya
   * perpindahan yang sudah cepat tidak berkedip.
   */
  let visible = $state(false);
  let progress = $state(0);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let step: ReturnType<typeof setInterval> | undefined;

  onMount(() => {
    return () => {
      if (timer) clearTimeout(timer);
      if (step) clearInterval(step);
    };
  });

  $effect(() => {
    const isNavigating = navigating.to !== null;

    if (isNavigating) {
      // Jeda singkat sebelum tampil: perpindahan di bawah 120 ms tidak perlu
      // indikator, dan bilah yang berkedip justru terasa lebih lambat.
      timer = setTimeout(() => {
        visible = true;
        progress = 12;
        // Merangkak menuju 90%: cukup untuk terlihat bergerak tanpa berbohong
        // bahwa prosesnya hampir selesai.
        step = setInterval(() => {
          progress = Math.min(progress + (90 - progress) * 0.18, 90);
        }, 160);
      }, 120);
    } else if (visible) {
      if (timer) clearTimeout(timer);
      if (step) clearInterval(step);
      progress = 100;
      // Diberi waktu bilah mencapai ujung sebelum menghilang, supaya
      // perpindahannya terasa selesai, bukan terputus.
      timer = setTimeout(() => {
        visible = false;
        progress = 0;
      }, 220);
    }
  });
</script>

{#if visible}
  <div class="nav-progress" role="presentation" aria-hidden="true">
    <span style={`transform: scaleX(${progress / 100});`}></span>
  </div>
{/if}

<style>
  .nav-progress {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    height: 2px;
    z-index: 300;
    pointer-events: none;
    /* Latar transparan: hanya bilahnya yang terlihat. */
    background: transparent;
  }

  .nav-progress span {
    display: block;
    height: 100%;
    width: 100%;
    transform-origin: left center;
    background: #a6d17f;
    /* Hanya transform yang dianimasikan: tidak memicu tata ulang. */
    transition: transform 200ms ease-out;
  }

  @media (prefers-reduced-motion: reduce) {
    .nav-progress span { transition: none; }
  }
</style>
