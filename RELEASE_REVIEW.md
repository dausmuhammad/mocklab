# Review tampilan dan kesiapan deploy

Tanggal: 1 November 2026. Cakupan: halaman login, dashboard, proyek, endpoint, editor scenario/validasi body, playground, request log, dan pengaturan proyek. Pemeriksaan menggunakan data QA sementara, tanpa mengganti proyek pengguna.

## Perbaikan

| Temuan | Perubahan |
| --- | --- |
| Label login menyebut LDAP meskipun belum aktif | Diganti keterangan akun administrator; login lokal dipertahankan. Dependensi LDAP yang tidak dipakai dihapus. |
| Slogan dan teks promosi berulang | Teks login dipersingkat; promosi sidebar dan slogan footer dihapus; deskripsi halaman dibuat fungsional. |
| Pencarian terlalu lebar dan mendorong filter ke baris baru | Lebar pencarian desktop dibatasi; mobile tetap memakai satu baris penuh. |
| Pagination proyek tampil meskipun hanya satu halaman | Kontrol hanya ditampilkan jika dibutuhkan. |
| Pilihan tema hilang setelah refresh | Tema disimpan pada browser, dengan fallback jika storage tidak tersedia. |
| Header proyek dapat tidak sesuai saat membuka editor langsung | Project switcher diselaraskan dengan proyek endpoint. |
| Form playground memakai layout horizontal pada mobile | Label dan input diatur vertikal; padding panel dipertahankan; textarea mendapat label aksesibilitas. |
| Teks kecil dan kepadatan navigasi | Beberapa ukuran teks diperbesar, email profil dipotong bila panjang, sidebar dapat digulir pada layar pendek, dan preferensi reduced motion dihormati. |
| Error jaringan/response non-JSON sulit dipahami | Ditampilkan pesan singkat yang dapat ditindaklanjuti. |
| Paket deployment belum tersedia | Ditambahkan Dockerfile multi-stage, image migration, Compose produksi, contoh konfigurasi HTTPS/reverse proxy, dan panduan rilis/rollback. |
| Konfigurasi produksi berpotensi kosong atau memakai placeholder | Startup menolak secret tidak layak dan URL yang tidak sesuai. |
| Pemeriksaan Origin berpotensi membandingkan domain publik dengan alamat proxy internal | Produksi memakai origin kanonis dari AUTH_URL; unit test dan tes integrasi produksi disediakan. |
| Belum ada pemeriksaan kesiapan database | GET `/api/health` mengembalikan 200/503 tanpa detail koneksi atau credential. |

## Pemeriksaan

- Lint tanpa error atau warning.
- 12 tes unit lulus, termasuk konfigurasi produksi dan origin reverse proxy.
- 16 hasil tes integrasi lulus pada aplikasi dev dan pada container produksi (15 subtes + tes induk).
- Build Linux standalone melalui Docker berhasil. Runtime berjalan sebagai user `node` (non-root).
- Image migration dijalankan pada database aktif: tidak ada migration tertunda; tidak ada reset/seed otomatis.
- Health check produksi mengembalikan 200; header keamanan diterima; startup dengan secret pendek ditolak.
- Konfigurasi Compose utama dan override PostgreSQL bersama lolos pemeriksaan sintaks.
- Login, navigasi, response 204 tanpa body, formulir proyek, API key, editor, mobile, dark mode setelah refresh, dan lebar halaman diperiksa melalui browser.
- Audit paket runtime: nol temuan. Audit alat pengembangan masih memiliki 16 temuan sedang pada rantai ESLint/minimatch; tidak diterapkan perubahan paksa yang merusak kompatibilitas.
- Image final: pemeriksaan filesystem memastikan `.env` tidak ikut dikemas; 33 berkas JS/CSS browser tidak mengandung nilai secret server. Proses runtime memakai UID 1000. Panel JSON mobile memiliki padding 18 px dan lebar input 305 px pada viewport 390 px; body valid/invalid tetap menghasilkan 201/422.

Image lokal disimpan dengan tag `mocklab-studio:review` dan `mocklab-studio-migrate:review`, tanpa push ke registry. Container QA port 3001 dihentikan setelah pemeriksaan; aplikasi dev port 3000 dan database pengguna dipertahankan. Screenshot menggunakan akun/data QA yang dibersihkan setelah review.

## Pemeriksaan ulang setelah fitur pilihan scenario

- Lint, 15 tes unit, 18 hasil tes integrasi (17 subtes + tes induk), dan build produksi Windows lulus.
- Schema Prisma valid; kedua migration sudah diterapkan pada PostgreSQL `localhost:5432`. Tidak ada reset atau seed ulang.
- Audit dependensi runtime: nol temuan.
- Header request Playground dikirim melalui satu objek Headers, termasuk pada contoh cURL. Header duplikat dengan kapitalisasi berbeda ditolak sebelum request dikirim.
- Tombol **Uji di playground** dari editor membawa ID endpoint agar endpoint yang sedang diedit langsung terpilih.
- Semua tabel panduan menjadi kartu per baris pada mobile, dengan label kolom pada setiap nilai. Desktop tetap memakai tabel.
- Dashboard, endpoint proyek, daftar seluruh endpoint, dan request log memakai komponen daftar responsif bersama: kartu pada lebar ≤850 px, tabel pada desktop. Pagination lokal endpoint dan pagination server log tetap dipertahankan.
- Kartu mobile proyek, daftar data, dan panduan memakai disclosure native: ringkasan terlihat saat tertutup, detail/aksi dibuka dengan klik atau keyboard. Form mobile memakai satu kolom, toolbar grid, field/aksi dengan tinggi minimum konsisten; aturan desktop dipertahankan.
- Browser QA: login, editor → Playground POST yang benar, alamat valid 201, body kosong 422, scenario lain 500, metadata log sesuai, dan footer drawer mobile tanpa overflow. Tidak ditemukan warning/error pada console selama alur ini.
- Tes tambahan memastikan scenario eksplisit bekerja tanpa default dan tidak dapat mengaktifkan endpoint/proyek nonaktif.
- Pemeriksaan Docker/Linux pada bagian sebelumnya adalah hasil review sebelumnya; image tidak dibangun ulang pada pemeriksaan ini. Data QA sementara dibersihkan setelah pengujian.

## Persyaratan sebelum rilis ke server tujuan

1. Domain/DNS dan sertifikat HTTPS tersedia.
2. `.env.production` diisi credential produksi, AUTH_SECRET baru, dan AUTH_URL yang sesuai domain.
3. PostgreSQL dapat dijangkau dari container, backup terjadwal tersedia, dan proses restore sudah disepakati.
4. Reverse proxy dipasang dan dikonfigurasi dengan batas request, timeout, dan rate limit login/mock. Contoh Nginx belum diterapkan ke server nyata; jalankan `nginx -t` pada server dengan sertifikat aslinya.
5. Migration dijalankan sebagai langkah rilis, lalu smoke test melalui domain publik dilakukan.

Status: **paket siap untuk pengujian staging; belum dipublikasikan ke domain/server tujuan**. LDAP, pembagian akses tim, dan response dinamis tetap di luar fitur aktif.

Panduan operasional tersedia di [DEPLOYMENT.md](DEPLOYMENT.md). Konfigurasi rate limit mengikuti [dokumentasi resmi Nginx](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html); petunjuk Next.js mengacu pada dokumentasi self-hosting dan output yang dibundel dengan versi terpasang.
