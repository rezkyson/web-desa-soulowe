# Hasil integrasi frontend dan backend (Fase 3)

Diuji 29 November 2026 dengan akun operator sungguhan dan database produksi.

## Yang diuji dan hasilnya

`scripts/browser-flow.mjs` — 14 pemeriksaan lewat browser sungguhan, bukan
memanggil API langsung. Tujuannya membuktikan formulirnya yang tersambung,
bukan hanya endpoint-nya.

| No | Pemeriksaan | Hasil |
|---|---|---|
| 1 | Route admin tanpa sesi dialihkan ke login | lulus |
| 2 | Login lewat formulir sampai dashboard | lulus |
| 3 | Dashboard menampilkan angka dari database | lulus (3 berita) |
| 4 | Berita dibuat lewat formulir muncul di tabel admin | lulus |
| 5 | Berita baru langsung terlihat di halaman publik | lulus |
| 6 | Halaman detail berita terbuka | lulus |
| 7 | Edit judul: URL lama tetap bekerja, judul baru tampil | lulus |
| 8 | Hapus memunculkan modal konfirmasi | lulus |
| 9 | Klik Batal: data tetap ada | lulus |
| 10 | Klik Hapus: data benar-benar hilang | lulus |
| 11 | Berita terhapus hilang dari halaman publik | lulus |
| 12 | Logout kembali ke halaman login | lulus |
| 13 | Setelah logout, route admin tertutup lagi | lulus |
| 14 | Tidak ada error JavaScript di browser | lulus |

`scripts/admin-flow.mjs` — 13 pemeriksaan lewat API langsung, termasuk validasi
yang tidak bisa dipicu lewat UI: judul kosong (422), format tanggal salah,
dan foto unggulan dari album lain yang ditolak trigger database.

`scripts/toast-check.mjs` — 8 pemeriksaan untuk notifikasi dan penyegaran
halaman publik.

| No | Pemeriksaan | Hasil |
|---|---|---|
| 1 | Halaman publik dibuka lebih dulu, sebelum ada perubahan | lulus |
| 2 | Toast sukses muncul setelah menyimpan | lulus |
| 3 | Toast melayang di atas halaman, tidak menggeser isi | lulus |
| 4 | Toast bisa ditutup manual | lulus |
| 5 | Tab publik yang sudah terbuka memperbarui tanpa refresh | lulus |
| 6 | Toast sukses muncul setelah menghapus | lulus |
| 7 | Tab publik ikut menghapus berita tanpa refresh | lulus |
| 8 | Kegagalan validasi muncul sebagai toast error | lulus |

## Bagaimana halaman publik ikut memperbarui

SvelteKit tidak punya mekanisme menyegarkan tab lain dari sebuah respons API.
`invalidateAll()` hanya berlaku di tab tempat ia dipanggil, dan header
`x-sveltekit-invalidate-all` tidak dibaca oleh SvelteKit (diperiksa langsung di
kode sumber versi 2.70.4). Pendekatan berbasis header itu sempat dicoba dan
dibuang karena tidak akan pernah bekerja.

Yang dipakai: tab admin menulis penanda ke `localStorage` setelah setiap
perubahan berhasil. Event `storage` hanya terkirim ke tab **lain** di origin
yang sama, jadi tab website memuat ulang datanya sendiri. Ditambah pemicu kedua
`visibilitychange` untuk kasus tab ditinggal lama.

Tidak ada WebSocket dan tidak ada polling: tidak ada beban server saat tab
tidak dilihat, dan tidak ada cache yang perlu dibersihkan manual.

| No | Pemeriksaan | Hasil |
|---|---|---|
| 1 | Halaman publik dibuka lebih dulu, sebelum ada perubahan | lulus |
| 2 | Toast sukses muncul setelah menyimpan | lulus |
| 3 | Toast melayang di atas halaman, tidak menggeser isi | lulus |
| 4 | Toast bisa ditutup manual | lulus |
| 5 | Tab publik yang sudah terbuka memperbarui tanpa refresh | lulus |
| 6 | Toast sukses muncul setelah menghapus | lulus |
| 7 | Tab publik ikut menghapus berita tanpa refresh | lulus |
| 8 | Kegagalan validasi muncul sebagai toast error | lulus |

## Bagaimana halaman publik ikut memperbarui

