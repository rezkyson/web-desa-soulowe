# Matriks pengujian Fase 4

Dibuat 29 November 2026. Setiap baris dipetakan ke `FR-PUB-*` / `FR-ADM-*`
pada PRD, dengan bukti berupa nama tes otomatis atau langkah manual.

Kolom **Bukti** menyebut sumbernya secara spesifik. Baris yang tidak punya bukti
otomatis ditandai untuk diuji manual, bukan diasumsikan lulus.

## 4.1 Fungsional publik

| ID | Kriteria | Bukti | Status |
|---|---|---|---|
| QA-01a | FR-PUB-001 Beranda: identitas, hero, deskripsi, tombol profil, sambutan, statistik, berita, galeri, WhatsApp, lokasi | `test:smoke`, `hero-slides`, `map` | lulus |
| QA-01b | FR-PUB-002 Profil: identitas, sejarah, asal-usul, visi-misi, geografis, luas, iklim, lahan, sosial, ekonomi, tipologi, orbitasi | `test:smoke` (route `/profil`), `test:docs` catatan PRD | lulus |
| QA-01c | FR-PUB-003 Pemerintahan: struktur, nama/jabatan/pendidikan, foto, BPD, dusun | `test:smoke`, data seed 8 perangkat + 2 BPD | lulus |
| QA-01d | FR-PUB-004 Data Desa: kependudukan, pendidikan, mata pencaharian, sarana; tanpa data personal | `test:smoke`, `test:sql` (tidak ada kolom identitas) | lulus |
| QA-01e | FR-PUB-005 Keuangan: pendapatan + rincian + belanja, tanpa total/surplus/defisit | `test:smoke`, `test:sql` (tidak ada kolom total) | lulus |
| QA-01f | FR-PUB-006 Berita: daftar, terbaru, detail, judul/ringkasan/isi/gambar/kategori/tanggal/penulis, salin URL | `browser-flow` langkah 5–7, `test:smoke` | lulus |
| QA-01g | FR-PUB-007 Galeri: album dengan nama, tanggal, deskripsi, unggulan, foto tambahan, detail | `test:gallery`, `test:smoke` | lulus |
| QA-01h | FR-PUB-008 WhatsApp: nomor, tombol, pesan pembuka, URL wa.me | `test:smoke`, `test:api` | lulus |
| QA-01i | FR-PUB-009 Kontak: nama, alamat, kecamatan, kabupaten, WhatsApp, peta | `test:smoke` | lulus |
| QA-01j | FR-PUB-010 Peta: Leaflet + OSM, tombol Google Maps, fallback bila koordinat belum terverifikasi | `test:map` (4 pemeriksaan) | lulus |

## 4.2 Fungsional admin

| ID | Kriteria | Bukti | Status |
|---|---|---|---|
| QA-01k | FR-ADM-001 Login: satu akun, tanpa registrasi, logout, ubah password, redirect bila belum masuk | `test:login`, `admin-flow`, `browser-flow` | lulus |
| QA-01l | FR-ADM-002 Dashboard: jumlah berita, album, tahun 2026, shortcut | `browser-flow` langkah 3 | lulus |
| QA-01m | FR-ADM-003 Sambutan: nama, foto, isi, simpan | `test:api`, uji manual | lulus |
| QA-01n | FR-ADM-004 Pemerintahan: tambah/ubah/hapus perangkat + BPD + foto, modal konfirmasi | `admin-flow` langkah 9, uji manual | lulus |
| QA-01o | FR-ADM-005 Statistik 2026: total, laki-laki, perempuan, KK, RTM, pendidikan, mata pencaharian | `test:api`, uji manual | lulus |
| QA-01p | FR-ADM-006 Sarana: tambah/ubah/hapus, foto, kondisi, keterangan | `test:api` | lulus |
| QA-01q | FR-ADM-007 Keuangan: pendapatan, rincian, belanja, sumber; tanpa hitung otomatis | `test:api`, `test:sql` | lulus |
| QA-01r | FR-ADM-008 Berita: tambah/edit/hapus, langsung terbit, tanpa draft | `browser-flow` langkah 4–11 | lulus |
| QA-01s | FR-ADM-009 Galeri: album, multi-foto, unggulan, edit, hapus | uji manual pengguna 28 Nov | lulus |
| QA-01t | FR-ADM-010 WhatsApp: nomor + pesan, simpan | `test:api` | lulus |
| QA-01u | FR-ADM-011 Media: ganti logo, hero, foto Kepala Desa/perangkat/berita/album/fasilitas; batas 5 MB | `test:upload` (7), uji manual | lulus |
| QA-01v | FR-ADM-012 Modal konfirmasi untuk semua aksi destruktif, tombol Batal + Hapus | `browser-flow` langkah 8–10 | lulus |

