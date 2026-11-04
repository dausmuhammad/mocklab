# Deploy MockLab Studio

**Branch `ldap`:** ikuti juga [Panduan LDAP](LDAP.md). Startup default memerlukan `LDAP_URL` yang sudah diisi; pilih `AUTH_PROVIDER=local` hanya untuk login lokal. Migration identitas LDAP harus diterapkan sebelum aplikasi branch ini dijalankan.

Target: server Node.js/Docker dengan PostgreSQL dan reverse proxy HTTPS. Aplikasi membutuhkan server; static export tidak mendukung login, database, atau endpoint mock.

## Konfigurasi

Salin `.env.production.example` menjadi `.env.production` pada server. Jangan commit atau menyertakan file ini dalam image.

| Variabel       | Isi                                                                         |
| -------------- | --------------------------------------------------------------------------- |
| `DATABASE_URL` | PostgreSQL yang dapat dijangkau dari container, menggunakan role aplikasi.  |
| `AUTH_SECRET`  | Secret acak minimal 32 karakter, tetap sama saat restart dan antar-replika. |
| `AUTH_URL`     | Origin publik, misalnya `https://mocklab.example.com`, tanpa path.          |
| `APP_PORT`     | Port host untuk reverse proxy; default 3000, dibind ke 127.0.0.1.           |
| `IMAGE_TAG`    | Versi image yang akan dirilis, misalnya `1.0.0`.                            |

Startup produksi menolak secret kosong/placeholder, URL database bukan PostgreSQL, serta origin publik tanpa HTTPS. HTTP diizinkan hanya untuk pengujian localhost. Jangan memakai secret/password seed lokal pada deployment publik.

Contoh menghasilkan secret (simpan hasil langsung ke konfigurasi server):

