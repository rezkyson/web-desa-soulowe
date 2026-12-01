<script lang="ts">
  import { onMount } from 'svelte';
  import { MapPin, ArrowUpRight } from '@lucide/svelte';
  import { village } from '$lib/content/desa';

  // CSS Leaflet sengaja TIDAK diimpor di sini.
  //
  // Sebelumnya `import 'leaflet/dist/leaflet.css'` membuat sekitar 15 KB CSS
  // peta ikut ke SEMUA halaman yang memakai komponen ini — termasuk beranda dan
  // halaman kontak, padahal peta berada jauh di bawah dan baru dimuat saat
  // terlihat. Sekarang CSS dimuat bersama Leaflet itu sendiri, di dalam
  // `import()` yang sama, sehingga tidak ada biaya untuk pengunjung yang tidak
  // pernah menggulir sampai ke peta.

  let mapElement = $state<HTMLDivElement>();
  let mapStatus = $state<'loading' | 'ready' | 'error'>('loading');
  let failedTiles = $state(false);

  onMount(() => {
    let dispose: (() => void) | undefined;
    let cancelled = false;
    if (!village.mapVerified || !village.mapCoordinates || !mapElement) return;

    // Peta baru dimuat ketika benar-benar terlihat. Sebelumnya 12 tile
    // langsung diunduh meski peta berada jauh di bawah halaman, dan itu
    // pemborosan data yang tidak terlihat siapa pun.
    const target = mapElement;
    let started = false;

    const start = () => {
      if (started) return;
      started = true;
      // CSS dan kode peta dimuat bersama, hanya saat peta mendekati layar.
      Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]).then(([L]) => {
        if (cancelled || !target) return;
        const coordinates = village.mapCoordinates!;
        const map = L.map(target, { scrollWheelZoom: false }).setView(coordinates, 17);
        // Register cleanup immediately, including if later initialization fails.
        const resize = new ResizeObserver(() => map.invalidateSize({ pan: false }));
        resize.observe(target);
        dispose = () => { resize.disconnect(); map.remove(); };
        const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        });
        tiles.on('tileerror', () => { if (!cancelled) failedTiles = true; });
        tiles.on('tileload', () => { if (!cancelled) failedTiles = false; });
        tiles.addTo(map);
        const pin = L.divIcon({
          className: 'office-map-pin',
          html: '<span aria-hidden="true"></span>',
          iconSize: [30, 38], iconAnchor: [15, 38], popupAnchor: [0, -38]
        });
        const popup = document.createElement('div');
        const name = document.createElement('strong');
        name.textContent = 'Kantor Desa Soulowe';
        const address = document.createElement('p');
        address.textContent = village.address;
        popup.append(name, address);
        L.marker(coordinates, { icon: pin, title: 'Kantor Desa Soulowe', alt: 'Pin Kantor Desa Soulowe', keyboard: true })
          .addTo(map).bindPopup(popup).openPopup();
        mapStatus = 'ready';
      }).catch(() => { if (!cancelled) { dispose?.(); dispose = undefined; mapStatus = 'error'; } });
    };

    // Dipicu saat peta mendekati layar. `rootMargin` memberi jarak 300px,
    // supaya peta sudah siap sebelum pengunjung mencapainya.
    let observer: IntersectionObserver | undefined;
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          observer?.disconnect();
          start();
        }
      }, { rootMargin: '300px' });
      observer.observe(target);
    } else {
      // Peramban lama tanpa IntersectionObserver: peta langsung dimuat.
      start();
    }

    return () => { cancelled = true; observer?.disconnect(); dispose?.(); };
  });
</script>

{#if village.mapVerified && village.mapCoordinates}
  <div class="office-map">
    <div class="office-map-canvas">
      <div bind:this={mapElement} class="map-live" role="region" aria-label="Peta lokasi Kantor Desa Soulowe"></div>
      {#if mapStatus !== 'ready'}
        <div class="map-status" role="status"><MapPin size={26} /><span>{mapStatus === 'error' ? 'Peta belum dapat dimuat. Gunakan tautan Google Maps di bawah.' : 'Menyiapkan peta lokasi kantor…'}</span></div>
      {/if}
    </div>
    {#if failedTiles}<p class="map-tile-error" role="status">Sebagian peta belum berhasil dimuat. Periksa koneksi atau buka lokasi di Google Maps.</p>{/if}
    <div class="office-map-footer"><div><strong>Kantor Desa Soulowe</strong><small>{village.address}</small></div><a href={village.mapsUrl} target="_blank" rel="noreferrer">Buka Google Maps <ArrowUpRight size={16} /></a></div>
    <noscript><p class="map-tile-error">Aktifkan JavaScript untuk peta interaktif, atau gunakan tautan Google Maps di atas.</p></noscript>
  </div>
{:else}
  <div class="map-fallback"><MapPin size={34} strokeWidth={1.5} /><span class="eyebrow">Lokasi kantor desa</span><h3>Temui kami di Soulowe.</h3><p>{village.address}<br />Kecamatan Sigi Kota, Kabupaten Sigi</p><a class="button secondary" href={village.mapsUrl} target="_blank" rel="noreferrer">Buka di Google Maps <ArrowUpRight size={17} /></a><small>Pin kantor menunggu verifikasi. Tautan membuka pencarian alamat, bukan koordinat pasti.</small></div>
{/if}
