# Laporan Fase 4 — Testing

Diuji 29 November 2026. Acuan: `prd.md` bagian 8–9 (FR-PUB-001…010,
FR-ADM-001…012) dan `TASK.md` bagian 7 (QA-01…21).

Matriks lengkap per kriteria: `docs/qa-matrix.md`.

## Ringkasan hasil

| Kelompok | Jumlah | Hasil |
|---|---|---|
| Tes otomatis | 17 suite | semua lulus |
| Type-check | 1 | 0 error, 0 warning |
| Build produksi | 1 | lulus |
| Bug ditemukan | 3 | semua diperbaiki |
| Bug kritis terbuka | 0 | — |

## Tes otomatis yang dijalankan

| Suite | Cakupan | Hasil |
|---|---|---|
| `test:smoke` | 21 pemeriksaan frontend + tangkapan layar | lulus |
| `test:login` | 9 pemeriksaan halaman login, kontras diukur | lulus |
| `test:api` | 11 kontrak API | lulus |
| `test:upload` | 7 aturan unggah (magic bytes, batas ukuran) | lulus |
| `test:sql` | 11 pemeriksaan struktur migration | lulus |
| `test:docs` | 50 endpoint cocok dengan dokumentasi | lulus |
| `test:rls` | 9 pemeriksaan akses anonim | lulus |
| `test:motion` | 7 pemeriksaan animasi | lulus |
| `test:borders` | 9 pemeriksaan kartu dan reduced motion | lulus |
| `test:map` | 4 pemeriksaan peta | lulus |
| `test:menu` | 13 pemeriksaan menu mobile | lulus |
| `test:gallery` | 4 pemeriksaan grid galeri | lulus |
| `test:touch` | 5 pemeriksaan target sentuh 44px | lulus |
| `browser-flow` | 14 pemeriksaan alur admin lewat browser | lulus |
| `toast-check` | 8 pemeriksaan toast dan penyegaran | lulus |
| `metadata-check` | 10 pemeriksaan SEO dan pengindeksan | lulus |
| `cross-browser` | 7 pemeriksaan di Firefox | lulus |
| `performance-check` | 8 pemeriksaan performa dan lazy loading | lulus |
| `security-check` | kebocoran kunci dan sisa mock | lulus |
| `hero-ssr-check` | slideshow hero tampil tanpa JavaScript | lulus |

## Bug yang ditemukan dan diperbaiki

### 1. Slideshow hero kosong di HTML server (dampak tinggi)

**Gejala.** Empat slide tersedia di data, tetapi HTML dari server berisi wadah
slideshow yang kosong. Gambar baru muncul setelah JavaScript berjalan.

**Penyebab.** `HeroSlides.svelte` mengisi daftar slide lewat `$effect`:

```js
let order = $state<Slide[]>([]);
$effect(() => { if (!order.length) order = slides; });
```

`$effect` tidak berjalan saat SSR. Akibatnya server mengirim markup kosong.

**Dampak nyata.** Pengunjung dengan koneksi lambat melihat kotak hijau kosong
selama JavaScript dimuat. Pengunjung dengan JavaScript mati atau gagal tidak
pernah melihat foto sama sekali. Mesin pencari juga tidak melihat gambar hero.

**Perbaikan.** Daftar diisi langsung dari props dengan `untrack`, lalu diacak
di klien lewat `onMount` seperti sebelumnya.

**Verifikasi.** `scripts/hero-ssr-check.mjs` membaca HTML mentah tanpa
JavaScript dan memastikan 4 gambar ada, dengan slide pertama `eager` dan
sisanya `lazy`.

### 2. Peta memuat tile sebelum terlihat (dampak sedang)

**Gejala.** Beranda mengunduh 12 tile OpenStreetMap meski peta berada jauh di
bawah halaman.

**Penyebab.** `Location.svelte` menginisialisasi Leaflet di `onMount` tanpa
memeriksa apakah peta sudah terlihat.

