<script lang="ts">
  import { Move, RotateCcw } from '@lucide/svelte';

  /**
   * Pengatur titik fokus foto.
   *
   * Masalah yang diselesaikan: foto portrait dipaksa masuk kotak kartu yang
   * lebih lebar, sehingga hanya bagian atas yang terlihat dan wajah terpotong.
   * Operator perlu menentukan sendiri bagian foto mana yang ditampilkan.
   *
   * Cara kerjanya: pratinjau memakai rasio kartu yang sebenarnya, sehingga
   * yang terlihat di sini sama dengan yang dilihat pengunjung. Klik atau seret
   * untuk memilih titik fokus; nilainya dikirim sebagai `object-position`
   * persen, yang dipahami peramban tanpa perhitungan tambahan.
   *
   * Pratinjau memakai `<button>` karena memang bisa ditekan dan digeser.
   * Dengan begitu fokus papan ketik, pembaca layar, dan tombol Enter/Space
   * bekerja tanpa perlu `role` buatan.
   */
  let {
    src,
    alt = 'Pratinjau foto',
    focusX = $bindable(50),
    focusY = $bindable(50),
    /** Rasio kotak tampil. Kartu perangkat 4:5, foto Kepala Desa 1:1. */
    aspect = '4 / 5',
    onchange
  }: {
    src: string;
    alt?: string;
    focusX?: number;
    focusY?: number;
    aspect?: string;
    onchange?: (x: number, y: number) => void;
  } = $props();

  let frame = $state<HTMLButtonElement>();
  let dragging = $state(false);

  function clamp(value: number) {
    return Math.min(100, Math.max(0, Math.round(value)));
  }

  function setFromEvent(event: PointerEvent) {
    const element = frame;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    focusX = clamp(((event.clientX - rect.left) / rect.width) * 100);
    focusY = clamp(((event.clientY - rect.top) / rect.height) * 100);
    onchange?.(focusX, focusY);
  }

  function onPointerDown(event: PointerEvent) {
    dragging = true;
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    setFromEvent(event);
  }

  function onPointerMove(event: PointerEvent) {
    if (!dragging) return;
    setFromEvent(event);
  }

  function onPointerUp(event: PointerEvent) {
    dragging = false;
    (event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
  }

  /** Panah menggeser 5%, Shift+panah 10%. */
  function onKeydown(event: KeyboardEvent) {
    const step = event.shiftKey ? 10 : 5;
    let handled = true;
    if (event.key === 'ArrowLeft') focusX = clamp(focusX - step);
    else if (event.key === 'ArrowRight') focusX = clamp(focusX + step);
    else if (event.key === 'ArrowUp') focusY = clamp(focusY - step);
    else if (event.key === 'ArrowDown') focusY = clamp(focusY + step);
    else handled = false;

    if (handled) {
      event.preventDefault();
      onchange?.(focusX, focusY);
    }
  }

  function reset() {
    focusX = 50;
    focusY = 50;
    onchange?.(focusX, focusY);
  }
</script>

<div class="focus-control">
  <button
    type="button"
    class="focus-frame"
    bind:this={frame}
    style={`aspect-ratio: ${aspect};`}
    aria-label={`Atur bagian foto yang ditampilkan. Sekarang ${Math.round(focusX)} persen horizontal, ${Math.round(focusY)} persen vertikal. Gunakan tombol panah untuk menggeser.`}
    onpointerdown={onPointerDown}
    onpointermove={onPointerMove}
    onpointerup={onPointerUp}
    onpointercancel={onPointerUp}
    onkeydown={onKeydown}
  >
    <img
      {src}
      {alt}
      style={`object-position: ${focusX}% ${focusY}%;`}
      draggable="false"
    />
    <!-- Penanda titik fokus: umpan balik langsung saat digeser. -->
    <span class="focus-marker" style={`left: ${focusX}%; top: ${focusY}%;`} aria-hidden="true"></span>
  </button>

  <div class="focus-meta">
    <p>
      <Move size={15} aria-hidden="true" />
      <span>Klik atau seret foto untuk memilih bagian yang tampil. Panah menggeser 5%, Shift+panah 10%.</span>
    </p>
    <div class="focus-actions">
      <small>{Math.round(focusX)}% &middot; {Math.round(focusY)}%</small>
      <button type="button" class="button small secondary" onclick={reset} disabled={focusX === 50 && focusY === 50}>
        <RotateCcw size={14} /> Tengah
      </button>
    </div>
  </div>
</div>

<style>
  .focus-control {
    display: flex;
    flex-direction: column;
    gap: 10px;
    /* Lebar terbatas supaya pratinjau tidak mendominasi formulir. */
    max-width: 240px;
  }

  .focus-frame {
    position: relative;
    width: 100%;
    padding: 0;
    overflow: hidden;
    border-radius: 8px;
    border: 1px solid #cfd7cc;
    background: #e9eee1;
    cursor: crosshair;
    touch-action: none;
    /* Tombol bawaan peramban punya padding dan warna; semuanya direset. */
    display: block;
  }
  .focus-frame:focus-visible {
    outline: 3px solid #b1904e;
    outline-offset: 2px;
  }
  .focus-frame img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    /* Seret tidak boleh memicu seret-gambar bawaan peramban. */
    user-select: none;
    pointer-events: none;
  }

  .focus-marker {
    position: absolute;
    width: 18px;
    height: 18px;
    margin: -9px 0 0 -9px;
    border-radius: 50%;
    border: 2px solid #fff;
    background: rgba(8, 26, 18, 0.5);
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
    pointer-events: none;
  }

  .focus-meta {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .focus-meta p {
    display: flex;
    gap: 7px;
    margin: 0;
    font-size: 0.74rem;
    line-height: 1.55;
    color: #536a54;
  }
  .focus-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .focus-actions small {
    font-variant-numeric: tabular-nums;
    color: #6b7d6f;
  }
</style>
