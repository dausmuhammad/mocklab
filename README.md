# MockLab Studio

**Branch `ldap`:** login kantor Active Directory tersedia dengan NIK/username dan password. Isi `LDAP_URL` pada `.env` sebelum login; lihat [Panduan LDAP](LDAP.md) untuk konfigurasi, migration, TLS, dan perilaku akun. Login lokal pada petunjuk lama di bawah hanya berlaku jika `AUTH_PROVIDER=local`. Default branch ini adalah `ldap`, tanpa fallback login lokal bila LDAP gagal.

Workspace mock REST API berbahasa Indonesia. Next.js App Router 16.4.3, React 19, JavaScript/JSX, Ant Design 6, CSS Modules, Auth.js/NextAuth 5 beta, PostgreSQL 17 dan Prisma 6. Versi persis tersimpan di `package-lock.json`.

Panduan penggunaan untuk developer dan System Analyst tersedia di [User Guide](USER_GUIDE.md), termasuk latihan alamat, validasi body, API key, CORS, dan troubleshooting.

Panduan yang sama dapat dibaca melalui menu **Panduan** setelah login. Halaman login menyediakan pengenalan singkat melalui **Cara kerja MockLab**. Rincian deployment internal tetap berada pada dokumentasi administrator.

Untuk menyiapkan server produksi, lihat [Panduan Deploy](DEPLOYMENT.md).

## Menjalankan secara lokal

Prasyarat: Node.js 22.12+ (diuji dengan Node 26), npm, dan Docker Desktop dengan Linux containers.

```sh
npm ci
```

Salin `.env.example` ke `.env`. Isi `AUTH_SECRET` dengan nilai acak; isi `SEED_PASSWORD` dengan password unik minimal 12 karakter. Isi `POSTGRES_PASSWORD` dengan password database lokal dan gunakan nilai yang sama pada `DATABASE_URL` (URL-encode bila memakai karakter khusus). Contoh pembuatan secret:

```sh
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Jangan commit `.env`. Jika `.env` lokal sudah dibuat selama implementasi, secret dan password awal telah dihasilkan secara acak; lihat `SEED_EMAIL` dan `SEED_PASSWORD` pada file tersebut untuk login. Tidak ada password bawaan di source code.

```sh
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Buka http://localhost:3000. Login menggunakan akun seed. Seed bersifat idempotent: tidak menimpa akun, password, proyek, atau perubahan yang sudah ada. Mengubah `SEED_PASSWORD` setelah akun terbentuk tidak mengubah password akun lama. Untuk akun tambahan pada MVP, gunakan email dan password seed baru lalu jalankan seed; tidak ada registrasi publik atau reset password UI.

Konfigurasi lokal saat ini memakai **instance PostgreSQL Docker yang sudah ada pada `localhost:5432`**, container `analyst-workspace-postgres-1`. Database dan role aplikasi bernama `mocklab`, terpisah dari database proyek lain pada instance yang sama. Password role MockLab terdapat pada `.env`; aplikasi tidak memakai akun administrator PostgreSQL. Data lama dari port 55432 telah dipindahkan, termasuk akun, proyek, endpoint, scenario, API key, log, dan riwayat migration.

Pastikan container PostgreSQL bersama tersebut berjalan sebelum membuka aplikasi. Jangan menjalankan container PostgreSQL kedua pada port 5432. Pada komputer baru yang belum mempunyai PostgreSQL, tersedia alternatif `docker compose --profile standalone up -d` dengan volume permanen `mocklab_data`. Profil ini opsional dan tidak aktif secara default agar tidak bentrok dengan instance bersama. `POSTGRES_PORT` mengatur port alternatif standalone; samakan port tersebut pada `DATABASE_URL`.

Container lama `mocklab-postgres-1` pada port 55432 dihentikan, auto-restart dinonaktifkan, dan volumenya dipertahankan sebagai cadangan sebelum pemindahan. Data aktif berikutnya tersimpan pada volume instance bersama. **Jangan menghapus volume instance bersama bila ingin mempertahankan data.** Untuk database lain, ubah `DATABASE_URL` dan jalankan migration. Compose mewajibkan password dari `.env`, tanpa password fallback di source. Mengubah variabel password pada volume yang sudah terinisialisasi tidak otomatis mengubah password role PostgreSQL; administrator perlu menyelaraskannya dengan database.

Build produksi lokal:

```sh
npm run build
npm start
```

Build dan dev menggunakan webpack karena pembuatan junction Turbopack ditolak oleh lingkungan Windows terbatas saat implementasi. Semua komponen React menggunakan `.jsx`; tidak ada source TypeScript aplikasi.

## Alur MVP

