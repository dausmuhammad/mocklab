# Login LDAP kantor — branch ldap

Implementasi mengikuti PHP lama: LDAP v3, bind langsung sebagai `muf\username`, lalu pencarian `(sAMAccountName=username)` di `dc=muf,dc=co,dc=id`. Tidak memakai akun bind/service terpisah dan tidak mengikuti referral. Filter username di-escape. Setiap login memakai koneksi baru dengan connect timeout 5 detik dan operation timeout 10 detik.

## Konfigurasi yang perlu diisi

Tambahkan ke `.env` lokal atau `.env.production` pada server; contoh tersedia di file `.env*.example`:

```dotenv
AUTH_PROVIDER=ldap
LDAP_URL=ldap://HOSTNAME-SERVER-KANTOR:389
LDAP_DOMAIN=muf
LDAP_BASE_DN=dc=muf,dc=co,dc=id
LDAP_STARTTLS=false
```

**Ganti `HOSTNAME-SERVER-KANTOR` dengan alamat server LDAP kantor.** Jangan memasukkan username/password ke URL. Tidak ada password LDAP tetap yang perlu disimpan di environment: pengguna memasukkan password kantor setiap login. Konfigurasi ini hanya dibaca server, bukan variabel `NEXT_PUBLIC_*`.

LDAP biasa port 389 mengikuti cara PHP, tetapi mengirim username/password tanpa enkripsi. Gunakan hanya melalui jaringan kantor/VPN tepercaya. Setelah dukungan server diketahui, gunakan salah satu:

| Koneksi | LDAP_URL | LDAP_STARTTLS |
| --- | --- | --- |
| LDAP biasa, sesuai PHP lama | `ldap://HOSTNAME:389` | `false` |
| LDAPS | `ldaps://HOSTNAME:636` | `false` |
| StartTLS | `ldap://HOSTNAME:389` | `true` |

LDAPS/StartTLS selalu memverifikasi sertifikat dan minimal TLS 1.2. Tidak ada fallback otomatis ke koneksi tanpa TLS. Untuk CA internal, jalankan Node dengan `NODE_EXTRA_CA_CERTS=/path/ca-kantor.pem` yang menunjuk sertifikat CA PEM tepercaya. Pada Docker, mount file read-only dan gunakan path di dalam container. Jangan menonaktifkan verifikasi TLS. Pengaturan ini harus tersedia saat proses Node dimulai.

Server aplikasi harus dapat menjangkau host/port LDAP melalui jaringan kantor atau VPN. Pada cloud yang membatasi TCP, administrator perlu mengizinkan tujuan LDAP melalui pengaturan jaringan yang didukung; allowlist HTTPS saja tidak membuka koneksi LDAP. Koneksi ke server kantor belum diuji sampai hostname dan akses jaringan tersedia.

## Instalasi dan menjalankan

Gunakan checkout branch `ldap` yang ada, tanpa membuat worktree baru. Setelah mengisi environment dan memastikan PostgreSQL berjalan:

```sh
npm ci
npm run db:generate
npm run db:migrate
npm run dev
```

Form menampilkan NIK / Username. Masukkan username saja, bukan `muf\username` atau email UPN. Domain `muf` ditambahkan server. Startup produksi (`npm start`/image runtime) menolak LDAP_URL kosong atau placeholder. Untuk produksi, jalankan migration terlebih dahulu lalu build dan start sesuai DEPLOYMENT.md.

## Identitas dan proyek

- Setiap akun AD yang berhasil bind dan ditemukan tepat satu kali dapat masuk. Pembatasan grup belum diterapkan.
- Pada login pertama, profil MockLab dibuat otomatis menggunakan `objectGUID` AD sebagai identitas tetap. `displayName` dan `mail` dipakai untuk profil; jika mail kosong, dipakai alamat internal `ldap-<guid>@users.invalid`.
- Password kantor tidak disimpan atau di-hash ke PostgreSQL. Akun LDAP memiliki `passwordHash=null`.
- Login selanjutnya memakai ID pengguna MockLab yang sama, sehingga kepemilikan proyek tetap. Perubahan nama disinkronkan saat login; email profil yang sudah dibuat tidak otomatis diganti.
- Akun lokal lama dan proyeknya tidak dihapus atau otomatis digabung berdasarkan email. Jika email AD sama dengan akun yang sudah ada, login pertama ditolak. Administrator perlu merencanakan pemindahan akun/proyek secara terpisah; jangan menghapus akun untuk mengatasi konflik.
- Migration menambah `User.ldapId` unik dan membuat passwordHash opsional, tanpa mengubah data pengguna/proyek lama. Jangan menjalankan reset database.
- `AUTH_PROVIDER=local` secara eksplisit mengaktifkan login email/password lama untuk pengembangan. Pada mode LDAP tidak ada fallback ke password lokal; akun LDAP juga tidak dapat masuk lewat mode lokal.
- Logout dan sesi JWT tetap memakai Auth.js, maksimal 8 jam. Akun AD yang dinonaktifkan ditolak pada login berikutnya; sesi yang sudah diterbitkan tidak diperiksa ulang ke AD setiap request dan dapat bertahan sampai kedaluwarsa.

## Pengujian

```sh
npm run lint
npm test
npm run build
```

Tes LDAP memakai client tiruan untuk memeriksa pilihan TLS dan penolakan login, serta server LDAP v3 tiruan di loopback untuk menguji bind/search menggunakan library asli melalui TCP. Ini bukan bukti koneksi kantor. Suite integrasi CRUD yang sudah ada memakai akun lokal sementara: jalankan server dengan `AUTH_PROVIDER=local npm start`, lalu `npm run test:integration` pada database uji. Seed lokal tidak diperlukan untuk akun kantor dan tidak memvalidasi LDAP.

Setelah host tersedia, uji manual NIK/password benar, password salah, NIK tidak ditemukan, restart dan login ulang (proyek tetap), serta LDAPS/StartTLS bila didukung. Jika login gagal, periksa DNS, port/VPN, base DN, sertifikat, serta konflik email. Browser dan log aplikasi tidak menampilkan password atau detail error direktori.