```sh
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Di dalam container, `localhost` menunjuk container tersebut. Untuk PostgreSQL terpisah, gunakan DNS/IP database. Pengaturan pool pada contoh membatasi 10 koneksi per proses; hitung total koneksi jika menambah replika. `connect_timeout` dan `pool_timeout` pada contoh membatasi waktu tunggu koneksi.

## Build dan migration

```sh
docker compose --env-file .env.production -f compose.production.yaml build app migrate
docker compose --env-file .env.production -f compose.production.yaml --profile tools run --rm migrate
docker compose --env-file .env.production -f compose.production.yaml up -d app
```

Migration dijalankan sebagai langkah rilis terpisah, bukan oleh setiap replika aplikasi. Jangan gunakan `prisma migrate reset` atau seed otomatis pada database produksi. Seed awal hanya dilakukan secara sadar pada lingkungan baru; petunjuk akun awal ada di README. Password akun lokal tidak ikut berubah saat `.env` diubah.

Image runtime memakai standalone build Next.js dan berjalan sebagai user non-root. Image migration terpisah memuat Prisma CLI. `.dockerignore` mengecualikan secret, source cache, node_modules host, dan backup. Container tidak memuat konfigurasi LDAP karena fitur tersebut belum diaktifkan.

## Memakai PostgreSQL Docker yang sudah ada

Database lokal saat ini ada di container `analyst-workspace-postgres-1`, bukan di container aplikasi. Cari nama network-nya:

```sh
docker inspect analyst-workspace-postgres-1 --format '{{range $name, $network := .NetworkSettings.Networks}}{{$name}}{{println}}{{end}}'
```

Isi `DATABASE_NETWORK` di `.env.production` dengan nama network tersebut, lalu gunakan hostname `analyst-workspace-postgres-1` dan port **5432** di `DATABASE_URL`. Gunakan password role `mocklab` yang sudah tersedia pada konfigurasi lokal; jangan mengubah password/database proyek lain.

Untuk setiap perintah Compose di atas, tambahkan override berikut:

```sh
docker compose --env-file .env.production -f compose.production.yaml -f deploy/compose.shared-db.yaml build app migrate
docker compose --env-file .env.production -f compose.production.yaml -f deploy/compose.shared-db.yaml --profile tools run --rm migrate
docker compose --env-file .env.production -f compose.production.yaml -f deploy/compose.shared-db.yaml up -d app
```

Jangan menjalankan container PostgreSQL kedua di port 5432. Volume PostgreSQL bersama harus dipertahankan dan dibackup; volume lama 55432 bukan salinan terbaru data aktif.

## Reverse proxy dan HTTPS

Sesuaikan `deploy/nginx.conf.example` dengan domain, port aplikasi, dan lokasi sertifikat. File contoh dimuat dalam konteks `http` Nginx (misalnya melalui `conf.d`). Uji konfigurasi dengan `nginx -t` sebelum reload.

Contoh tersebut mengarahkan HTTP ke HTTPS, memasang batas request body, timeout, batas percobaan login, dan batas traffic mock. Sesuaikan rate limit untuk pola traffic tim. Header Host dan forwarded headers ditetapkan oleh proxy, bukan diteruskan mentah dari klien. Akses langsung ke port aplikasi harus dibatasi ke host/proxy tepercaya. `AUTH_URL` harus sama dengan origin HTTPS yang dipakai browser agar autentikasi, cookie secure, dan pemeriksaan Origin bekerja.

Request log aplikasi tidak menyimpan body maupun credential. Access log Nginx contoh dinonaktifkan agar raw URL/query tidak menjadi salinan data sensitif. Jika ingin mengaktifkan access log, gunakan format yang menghindari body, query, Authorization, cookie, dan API key. Jangan menaruh API key pada URL.

## Verifikasi rilis

1. `GET /api/health` harus mengembalikan 200 dan `{"status":"ok"}`. Status 503 berarti database belum siap. Health check tidak menampilkan credential atau detail koneksi.
2. Buka halaman login melalui domain HTTPS dan verifikasi tidak ada error browser.
3. Login memakai akun pengujian; buat proyek/endpoint/scenario sementara, panggil URL mock, lalu periksa log.
4. Uji body invalid (422), API key salah (401), dan CORS frontend yang diizinkan.
5. Uji edit dan penghapusan melalui domain publik untuk memastikan pemeriksaan Origin tidak terhalang alamat internal proxy.
6. Periksa tampilan mobile serta dark mode. Logout setelah pengujian.

Sebelum build, jalankan `npm run lint` dan `npm test`. Tes integrasi hanya boleh dijalankan pada database uji: tes membuat dan menghapus data sementara. Untuk pengujian image lokal, gunakan port host lain seperti 3001 agar tidak menghentikan aplikasi dev port 3000.

## Backup dan rollback

- Buat backup PostgreSQL sebelum migration menggunakan `pg_dump` dan simpan di lokasi yang aksesnya dibatasi. Backup dapat berisi hash password, konfigurasi API, dan data contoh proyek.
- Uji restore pada database terpisah. Jangan membuktikan restore dengan menimpa database aktif.
- Simpan tag image rilis sebelumnya; jangan hanya mengandalkan `latest`.
- Untuk rollback aplikasi, kembalikan `IMAGE_TAG` ke versi sebelumnya lalu jalankan `up -d app`. Pastikan schema database masih kompatibel dengan versi itu.
- Migration tidak otomatis di-rollback oleh penggantian image. Perubahan schema yang tidak kompatibel memerlukan rencana migration/restore tersendiri.
- Jangan menjalankan `docker compose down -v` pada layanan database bersama.

## Status kesiapan

Repository menyediakan paket deploy dan konfigurasi contoh; belum ada publikasi ke server/domain. Sebelum rilis nyata, administrator perlu menyiapkan DNS, sertifikat TLS, credential produksi, backup terjadwal, serta rate limit proxy. Contoh Nginx perlu divalidasi di server tujuan dengan sertifikat aslinya.

LDAP tersedia pada branch `ldap`; pembagian akses tim belum tersedia. Akses workspace masih berdasarkan pemilik proyek, dan response mock tetap statis. Mode publik/API key serta daftar CORS tetap ditentukan per proyek. Audit runtime dan hasil pemeriksaan aktual dicatat pada laporan review rilis.