1. Buat proyek: nama, slug unik, deskripsi, status, akses publik/API key, CORS origins.
2. Buat endpoint: nama, method, path, deskripsi, status.
3. Tambahkan scenario: nama, status HTTP, headers yang diizinkan, body JSON, delay. Pilih satu scenario default.
4. Salin base URL atau buka Playground. Isi path parameters, query/headers JSON, dan body bila diperlukan; tekan **Kirim request**.
5. Buka Request Logs. Dashboard menampilkan statistik dari database untuk tujuh hari terakhir.

Proyek contoh **Customer Portal API** memiliki GET `/users`, GET `/users/:id`, POST `/users`, PATCH `/users/:id`, DELETE `/users/:id`. Scenario mencakup sukses, 404 pada path berparameter, 422 untuk POST/PATCH, dan 500. Semua data pengguna fiktif. DELETE default mengembalikan 204 tanpa body. Response selalu JSON statis; ID path tidak mengubah body contoh. Ubah scenario default di editor untuk menguji skenario lain.

## Pemanggilan di luar UI

```sh
curl -i http://localhost:3000/mock/customer-portal-api/users
curl -i http://localhost:3000/mock/customer-portal-api/users/123
curl -i -X POST http://localhost:3000/mock/customer-portal-api/users \
  -H 'Content-Type: application/json' --data '{"name":"Pengguna Fiktif"}'
```

Untuk proyek mode API key, buat/rotasi key di Pengaturan proyek dan sertakan header:

```sh
curl -i http://localhost:3000/mock/customer-portal-api/users \
  -H 'X-API-Key: <API_KEY_ANDA>'
```

Key asli hanya ditampilkan saat dibuat/dirotasi, disimpan sebagai hash SHA-256, dan key lama dicabut saat rotasi. Prefix yang disimpan bukan key lengkap. cURL dari playground menyamarkan API key. Key tidak disimpan di localStorage. Slug bukan mekanisme autentikasi. URL localhost hanya dapat dipakai oleh perangkat/jaringan yang memiliki akses ke server. Untuk integrasi lintas origin, masukkan origin frontend pada pengaturan CORS proyek, misalnya `http://localhost:5173` tanpa trailing slash. Cookie pengelolaan tidak diperlukan oleh endpoint mock.

## Aturan dan batas MVP

### Validasi request body

Pada editor endpoint non-GET, aktifkan **Validasi request body**. Tambahkan maksimal 50 aturan field tingkat atas: nama, tipe (`string`, `number`, `integer`, `boolean`, `array`, `object`), wajib/opsional, panjang string, format email, dan batas angka. Tersedia preset **Gunakan contoh alamat** untuk `label`, `alamat`, `kota`, dan `provinsi`. Nonaktifkan **Izinkan field tambahan** untuk menolak properti di luar aturan. `null` bukan nilai sah untuk field bertipe; field opsional boleh tidak disertakan. Angka/boolean tidak dikonversi dari string. Pemeriksaan array/object hanya mencakup tipe, belum struktur nested.

Aturan disimpan di PostgreSQL dan ikut tersalin saat endpoint diduplikasi. Endpoint lama tetap tanpa validasi sampai diaktifkan. Validasi GET ditolak agar GET tetap tanpa request body. Request dengan validasi aktif wajib memakai Content-Type `application/json` (atau `application/*+json`). Body JSON rusak mendapat **400**, format konten salah **415**, dan pelanggaran aturan **422** dengan `errors` per field. Body valid diteruskan ke scenario default. Error validasi tidak menampilkan nilai input, tidak menyimpan request body, dan tercatat sebagai log 422 tanpa scenario.

Pada konfigurasi lokal, tersedia contoh **POST `/mock/alamat-portal-api/alamat`**. Body valid:

```json
{"label":"Rumah","alamat":"Jl. Contoh Melati No. 12","kota":"Bandung","provinsi":"Jawa Barat"}
```

Mengirim `{}` menghasilkan 422; body valid menghasilkan 201 dari scenario default. Response tetap statis: POST ini tidak menambahkan data ke endpoint GET. Header API key tetap diperlukan bila proyek memakai mode API key.