**Perbaikan.** Inisialisasi ditunda sampai `IntersectionObserver` melaporkan
peta mendekati layar (`rootMargin: 300px`). Peramban tanpa
`IntersectionObserver` tetap memuat peta langsung.

**Verifikasi.** `performance-check` memastikan tidak ada permintaan tile
sebelum peta terlihat.

### 3. Media yatim menumpuk (dampak rendah)

**Gejala.** Setelah konten dihapus, berkas medianya tetap di pustaka.

**Perbaikan.** Menghapus berita, album, foto, atau mengganti foto kini
menghapus berkas yang tidak lagi dipakai konten mana pun. Foto yang masih
dipakai konten lain tidak disentuh. Ditambah tombol "Bersihkan foto tidak
terpakai" di halaman Media.

**Verifikasi.** Media yatim turun dari 7 menjadi 0 setelah tombol dipakai.

## Temuan yang tidak diperbaiki (bukan bug)

### Ukuran gambar bawaan aplikasi

Beranda mengunduh 1,68 MB gambar. Penyebabnya berkas ilustrasi bawaan:

| Berkas | Dimensi | Ukuran |
|---|---|---|
| `fields.jpg` | 1600×1067 | 501 KB |
| `seedlings.jpg` | 1600×1067 | 490 KB |
| `landscape.jpg` | 1600×900 | 273 KB |
| `field.jpg` | 1600×1067 | 159 KB |
| `logo.png` | 362×540 | 130 KB |

Gambar ini akan diganti foto asli desa, jadi mengompresnya sekarang tidak
memberi manfaat. Namun saat operator mengunggah foto asli, **foto 5 MB dari
kamera ponsel akan membuat halaman jauh lebih berat.** Ini perlu diputuskan
sebelum publikasi:

- **Opsi A:** batas unggah tetap 5 MB, dan server membuat versi kecil otomatis.
  Butuh pemrosesan gambar di server (menambah dependensi).
- **Opsi B:** turunkan batas unggah menjadi 1 MB dan minta operator mengecilkan
  foto sebelum mengunggah. Sederhana, tetapi menambah pekerjaan operator.
- **Opsi C:** biarkan, dan terima halaman yang berat.

### `logo.png` diunduh dua kali

`/logo.png` (favicon) dan `/images/logo.png` (logo konten) adalah berkas
terpisah dengan isi sama. Dampaknya 130 KB terbuang. Bisa dirapikan dengan
satu berkas dan satu rujukan, tetapi bukan prioritas.

## Keterbatasan pengujian

| Hal | Alasan | Dampak |
|---|---|---|
| Safari / WebKit | Tidak dapat dijalankan di Windows; butuh macOS | Belum terbukti. Berisiko rendah karena kode memakai API standar. |
| Perangkat fisik | Tidak tersedia; hanya emulasi viewport | Perilaku sentuh nyata belum terbukti. |
| Registrasi publik nonaktif | Diatur di dashboard Supabase | **Perlu Anda pastikan sendiri.** |
| Uji beban | Di luar lingkup MVP | Situs desa, lalu lintas rendah. |

## Yang perlu keputusan Anda sebelum publikasi

Ini bukan bug, melainkan data dan konfigurasi yang menunggu diisi:

1. **Nomor WhatsApp** masih `6281234567890` (dummy). Harus diganti nomor resmi.
2. **Foto** masih ilustrasi Unsplash, bukan dokumentasi desa.
3. **Sambutan Kepala Desa** masih teks contoh bertanda "sementara".
4. **Statistik dan keuangan** sudah dari dokumen, tetapi perlu Anda cocokkan
   ulang sebelum tayang.
5. **Nama desa**: "Soulowe" (website) vs "Soulove" (dokumen) belum dipastikan.
6. **Ukuran gambar**: pilih opsi A, B, atau C di atas.
7. **Registrasi publik** di Supabase harus dipastikan nonaktif.