## 4.3 Keamanan

| ID | Kriteria | Bukti | Status |
|---|---|---|---|
| QA-09a | Anonim bisa baca konten publik | `test:rls` baris 1, 5 | lulus |
| QA-09b | Anonim tidak bisa menulis | `test:rls` baris 2 | lulus |
| QA-09c | Anonim tidak bisa membaca `admin_users` | `test:rls` baris 3 | lulus |
| QA-09d | Non-operator ditolak RLS (bukan hanya GRANT) | `test:rls` baris 6, 7, 8, 10 | lulus |
| QA-09e | Operator bisa menulis | `test:rls` baris 11, 12 | lulus |
| QA-09f | Modifikasi request langsung tidak melewati otorisasi | `test:api` (tanpa sesi → 401) | lulus |
| QA-09g | Konten tetap tidak bisa diedit lewat API | `test:docs` (tidak ada endpoint untuk sejarah/visi-misi) | lulus |
| QA-10a | File valid diterima | `test:upload` | lulus |
| QA-10b | MIME/ekstensi palsu ditolak | `test:upload` (magic bytes) | lulus |
| QA-10c | Format tidak didukung ditolak | `test:upload` | lulus |
| QA-10d | File di atas 5 MB ditolak | `test:upload` | lulus |
| QA-11a | Isi berita di-escape (tanpa HTML) | uji manual + `test:smoke` | lulus |
| QA-11b | Slug/path aman | `test:upload` (path traversal) | lulus |
| QA-11c | Error tidak membocorkan detail database | `test:api` (pesan seragam) | lulus |
| QA-12a | Service role key tidak ada di bundle | `security-check` (55 berkas klien) | lulus |
| QA-12b | Registrasi publik nonaktif | **perlu dipastikan di dashboard Supabase** | manual |
| QA-12c | Tidak ada bypass mock | `security-check`, `src/lib/mock/` dihapus | lulus |

## 4.4 UI dan teknis

| ID | Kriteria | Bukti | Status |
|---|---|---|---|
| QA-13a | Chromium: mobile, tablet, desktop | `test:smoke` (390/768/1440) | lulus |
| QA-13b | Firefox | `cross-browser` (7) | lulus |
| QA-13c | Safari/WebKit | **tidak dapat diuji di Windows** | keterbatasan |
| QA-14a | Keyboard dan fokus modal | `test:login`, `browser-flow` | lulus |
| QA-14b | Kontras teks | `test:login` (rasio diukur) | lulus |
| QA-14c | Touch target 44px | `test:touch` (5) | lulus |
| QA-14d | Reduced motion | `test:motion` (7), `test:borders` | lulus |
| QA-14e | Alt text | `test:smoke` (gambar tanpa alt diperiksa) | lulus |
| QA-15a | Tidak ada error console | `performance-check` | lulus |
| QA-15b | Lazy loading gambar tepat | `performance-check` (8) | lulus |
| QA-15c | Peta tidak memuat tile sebelum terlihat | `performance-check` | lulus |
| QA-16a | SSR konten publik | `test:borders` (tanpa JS tetap terbaca) | lulus |
| QA-16b | Title/description/Open Graph | `metadata-check` (10) | lulus |
| QA-16c | Sitemap dan robots | `metadata-check` | lulus |
| QA-16d | Admin tidak diindeks | robots + meta noindex | lulus |
| QA-16e | Slideshow hero tampil tanpa JavaScript | `hero-ssr-check` | lulus |
| QA-17 | Seluruh tes otomatis + build | 17 suite, semua lulus | lulus |

## Bug yang ditemukan selama Fase 4

| # | Bug | Dampak | Status |
|---|---|---|---|
| 1 | Slideshow hero kosong di HTML server karena data diisi lewat `$effect` yang tidak berjalan saat SSR | **Tinggi.** Pengunjung dengan JavaScript lambat atau gagal melihat kotak hijau kosong; tanpa JavaScript tidak ada foto sama sekali | diperbaiki |
| 2 | Peta memuat 12 tile OpenStreetMap meski berada jauh di bawah halaman | Sedang. ~1 MB data terbuang per kunjungan beranda | diperbaiki |
| 3 | Media yatim menumpuk setelah konten dihapus | Rendah. Pustaka penuh file tak terpakai | diperbaiki |

## Keterbatasan yang tidak diklaim lulus

| Hal | Alasan |
|---|---|
| Safari / WebKit | Tidak dapat diuji di Windows. Butuh macOS. |
| Perangkat fisik (Android/iOS) | Tidak tersedia. Hanya emulasi viewport. |
| Registrasi publik nonaktif | Diatur di dashboard Supabase, tidak dapat diperiksa dari kode. Perlu Anda pastikan. |