- Akses database dan pemeriksaan kepemilikan ada di server. Semua endpoint pengelolaan memerlukan sesi. Proyek hanya dikelola pemiliknya.
- Password di-hash dengan bcrypt; sesi JWT ditandatangani/dienkripsi oleh Auth.js, usia sesi 8 jam. Auth.js menangani CSRF pada login/logout; mutation pengelolaan memeriksa Origin bila disertakan dan tidak menyediakan CORS lintas origin.
- Kombinasi project/method/pola path unik. Nama parameter dinormalisasi (`:id` dan `:userId` dianggap sama). Di antara pola yang cocok, path dengan lebih banyak segmen statis mendapat prioritas. Dua pola tumpang tindih dengan jumlah segmen statis sama ditolak sebagai ambigu. Pencocokan peka huruf besar/kecil. Gunakan path tanpa trailing slash.
- Response maksimum 256 KiB JSON; request mock maksimum 64 KiB; payload pengelolaan maksimum 320.000 byte; delay maksimum 5.000 ms. Playground memiliki timeout 15 detik dan hanya mengakses `/mock` pada origin sendiri.
- Status response 200–599. Status 204, 205, dan 304 wajib memiliki body `null`, dikirim tanpa body. JSON divalidasi di browser dan server, tersedia format JSON dan pratinjau berwarna. JSON/teks response dirender sebagai teks, tidak dieksekusi. Tidak ada `eval`, `Function`, atau proxy eksternal.
- Header response yang diizinkan: `cache-control`, `content-language`, `x-mock-scenario`, `x-request-id`, `retry-after`. Content-Type ditentukan server sebagai JSON; Set-Cookie, Authorization, header CORS, dan header lain ditolak. CORS dikelola dari origin proyek; preflight tidak memerlukan API key. API key tetap diperlukan pada request sebenarnya.
- Transaksi serializable, foreign key, indeks, constraint unik, dan versi optimistis melindungi integritas. Edit/hapus/rotasi membawa versi; perubahan yang sudah kedaluwarsa mendapat HTTP 409. Database juga memiliki partial unique index untuk memastikan satu default per endpoint. Endpoint tanpa default mengembalikan 503 yang jelas.
- Log hanya menyimpan waktu, method, **pola endpoint**, status, durasi, dan referensi scenario. Tidak menyimpan nilai path parameter, query, request/response body, cookie, Authorization, atau API key. Retensi baca tujuh hari; pembersihan fisik dilakukan ketika request baru masuk. Batas sekitar 10.000 log per proyek; pada traffic konkuren batas jumlah bisa terlewati sementara. Log pada endpoint tidak cocok menggunakan `(tidak cocok)`, tanpa path request mentah. Kegagalan penulisan log tidak merusak response mock.
- Dashboard menggunakan agregasi database, tanpa statistik/aktivitas acak. Jumlah log adalah data yang masih dalam retensi, bukan total historis selamanya. Kartu endpoint aktif membuka daftar endpoint terfilter lintas proyek.
- Light/dark mode, drawer navigasi mobile, panel editor bertumpuk, tabel scroll di dalam area tabel, quick view, pencarian, filter, pagination, feedback simpan, konfirmasi hapus, dan validasi tersedia. Pilihan tema disimpan pada browser dan tetap berlaku setelah refresh.

## Pengujian

```sh
npm run lint
npm test
npm run build
```

Jalankan server produksi (`npm start`) pada terminal lain, kemudian:

```sh
npm run test:integration
```

Tes integrasi menggunakan database pada `.env`, membuat dua akun/proyek sementara dengan penanda acak, lalu menghapus hanya data uji tersebut. Jalankan terhadap lingkungan lokal/test. `TEST_BASE_URL` dapat mengubah alamat server; Origin test harus sama dengan konfigurasi host server.

Tes meliputi otorisasi pengguna lain/tanpa sesi, path statis/parameter/ambigu, scenario default, status/body dan headers, batas ukuran/delay, pemanggilan HTTP, log tanpa query sensitif, API key dan rotasi, CORS, duplikasi, optimistic concurrency, dan logout. Bila koneksi database tidak tersedia, UI menampilkan error dan langkah konfigurasi; tidak mengganti database dengan penyimpanan palsu.

Audit dependensi saat implementasi: `npm audit --omit=dev` bersih (0 temuan). Audit seluruh dependency masih melaporkan 16 temuan tingkat sedang pada rantai alat ESLint/minimatch. Pembaruan paksa yang ditawarkan npm menurunkan versi konfigurasi Next secara tidak kompatibel, sehingga tidak diterapkan. Dependensi transitif `deepmerge-ts` di-override ke versi 8 untuk memperbaiki temuan pada tooling Prisma; generate client, migration, dan build telah diperiksa kembali.

## Struktur

- `app/(studio)/[[...view]]/page.jsx`: halaman workspace yang memerlukan sesi.
- `app/api/manage/[...parts]/route.js`: pengelolaan proyek, endpoint, scenario, dashboard, dan log.
- `app/mock/[projectSlug]/[[...path]]/route.js`: REST mock publik/API key, terpisah dari route aplikasi.
- `auth.js`, `lib/server.js`, `lib/db.js`: autentikasi, otorisasi, transaksi, dan koneksi server.
- `lib/rules.js`: validasi dan pencocokan path.
- `components/`: UI Ant Design dan CSS Modules.
- `prisma/`: schema, migration, constraint, dan seed.

Modul anggota/role, import/export, OpenAPI, scenario via query/header, template dinamis, dan statistik lanjutan belum diimplementasikan dan tidak ditampilkan sebagai fitur aktif. Sebelum publikasi produksi, siapkan HTTPS, domain/`AUTH_URL` dan secret produksi, backup database, batas traffic/rate limiting di reverse proxy, serta kebijakan akun. Tidak ada deployment publik otomatis pada tugas repository lokal ini.