SvelteKit tidak punya mekanisme menyegarkan tab lain dari sebuah respons API.
`invalidateAll()` hanya berlaku di tab tempat ia dipanggil, dan header
`x-sveltekit-invalidate-all` tidak dibaca oleh SvelteKit (diperiksa langsung di
kode sumber versi 2.70.4). Pendekatan berbasis header itu sempat dicoba dan
dibuang karena tidak akan pernah bekerja.

Yang dipakai: tab admin menulis penanda ke `localStorage` setelah setiap
perubahan berhasil. Event `storage` hanya terkirim ke tab **lain** di origin
yang sama, jadi tab website memuat ulang datanya sendiri. Ditambah pemicu kedua
`visibilitychange` untuk kasus tab ditinggal lama.

Tidak ada WebSocket dan tidak ada polling: tidak ada beban server saat tab
tidak dilihat, dan tidak ada cache yang perlu dibersihkan manual.

## Modul yang terhubung

| Modul | Baca | Tulis |
|---|---|---|
| Beranda | ya | – |
| Profil, geografis, iklim, tipologi | konten tetap di kode | tidak dapat diedit (sesuai PRD) |
| Pemerintahan (perangkat + BPD) | ya | ya, termasuk foto |
| Data statistik 2026 | ya | ya, kosong berbeda dari nol |
| Sarana & prasarana | ya | ya |
| Keuangan 2026 | ya | ya, tanpa total/surplus/defisit |
| Berita + foto utama + foto pendukung | ya | ya, langsung terbit |
| Galeri (album + multi-foto + unggulan) | ya | ya |
| WhatsApp layanan | ya | ya, nomor dinormalkan ke format 62 |
| Sambutan Kepala Desa | ya | ya, termasuk foto |
| Media (logo, hero, pustaka) | ya | unggah, pilih, ganti |
| Akun operator | sesi | ganti password dengan verifikasi password lama |

## Bukti pendukung

- **Sitemap dinamis** `/sitemap.xml`: 9 halaman statis + 3 berita + 2 album,
  tanpa `/admin`.
- **robots.txt dinamis**: memblokir `/admin` dan `/api/`, alamat sitemap
  menyesuaikan domain otomatis.
- **404 sungguhan**: slug berita/album yang tidak ada membalas status 404,
  bukan halaman 200 berisi pesan "tidak ditemukan".
- **Gambar**: 14 gambar diperiksa, semuanya termuat (tidak ada kotak rusak).
- **Type-check**: 0 error, 0 warning.
- **Build produksi**: lulus.

## Mock sudah dihapus

`src/lib/mock/` dan `src/lib/types.ts` dihapus seluruhnya. Tidak ada lagi jalur
data contoh yang bisa diam-diam dipakai. Kalau backend gagal, halaman
menampilkan error atau keadaan kosong yang jujur, bukan data karangan.

## Kendala yang ditemukan dan diperbaiki

1. **Logo gagal dimuat di seluruh halaman.** Seed menandai `images/logo.png`
   sebagai bukan media contoh, sehingga aplikasi mencarinya di Storage padahal
   berkasnya ada di `static/`. Diperbaiki lewat `supabase/fix-dummy-media.sql`
   dan seed dikoreksi.
2. **Data uji tertinggal di database.** Skrip uji lama logout sebelum
   membersihkan, sehingga semua penghapusan ditolak 401 tanpa ketahuan, dan
   skrip tetap melaporkan "test data removed". Urutan dibalik, hasil
   penghapusan sekarang diperiksa, dan pembersihan otomatis ditambahkan ke
   `browser-flow.mjs`.
3. **Kredensial dari cmd.exe.** `set VAR=nilai` menyertakan spasi sebelum `&`
   ke dalam nilai, sehingga login ditolak padahal password benar. Skrip
   sekarang membersihkan spasi dan tanda kutip berlebih, lalu memberi tahu.

## Catatan penting untuk pengguna

- Panel admin masih menampilkan penanda "Konten contoh" pada data seed. Itu
  berasal dari kolom `is_dummy`, dan akan hilang setelah operator mengganti
  data contoh dengan data resmi.
- Nomor WhatsApp masih dummy. Tautan `wa.me` mengarah ke nomor contoh sampai
  operator mengisi nomor resmi.
- Foto berita dan galeri masih ilustrasi Unsplash.
- Nama desa "Soulowe" (website) dan "Soulove" (dokumen) belum dikonfirmasi.
