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

### 4. Kartu perangkat memotong wajah (dampak tinggi)

**Gejala.** Foto portrait tampil sebagai kotak 175px dengan hanya dahi dan
rambut yang terlihat; wajahnya berada di luar kotak.

**Penyebab.** `.official-avatar` hanya mengisi bagian atas kartu, dan
`object-position: top` memotong foto dari atas.

**Perbaikan.** Foto mengisi seluruh kartu dengan rasio 4:5, teks diletakkan di
atas gradien gelap di bawah. Ditambah pengatur titik fokus di panel admin
(`FocusPoint.svelte`): operator memilih sendiri bagian foto yang tampil, dengan
pratinjau berasio sama seperti kartu sebenarnya. Titik fokus disimpan per media
(kolom `focus_x`/`focus_y`), bukan per konten, karena satu foto bisa dipakai di
beberapa tempat dengan rasio berbeda.

**Verifikasi.** `scripts/official-card-check.mjs`: foto 299×375 mengisi kartu
301×377, teks di y=274, tidak keluar batas.

### 5 dan 6. Foto tidak tampil di panel admin (dampak tinggi)

**Gejala.** Foto perangkat yang sudah ada tidak muncul saat Edit dibuka, dan
tombol tetap menawarkan "Pilih foto". Foto pendukung berita tidak muncul sama
sekali, sehingga tidak bisa dihapus atau diubah.

**Penyebab.** Setiap modul menyimpan foto di kolom berbeda, tetapi formulir
hanya membaca satu nama kolom:

| Modul | Foto utama | Foto pendukung | Dibaca formulir |
|---|---|---|---|
| Perangkat / BPD | `photo` | — | `cover` (salah) |
| Berita | `cover` | `images` | `photos` (salah) |
| Album | `cover` | `photos` | `photos` (benar) |

**Dampak tersembunyi.** Karena `syncPhotos` juga membaca sumber yang salah,
daftar foto yang perlu dihapus selalu kosong. Menghapus foto pendukung di panel
tidak berpengaruh apa pun: data tetap ada dan halaman publik tetap
menampilkannya. Operator melihat panel kosong dan mengira fotonya sudah hilang.

**Perbaikan.** Membaca kedua kemungkinan (`item.cover ?? item.photo`,
`item.photos ?? item.images`), termasuk di `syncPhotos`. Kolom jumlah foto
ditambahkan di tabel agar terlihat tanpa membuka formulir.

**Verifikasi.** `scripts/admin-photo-check.mjs` (4 pemeriksaan) dan
`scripts/admin-news-photos-check.mjs`, yang membandingkan jumlah foto di tabel
dengan jumlah di formulir.

### 7. Foto ponsel masuk apa adanya (dampak sedang)

**Gejala.** Foto 5 MB berukuran 4000px tersimpan tanpa dikecilkan, sehingga
beranda bisa berbobot belasan megabyte di jaringan desa.

**Perbaikan.** `sharp` mengecilkan ke maksimum 1600px sisi terpanjang, kualitas
82, orientasi EXIF dirapikan, dan metadata GPS dibuang. PNG bergaris tetap PNG;
PNG berfoto diubah ke JPEG.

**Verifikasi.** `scripts/image-quality-check.mjs`: foto 4032×3024 1736 KB
menjadi 1600×1200 203 KB (88% lebih kecil).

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
memberi manfaat.

**Keputusan pengguna: Opsi A.** Server mengecilkan gambar otomatis sebelum
disimpan (lihat bug 7). Batas unggah tetap 5 MB, dan hasil simpanan dibatasi
1600px sehingga beranda tetap ringan walaupun operator mengunggah foto kamera
ponsel.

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
6. **Registrasi publik** di Supabase harus dipastikan nonaktif.
7. **Berita uji** berjudul "sonsons" (`jhfgdshfshf`) masih ada di database.
   Hapus sebelum publikasi kalau itu bukan konten sungguhan.

Ukuran gambar sudah diputuskan (Opsi A) dan dikerjakan.
