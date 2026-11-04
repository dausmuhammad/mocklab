# Hasil verifikasi — 31 Oktober 2026

## Branch ldap — 4 November 2026

### Loader proses

- Indikator proses bersama ditambahkan pada login/logout, perpindahan halaman, pemuatan data/panduan, dan perubahan proyek/endpoint/scenario/API key. Playground menampilkan indikator saat menunggu response.
- Tombol/form terkait dinonaktifkan selama proses; guard mencegah submit ganda. Loader dibersihkan saat berhasil maupun gagal, termasuk beberapa proses yang berjalan bersamaan.
- Browser Chromium dengan respons diperlambat memverifikasi loader login, navigasi, simpan gagal lalu berhasil (input tetap ada), Playground, dan logout pada mobile dengan dark mode. Tidak ada error JavaScript browser; proyek QA dibersihkan.

- Lint, 23 tes unit (termasuk bind/search LDAP v3 melalui TCP loopback), dan build produksi lulus.
- Tiga migration diterapkan pada database pengembangan cloud, termasuk identitas LDAP; tanpa reset database.
- Suite integrasi lama lulus 18 hasil tes dalam mode lokal. Pemeriksaan provisioning PostgreSQL membuktikan ID LDAP stabil, passwordHash null, serta konflik email ditolak.
- Login HTTP pada build produksi dalam mode LDAP diuji dengan server tiruan lokal: form NIK, health database, password salah/kosong ditolak, bind berhasil, sesi Auth.js, akses daftar proyek, dan login ulang dengan ID yang sama lulus. Data akun QA dihapus setelah tes.
- Hostname kantor belum diisi. Koneksi Active Directory kantor, jaringan/VPN, sertifikat kantor, dan negosiasi LDAPS/StartTLS nyata belum diverifikasi. Pilihan TLS diuji melalui client tiruan; pengujian protokol lokal memakai LDAP biasa.
- Catatan di bawah adalah riwayat lingkungan sebelumnya, bukan hasil pemeriksaan cloud terbaru.

Review tampilan dan paket deploy terbaru (1 November 2026) tersedia di [RELEASE_REVIEW.md](RELEASE_REVIEW.md). Panduan deployment ada di [DEPLOYMENT.md](DEPLOYMENT.md).

## Pembaruan 1 November 2026: request body dan Drawer

Validasi request body per endpoint ditambahkan dengan migration `202611010001_request_validation` pada PostgreSQL 5432. Aturan mencakup field wajib/opsional, tipe, panjang string, email, batas angka, dan kebijakan field tambahan. Aturan lama default nonaktif, tersalin saat duplikasi, serta dilindungi otorisasi dan versi endpoint. Request invalid menghasilkan 400/415/422 tanpa menampilkan nilai input atau mencatat body.

Pemeriksaan: lint dan build lulus; 10 tes unit dan 16 hasil tes integrasi lulus. Browser memverifikasi penyimpanan aturan lewat editor, body `{}` → 422 dengan detail field, dan body alamat valid → 201. Endpoint contoh POST `/mock/alamat-portal-api/alamat` ditambahkan tanpa mengubah endpoint GET pengguna. Response tetap statis dan tidak menambahkan data ke daftar GET.

Seluruh properti Drawer `width` diganti menjadi `size` sesuai Ant Design 6. Card login memakai `variant="borderless"` menggantikan `bordered`. Quick view dan navigasi mobile dibuka pada viewport 390 px: tidak ada warning/error console; lebar dokumen 375 px, tidak melebihi viewport. Akun QA sementara dibersihkan setelah pemeriksaan. Server dev tetap dijalankan untuk pengguna.

Pembaruan koneksi: seluruh data telah dipindahkan ke database `mocklab` pada PostgreSQL Docker bersama `localhost:5432` (`analyst-workspace-postgres-1`). Jumlah data sebelum dan sesudah pemindahan cocok: 1 pengguna, 2 proyek, 5 endpoint, 15 scenario, 1 API key, 13 log, dan 1 migration. Migration serta 15 hasil tes integrasi kembali lulus pada koneksi baru. Container lama 55432 dihentikan dan volumenya disimpan sebagai cadangan; aplikasi dev dijalankan kembali pada port 3000.

