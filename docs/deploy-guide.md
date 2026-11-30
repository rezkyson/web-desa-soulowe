# Deploy ke Vercel

Dokumen ini untuk dijalankan pemilik project, bukan otomatis. Deployment
menyentuh akun dan data produksi, jadi setiap langkah dikonfirmasi pemiliknya.

## Yang sudah disiapkan di kode

| Hal | Status |
|---|---|
| `@sveltejs/adapter-vercel` 5.10.3 | terpasang, sesuai SvelteKit 2.70.4 |
| Runtime fungsi | Node 22 (`nodejs22.x`), bukan Edge — `sharp` butuh Node API |
| Header keamanan | `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` |
| Cookie sesi | `secure` otomatis saat URL Supabase https, `SameSite=Lax` |
| Canonical & Open Graph | memakai `url.origin`, jadi otomatis mengikuti domain |
| Sitemap & robots | dibuat saat request, alamat menyesuaikan domain |
| Service role key | tidak dipakai di jalur pengguna; hanya ada di `.env` lokal |

## Catatan build di Windows

`bun run build` gagal di Windows dengan:

```
EPERM: operation not permitted, symlink
```

Adapter membuat symlink untuk fungsi serverless, dan Windows butuh Developer
Mode atau hak admin. **Ini tidak memengaruhi Vercel** — build di sana berjalan
di Linux. Kalau ingin build lokal berhasil, aktifkan Developer Mode
(Settings, System, For developers) atau jalankan terminal sebagai admin.

Selama belum, gunakan `bun run dev` (port 5173) untuk memeriksa aplikasi lokal.

## Langkah deploy

### 1. Pastikan kode terkirim ke GitHub

```cmd
cd /d "E:\PALU STUDIO CODE\web desa soulowe"
git status
git push origin main
```

`git status` harus bersih. Kalau ada perubahan, commit dulu.

### 2. Hubungkan repo ke Vercel

1. Buka [vercel.com/new](https://vercel.com/new)
2. Pilih **Import Git Repository**, izinkan akses ke GitHub bila diminta
3. Pilih `rezkyson/web-desa-soulowe`
4. Framework Preset: **SvelteKit** (biasanya terdeteksi otomatis)
5. Root Directory: biarkan kosong
6. **Jangan klik Deploy dulu** — isi environment variable lebih dulu

### 3. Isi environment variable

Di bagian **Environment Variables**, tambahkan untuk **Production**,
**Preview**, dan **Development**:

| Nama | Nilai | Wajib |
|---|---|---|
| `PUBLIC_SUPABASE_URL` | `https://pslgqbvvfxdmxcflcgyw.supabase.co` | ya |
| `PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_...` (dari `.env`) | ya |

`SUPABASE_SERVICE_ROLE_KEY` **tidak perlu** diisi. Aplikasi tidak memakainya
untuk melayani request pengguna, dan mengisinya hanya menambah risiko bocor.

Ambil nilainya dari file `.env` lokal Anda. Jangan tempelkan di chat, dokumen,
atau commit.

### 4. Deploy

Klik **Deploy**. Proses sekitar 2–4 menit.

Kalau build gagal, kirim pesan error dari tab **Building** — jangan kirim
seluruh log, cukup bagian `Error:`.

### 5. Verifikasi setelah deploy

Ganti `DOMAIN` dengan alamat Vercel yang diberikan (misalnya
`web-desa-soulowe.vercel.app`).

| Yang diperiksa | Cara | Harapan |
|---|---|---|
| Beranda | buka `https://DOMAIN/` | tampil, foto hero berganti sendiri |
| Halaman publik | `/profil`, `/pemerintahan`, `/data`, `/keuangan`, `/berita`, `/galeri`, `/layanan`, `/kontak` | semua 200 |
| Detail berita | klik salah satu berita | halaman terbuka |
| Slug salah | `https://DOMAIN/berita/tidak-ada` | halaman 404 |
| Sitemap | `https://DOMAIN/sitemap.xml` | berisi berita dan album, **tanpa** `/admin` |
| Robots | `https://DOMAIN/robots.txt` | memblokir `/admin`, sitemap absolut |
| Login | `/admin/login` | bisa masuk dengan akun operator |
| Route admin tanpa sesi | buka `/admin` di jendela privat | dialihkan ke login |
| Simpan berita | tambah berita uji, simpan | muncul di halaman publik |
| Hapus berita uji | hapus lewat modal konfirmasi | hilang dari publik |
| Unggah foto | unggah satu foto | tersimpan, tampil, ukuran mengecil |
| Cookie | periksa di DevTools, Application, Cookies | ada tanda `Secure` |

### 6. Setelah semua lolos

1. Bersihkan data uji lewat panel admin (berita "sonsons", foto percobaan)
2. Ganti nomor WhatsApp dummy dengan nomor resmi desa
3. Ganti foto ilustrasi dengan dokumentasi asli
4. Ganti sambutan Kepala Desa dengan teks resmi
5. Pastikan registrasi publik di Supabase **nonaktif**
6. Beli domain, lalu hubungkan di Vercel (Settings, Domains)

## Kalau ada yang gagal

| Gejala | Kemungkinan penyebab |
|---|---|
| Build gagal: `sharp` tidak ditemukan | Runtime masih Edge. Pastikan `runtime: 'nodejs22.x'` |
| Halaman 500 semua | Environment variable belum diisi di Vercel |
| Login berhasil tapi sesi hilang | Cookie `secure` tidak terkirim; pastikan mengakses lewat https |
| Gambar tidak tampil | Bucket `media` belum publik, atau RLS Storage belum benar |
| Peta kosong | Tile OpenStreetMap diblokir jaringan; fallback alamat tetap tampil |

## Rollback

Vercel menyimpan setiap deployment. Kalau versi baru bermasalah:

1. Buka project, tab **Deployments**
2. Pilih deployment terakhir yang berjalan baik
3. Klik menu titik tiga, pilih **Promote to Production**

Database tidak ikut di-rollback oleh ini. Perubahan data lewat panel admin
bersifat langsung dan tidak punya riwayat versi. Backup database perlu
dilakukan terpisah — lihat `docs/backend-setup.md`.