MVP dijalankan dengan Next.js 16.4.3, React 19.3.1, Ant Design 6.6.8, Prisma 6.19.3, PostgreSQL 17, dan Node.js 26.13.0 pada Windows.

## Pemeriksaan yang lulus

- `npm run lint`: tanpa error atau warning.
- `npm test`: 6/6 tes unit.
- `npm run build`: build produksi webpack berhasil; seluruh route App Router terbentuk.
- `npm run test:integration`: 15/15 hasil tes Node (14 subtes dan satu tes induk).
- Migration diterapkan dan pemeriksaan ulang menunjukkan tidak ada migration tertunda.
- Prisma client berhasil dibuat, termasuk setelah override dependensi transitif `deepmerge-ts` ke versi 8.
- Seed dijalankan ulang tanpa menimpa data yang sudah ada.
- Container PostgreSQL dibuat ulang menggunakan volume permanen yang sama; akun, proyek, endpoint, scenario, dan request log tetap tersedia.
- Bundle browser: 34 berkas JavaScript/CSS diperiksa; tidak mengandung nilai DATABASE_URL, POSTGRES_PASSWORD, AUTH_SECRET, atau SEED_PASSWORD lokal.
- `npm audit --omit=dev`: 0 kerentanan. Audit penuh masih memiliki 16 temuan sedang pada rantai alat ESLint, tercatat di README.

## Cakupan integrasi

Login/logout, akses tanpa sesi, penolakan akses lintas pengguna, CRUD dan penghapusan berantai, path statis dan parameter, penolakan pola ambigu, duplikasi endpoint parameter, pemilihan satu scenario default, validasi body/status/headers, batas request/response/delay, delay nyata, metadata log tanpa query sensitif, pencarian, pagination dan filter log, penyimpanan bersamaan dengan versi sama (satu berhasil, satu ditolak 409), hash API key, rotasi key, dan CORS.

## Pemeriksaan browser

Desktop 1440 px dan mobile 390 px diperiksa. Alur membuat proyek → membuat endpoint → memvalidasi JSON salah → format JSON → menyimpan scenario → request playground → response 200 → melihat log berhasil dilakukan melalui UI. Dashboard diperiksa menampilkan angka dari request tersebut setelah navigasi. Drawer mobile, dark mode, panel editor bertumpuk, label formulir, dan batas scroll tabel diperiksa. Lebar dokumen mobile tidak melebihi viewport; tabel lebar memiliki area scroll sendiri.

Akun/proyek QA bersifat sementara dan dibersihkan setelah pengujian. Screenshot QA hanya merupakan dokumentasi pengujian, bukan data workspace pengguna saat ini.

## Pemanggilan HTTP proyek contoh

Kelima request berikut dijalankan langsung di luar UI dan menghasilkan status yang sesuai:

| Method | Path | Status |
| --- | --- | --- |
| GET | `/mock/customer-portal-api/users` | 200 |
| GET | `/mock/customer-portal-api/users/123` | 200 |
| POST | `/mock/customer-portal-api/users` | 201 |
| PATCH | `/mock/customer-portal-api/users/123` | 200 |
| DELETE | `/mock/customer-portal-api/users/123` | 204 tanpa body |

Kelima request pemeriksaan ini tercatat sebagai aktivitas nyata pada log proyek contoh.

## Batas yang tersisa

MVP berjalan secara lokal, belum dipublikasikan. Akun awal menggunakan seed, tanpa registrasi publik/reset password. Response statis; pemilihan scenario via query/header dan seluruh modul lanjutan belum tersedia. Retensi log dibersihkan saat traffic baru datang, tanpa scheduler terpisah. Batas jumlah log dapat terlewati sementara pada traffic konkuren. Kegagalan penulisan log tidak menggagalkan response mock. Detail konfigurasi dan persiapan produksi tersedia di README.

Server preview dihentikan setelah pemeriksaan; PostgreSQL dan volumenya dipertahankan. Jalankan `npm run dev` atau `npm start` untuk membuka aplikasi kembali.
