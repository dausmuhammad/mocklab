# User Guide — MockLab Studio

**Panduan pengguna · Versi fitur 1 November 2026**

MockLab Studio membantu developer dan System Analyst membuat mock REST API, menentukan contoh response, menguji integrasi frontend, serta membagikan URL pengujian tanpa menulis backend untuk setiap endpoint.

Pada branch `ldap`, login menggunakan **NIK/username dan password kantor** setelah administrator mengatur server Active Directory. Masukkan username saja, tanpa awalan `muf\`. Mode lokal masih tersedia jika administrator memilih `AUTH_PROVIDER=local`. Lihat [Panduan LDAP](LDAP.md). Pembagian akses berdasarkan tim dan response dinamis belum aktif.

## Daftar isi

1. [Memahami cara kerja](#1-memahami-cara-kerja)
2. [Login dan mengenali workspace](#2-login-dan-mengenali-workspace)
3. [Membuat proyek](#3-membuat-proyek)
4. [Membuat endpoint](#4-membuat-endpoint)
5. [Membuat response scenario](#5-membuat-response-scenario)
6. [Latihan GET lima alamat](#6-latihan-get-lima-alamat)
7. [Validasi request body](#7-validasi-request-body)
8. [Menggunakan API Playground](#8-menggunakan-api-playground)
9. [Memanggil API dari frontend atau Postman](#9-memanggil-api-dari-frontend-atau-postman)
10. [Mengaktifkan dan menonaktifkan API key](#10-mengaktifkan-dan-menonaktifkan-api-key)
11. [Mengatur CORS](#11-mengatur-cors)
12. [Melihat dashboard dan request log](#12-melihat-dashboard-dan-request-log)
13. [Mengedit, menduplikasi, dan menghapus](#13-mengedit-menduplikasi-dan-menghapus)
14. [Mengatasi masalah](#14-mengatasi-masalah)
15. [Batas fitur dan catatan administrator](#15-batas-fitur-dan-catatan-administrator)

## 1. Memahami cara kerja

Alur utamanya:

**Login → buat proyek → buat endpoint → buat scenario default → panggil URL mock → periksa log.**

| Istilah | Arti dan contoh |
| --- | --- |
| Proyek | Wadah satu layanan API, misalnya **Alamat Portal API**. |
| Slug | Nama unik pada URL, misalnya `alamat-portal-api`. |
| Base URL | Alamat dasar proyek: `http://localhost:3000/mock/alamat-portal-api`. |
| Endpoint | Kombinasi method dan path, misalnya `GET /getAllAlamat`. |
| Request | Permintaan dari frontend, Postman, cURL, atau playground. |
| Request body | Data yang dikirim, misalnya objek alamat pada POST. |
| Scenario | Response yang telah disiapkan: status, headers, JSON, dan delay. |
| Default | Satu scenario yang dipakai saat request valid diterima. |
| Request log | Catatan metadata request untuk membantu pemeriksaan. |

**Response sukses masih berupa JSON statis.** POST, PUT, PATCH, dan DELETE tidak otomatis menambah, mengubah, atau menghapus data dalam response GET. Validasi request body dapat menolak input yang salah, tetapi tidak menjadikan mock sebagai backend CRUD sungguhan.

## 2. Login dan mengenali workspace

1. Pastikan aplikasi dan PostgreSQL sedang berjalan.
2. Buka [MockLab lokal](http://localhost:3000).
3. Masukkan NIK/username dan password kantor. Dalam mode lokal, masukkan email dan password akun lokal.
4. Klik **Masuk**.

Belum tersedia registrasi publik dan reset password mandiri. Hubungi administrator jika belum mempunyai akun atau lupa password. Jangan membagikan password melalui chat atau menaruhnya dalam konfigurasi endpoint.

| Area/menu | Kegunaan |
| --- | --- |
| Dashboard | Ringkasan proyek, endpoint aktif, request, dan distribusi status. |
| Proyek API | Daftar proyek yang menjadi hak akun yang sedang login. |
| Endpoints | Daftar endpoint pada proyek yang dipilih. |
| API Playground | Mengirim request dan membaca response. |
| Request Logs | Memeriksa request yang diterima aplikasi. |
| Pengaturan proyek | Melihat konfigurasi proyek, membuat/merotasi API key, dan menghapus proyek. |
| Panduan | Langkah penggunaan, pencarian topik, dan contoh request yang dapat disalin. |
| Project switcher di header | Berpindah ke proyek lain. |
| Pencarian di header | Ketik nama proyek dan tekan Enter. |
| Ikon bulan/matahari | Mengganti mode terang dan gelap; pilihan tersimpan pada browser. |
| Logout | Mengakhiri sesi login. |

Pada mobile, buka navigasi melalui tombol menu di kiri atas. Panel editor akan tersusun vertikal. Geser tabel ke samping di dalam area tabel jika kolomnya tidak terlihat.

Saat ini proyek dikelola oleh pemiliknya. Anggota tim lain belum otomatis mendapat akses workspace. Membagikan URL mock juga tidak memberikan akses untuk mengedit proyek.

## 3. Membuat proyek

1. Buka **Proyek API → Buat proyek**.
2. Isi formulir berikut.
3. Klik **Simpan proyek**.
4. Setelah tersimpan, periksa base URL yang ditampilkan.

| Field | Cara mengisi |
| --- | --- |
| Nama proyek | Nama yang mudah dikenali, misalnya `Latihan Alamat API`. |
| Slug proyek | Huruf kecil, angka, dan tanda hubung, misalnya `latihan-alamat-api`. Harus unik. |
| Deskripsi | Tujuan proyek atau kebutuhan integrasinya. |
| Mode akses mock | **Publik** untuk tanpa key; **API key** untuk mewajibkan header akses. |
| Proyek aktif | Aktifkan agar URL mock dapat dipanggil. |
| CORS allowed origins | Origin frontend yang diizinkan, satu per baris. Lihat bagian CORS. |

Contoh base URL proyek latihan:

```text
http://localhost:3000/mock/latihan-alamat-api
```

Gunakan ikon salin pada baris **BASE URL** untuk menyalinnya. Slug adalah bagian dari URL, bukan password. Mengubah slug akan mengubah URL proyek yang perlu digunakan oleh frontend dan tim.

## 4. Membuat endpoint

1. Buka proyek yang ingin digunakan.
2. Klik **Buat endpoint**.
3. Isi nama, HTTP method, path, dan deskripsi.
4. Aktifkan **Endpoint aktif**.
5. Klik **Simpan endpoint**.
6. Tambahkan response scenario setelah endpoint tersimpan.

**Path di editor cukup berisi path endpoint**, misalnya `/alamat`, bukan URL lengkap dan bukan `/mock/nama-proyek/alamat`.

| Method | Contoh path | Request body |
| --- | --- | --- |
| GET | `/alamat` | Tidak perlu; gunakan query untuk parameter tambahan. |
| GET | `/alamat/:id` | Tidak perlu; nilai ID dikirim melalui path. |
| POST | `/alamat` | Biasanya data alamat baru. |
| PUT | `/alamat/:id` | Biasanya seluruh data pengganti. |
| PATCH | `/alamat/:id` | Biasanya field yang ingin diubah. |
| DELETE | `/alamat/:id` | Biasanya tidak perlu; body bisa dikonfigurasi bila dibutuhkan. |

`GET /alamat` dan `POST /alamat` boleh berada dalam satu proyek. Dua endpoint `GET /alamat/:id` dan `GET /alamat/:kode` dianggap pola yang sama dan tidak boleh diduplikasi.

Path statis lebih diprioritaskan: `GET /alamat/utama` dipilih sebelum `GET /alamat/:id` ketika request menuju `/alamat/utama`. Pola yang tumpang tindih dan sama spesifiknya ditolak. Path peka terhadap huruf besar/kecil; gunakan tanpa trailing slash.

## 5. Membuat response scenario

1. Pada editor endpoint, lihat panel **Response scenarios**.
2. Klik **Buat scenario pertama** atau **Tambah**.
3. Isi nama scenario, HTTP status code, delay, headers, dan body JSON.
4. Klik **Format JSON** untuk merapikan JSON.
5. Buka **Pratinjau syntax JSON** bila ingin memeriksa tampilan berwarna.
6. Aktifkan **Gunakan sebagai scenario default** jika scenario ini ingin langsung digunakan.
7. Klik **Simpan scenario**.

| Pengaturan | Contoh |
| --- | --- |
| Nama scenario | `Berhasil`, `Data tidak ditemukan`, `Server error`. |
| HTTP status code | 200 untuk GET sukses, 201 untuk simulasi pembuatan, 404 untuk tidak ditemukan, 500 untuk server error. |
| Delay | `0` untuk tanpa delay tambahan; `2000` untuk simulasi menunggu 2 detik. Maksimum 5.000 ms. |
| Response headers | Objek JSON dengan nilai string. Isi `{}` bila tidak perlu. |
| Response body | JSON statis yang akan diterima pemanggil. |

Contoh response headers:

```json
{
  "x-mock-scenario": "success",
  "content-language": "id"
}
```

Header yang diizinkan: `cache-control`, `content-language`, `x-mock-scenario`, `x-request-id`, dan `retry-after`. Content-Type JSON diatur otomatis oleh server. Jangan memasukkan `Set-Cookie`, `Authorization`, atau header CORS di sini.

Untuk status **204**, **205**, atau **304**, isi response body dengan `null`; server akan mengirim response tanpa body.

Hanya satu scenario menjadi default per endpoint. Untuk menguji scenario lain tanpa mengubah default, pilih **Response scenario** di Playground. Pilihan berlaku hanya untuk request tersebut.

Dari Postman, frontend, atau cURL, kirim header `X-Mock-Scenario` berisi **ID scenario** atau **nama persis** (termasuk kapitalisasi), misalnya:

```bash
curl http://localhost:3000/mock/latihan-alamat-api/alamat -H 'X-Mock-Scenario: Tidak ditemukan'
```

Gunakan ID bila nama mengandung karakter yang tidak didukung header HTTP. ID yang digunakan bisa dilihat melalui contoh **cURL** di Playground setelah memilih scenario. API key dan validasi request body tetap berlaku. Tanpa header ini server memakai default; scenario yang tidak ditemukan mengembalikan 404 dan header kosong mengembalikan 400. Scenario hanya dapat dipilih dari endpoint yang sedang dipanggil.

Endpoint tanpa scenario default mengembalikan **503**. Endpoint nonaktif tidak dapat dipanggil sebagai mock aktif.

## 6. Latihan GET lima alamat

Gunakan proyek latihan baru agar tidak mengganti endpoint yang sedang dipakai.

1. Buat proyek dengan slug `latihan-alamat-api`.
2. Buat endpoint bernama `Daftar alamat`, method **GET**, path **`/alamat`**.
3. Tambahkan scenario **Berhasil**, status **200**, headers `{}`, delay `0`.
4. Masukkan body berikut dan aktifkan sebagai default.

```json
{
  "success": true,
  "message": "Daftar alamat berhasil diambil",
  "data": [
    {"id": 1, "label": "Rumah", "alamat": "Jl. Contoh Melati No. 12", "kota": "Jakarta Selatan", "provinsi": "DKI Jakarta"},
    {"id": 2, "label": "Kantor", "alamat": "Jl. Contoh Anggrek No. 25", "kota": "Bandung", "provinsi": "Jawa Barat"},
    {"id": 3, "label": "Gudang", "alamat": "Jl. Contoh Kenanga No. 8", "kota": "Surabaya", "provinsi": "Jawa Timur"},
    {"id": 4, "label": "Cabang", "alamat": "Jl. Contoh Mawar No. 17", "kota": "Semarang", "provinsi": "Jawa Tengah"},
    {"id": 5, "label": "Apartemen", "alamat": "Jl. Contoh Cempaka No. 3, Unit 502", "kota": "Depok", "provinsi": "Jawa Barat"}
  ],
  "total": 5
}
```

5. Simpan scenario.
6. Buka **Playground**, pilih **GET `/alamat`**, lalu klik **Kirim request**.
7. Hasil yang diharapkan: status **200** dan lima alamat fiktif.

URL endpoint latihan:

```text
http://localhost:3000/mock/latihan-alamat-api/alamat
```

Pada proyek **Alamat Portal API** yang sudah dibuat sebelumnya, gunakan path GET yang benar-benar tertera di daftar endpoint, misalnya `/getAllAlamat`. Membuat POST `/alamat` tidak otomatis membuat GET `/alamat`.

## 7. Validasi request body

Gunakan fitur ini agar request diuji sebelum response sukses dikirim.

1. Buat atau edit endpoint non-GET, misalnya **POST `/alamat`**.
2. Di panel request, aktifkan **Aktifkan validasi body JSON**.
3. Klik **Gunakan contoh alamat** untuk mengisi aturan `label`, `alamat`, `kota`, dan `provinsi`. Tombol ini mengganti aturan pada formulir; periksa sebelum menyimpan.
4. Atau gunakan **Tambah aturan field** untuk menyusun aturan sendiri.
5. Tentukan apakah **Izinkan field tambahan** diaktifkan.
6. Klik **Simpan endpoint**.
7. Pastikan endpoint mempunyai scenario default, misalnya status **201**.

| Pengaturan aturan | Fungsi |
| --- | --- |
| Nama field | Nama properti JSON tingkat atas, misalnya `kota`. |
| Tipe data | `string`, `number`, `integer`, `boolean`, `array`, atau `object`. |
| Wajib diisi | Field harus dikirim; string wajib tidak boleh kosong atau hanya spasi. |
| Panjang minimum/maksimum | Berlaku untuk string. |
| Format email | Memeriksa format string sebagai email. |
| Nilai minimum/maksimum | Berlaku untuk number dan integer. |
| Izinkan field tambahan | Jika nonaktif, properti di luar aturan akan ditolak. |

Maksimum 50 aturan. Array dan object hanya diperiksa tipenya, belum isi nested-nya. Field opsional boleh tidak dikirim; mengirim `null` tetap gagal pemeriksaan tipe. Angka tidak dikonversi dari string: `123` adalah number, sedangkan `"123"` adalah string.

Contoh body valid untuk preset alamat:

```json
{
  "label": "Rumah",
  "alamat": "Jl. Contoh Melati No. 12",
  "kota": "Bandung",
  "provinsi": "Jawa Barat"
}
```

Di playground, pilih tab **Body**, masukkan JSON tersebut, lalu klik **Kirim request**. Jika lolos aturan, response mengikuti scenario yang dipilih atau default, misalnya **201**.

Sekarang ganti body menjadi:

```json
{}
```

Hasil yang diharapkan adalah **422**, dengan bentuk response seperti berikut:

```json
{
  "success": false,
  "message": "Validasi request body gagal.",
  "errors": {
    "label": ["Field wajib diisi."],
    "alamat": ["Field wajib diisi."],
    "kota": ["Field wajib diisi."],
    "provinsi": ["Field wajib diisi."]
  }
}
```

| Request saat validasi aktif | Hasil |
| --- | --- |
| JSON valid dan sesuai aturan | Scenario default dijalankan. |
| Field hilang, tipe salah, batas dilanggar, atau field asing ditolak | 422 beserta detail error. |
| JSON rusak, misalnya kurung atau kutip tidak lengkap | 400. |
| Content-Type bukan JSON | 415. |
| Body melebihi 64 KiB | 413. |

Playground sudah mengirim Content-Type JSON. Bila menggunakan frontend/Postman, sertakan `Content-Type: application/json`. Validasi error dijalankan otomatis; tidak perlu membuat scenario 422 untuk setiap field.

Pada proyek lokal **Alamat Portal API**, contoh **POST `/mock/alamat-portal-api/alamat`** sudah disiapkan dengan aturan preset. Response suksesnya tetap statis dan tidak menyimpan alamat baru.

## 8. Menggunakan API Playground

1. Pilih proyek melalui project switcher.
2. Buka **API Playground** atau klik **Uji di playground** dari editor endpoint.
3. Pilih endpoint. Method mengikuti endpoint yang dipilih. Pada **Response scenario**, pilih default atau scenario yang ingin diuji. Pilihan ini tidak mengubah default endpoint.
4. Isi setiap **Path parameter** yang muncul. Untuk `/alamat/:id`, isi `id` dengan `1`.
5. Pada tab **Query**, isi objek JSON bila diperlukan. Contoh:

```json
{
  "kota": "Bandung",
  "page": 1
}
```

6. Pada tab **Headers**, isi API key jika mode proyek mewajibkannya:

```json
{
  "X-API-Key": "GANTI_DENGAN_KEY_PROYEK"
}
```

7. Pada tab **Body**, isi JSON untuk method non-GET. Tab Body tidak digunakan untuk GET.
8. Klik **Kirim request**.
9. Periksa status HTTP, durasi, tab **Body**, dan tab **Headers** pada panel response.

Tombol **URL** menyalin URL lengkap beserta parameter. Tombol **cURL** menyalin contoh perintah; nilai API key disamarkan dan perlu diganti sendiri sebelum digunakan.

Query tidak otomatis memfilter data statis. Path parameter juga tidak otomatis mengubah ID pada response. Playground hanya memanggil endpoint `/mock` aplikasi ini, bukan URL eksternal. Request body tidak disimpan menjadi data bisnis.

Jika JSON tidak valid di editor playground, request dapat ditolak oleh UI sebelum terkirim. Untuk menguji response server 400 akibat JSON rusak, gunakan alat HTTP seperti Postman.

## 9. Memanggil API dari frontend atau Postman

### Frontend dengan fetch

Contoh GET untuk proyek latihan bermode publik:

```js
async function ambilAlamat() {
  const response = await fetch(
    "http://localhost:3000/mock/latihan-alamat-api/alamat"
  );
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || result.error || "Request gagal");
  return result;
}
```

Contoh POST untuk proyek Alamat Portal API:

```js
async function kirimAlamat() {
  const response = await fetch(
    "http://localhost:3000/mock/alamat-portal-api/alamat",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
        // Tambahkan "X-API-Key": "KEY_PROYEK" jika mode API key aktif.
      },
      body: JSON.stringify({
        label: "Rumah",
        alamat: "Jl. Contoh Melati No. 12",
        kota: "Bandung",
        provinsi: "Jawa Barat"
      })
    }
  );
  const result = await response.json();
  return { status: response.status, result };
}
```

Untuk response 204, jangan langsung memanggil `response.json()` karena body-nya kosong. Gunakan status response untuk menentukan penanganannya.

### Postman

1. Buat HTTP request dan pilih method yang sama dengan endpoint.
2. Masukkan URL lengkap dari MockLab.
3. Untuk POST/PUT/PATCH, pilih **Body → raw → JSON** dan masukkan body.
4. Jika perlu, tambahkan header `X-API-Key`.
5. Klik **Send**, lalu periksa status dan response.

URL `localhost` menunjuk perangkat tempat pemanggil berjalan. Rekan tim tidak bisa memakai `localhost` lo dari komputernya sendiri; gunakan alamat server yang dapat dijangkau jaringan mereka. Komputer/server MockLab dan database harus tetap hidup. Frontend HTTPS sebaiknya memanggil API HTTPS untuk menghindari pemblokiran mixed content.

## 10. Mengaktifkan dan menonaktifkan API key

API key membatasi pemanggilan URL mock. API key berbeda dari akun login untuk mengelola workspace.

### Mengaktifkan

1. Buka proyek → **Pengaturan proyek → Edit proyek**.
2. Pilih **Mode akses mock → API key**.
3. Klik **Simpan proyek**.
4. Kembali ke **Pengaturan proyek** dan klik **Buat API key**.
5. Konfirmasikan pembuatan, lalu segera salin key asli.
6. Kirim key melalui header `X-API-Key` di setiap request.

Key asli hanya ditampilkan setelah dibuat atau dirotasi. Database menyimpan hash, bukan key lengkap yang bisa dibaca kembali. Jika mode API key aktif tetapi belum ada key, request belum dapat lolos autentikasi.

### Merotasi key

1. Buka **Pengaturan proyek → Rotasi API key**.
2. Konfirmasikan rotasi.
3. Salin key baru dan perbarui konfigurasi semua pemanggil.

Key lama langsung tidak berlaku setelah rotasi. Jangan menyimpan key di repository, URL query, atau screenshot. Key yang ditanam langsung di JavaScript frontend dapat dilihat pengguna browser; gunakan hanya untuk kebutuhan akses mock yang sesuai.

### Kembali ke mode publik

1. Buka **Pengaturan proyek → Edit proyek**.
2. Ubah **Mode akses mock → Publik**.
3. Klik **Simpan proyek**.

Endpoint kemudian bisa dipanggil tanpa key. Key lama tetap ada, tetapi tidak diwajibkan selama mode publik. Mengaktifkan mode API key lagi akan mewajibkan key yang masih berlaku; rotasi bila ingin menggantinya. Pada mode publik, siapa pun yang mengetahui URL dan dapat menjangkau server dapat mencoba memanggilnya.

## 11. Mengatur CORS

CORS mengatur origin frontend yang diizinkan membaca response melalui browser. **Origin = protokol + host + port**, tanpa path.

| Alamat frontend | Origin yang ditulis |
| --- | --- |
| `http://localhost:5173/dashboard` | `http://localhost:5173` |
| `http://localhost:3001` | `http://localhost:3001` |
| `https://portal.example.com/alamat` | `https://portal.example.com` |

1. Buka **Pengaturan proyek → Edit proyek**.
2. Isi **CORS allowed origins**, satu origin per baris.
3. Jangan sertakan trailing slash atau path.
4. Klik **Simpan proyek**, lalu coba kembali request frontend.

Contoh isi formulir:

```text
http://localhost:5173
https://portal.example.com
```

Jika frontend dan MockLab berada pada origin yang sama, tidak perlu menambah origin tersebut. Daftar kosong berarti hanya origin aplikasi sendiri yang diizinkan dalam pemeriksaan CORS. `localhost`, `127.0.0.1`, port lain, serta HTTP/HTTPS merupakan origin berbeda. Wildcard `*` tidak dipakai pada formulir ini.

CORS bukan pengganti autentikasi. cURL, Postman, atau program lain bukan pengaman yang dibatasi browser; request tanpa Origin masih dapat memanggil mock publik. Gunakan API key untuk mewajibkan kunci akses, dan atur CORS bila frontend berjalan pada origin lain. Jangan menambahkan header `Access-Control-Allow-Origin` melalui scenario; konfigurasikan di proyek.

## 12. Melihat dashboard dan request log

Dashboard menggunakan data database. Periode request dan distribusi response adalah **tujuh hari terakhir**. Klik angka/kartu untuk menuju daftar yang terkait. Endpoint aktif mencakup endpoint milik akun pada seluruh proyek.

Untuk memeriksa satu request:

1. Buka **Request Logs** setelah mengirim request.
2. Klik **Refresh** bila daftar belum diperbarui.
3. Filter menurut proyek, kelompok status, atau method.
4. Gunakan pagination bila hasil lebih dari satu halaman.
5. Klik pola endpoint pada baris request untuk membuka metadata.

Log menampilkan waktu, method, pola endpoint, status, durasi, dan scenario bila ada. Nilai parameter path, query, request body, cookie, Authorization, dan API key tidak disimpan. Error validasi body terjadi sebelum scenario dijalankan, sehingga kolom scenario bisa kosong.

Retensi log adalah tujuh hari, dengan batas sekitar 10.000 log per proyek. Pembersihan fisik dilakukan saat request baru masuk; pada traffic bersamaan batas jumlah dapat terlewati sementara. Statistik bukan total historis tanpa batas. Kegagalan penulisan log tidak menggagalkan response mock, sehingga log bukan audit permanen yang dijamin selalu lengkap.

## 13. Mengedit, menduplikasi, dan menghapus

| Tindakan | Langkah |
| --- | --- |
| Cari proyek | Gunakan pencarian pada Proyek API; tersedia filter status. |
| Cari endpoint | Buka proyek lalu cari nama/path; gunakan filter method dan status. |
| Edit proyek | Pengaturan proyek → Edit proyek → Simpan proyek. |
| Edit endpoint | Klik nama/path atau ikon edit pada daftar endpoint. |
| Quick view | Klik tombol titik tiga pada kartu proyek atau baris endpoint. |
| Duplikasi endpoint | Buka quick view endpoint → Duplikasi. Salinan mempunyai path baru dan dibuat **nonaktif**. |
| Aktifkan salinan | Edit salinan, periksa path, scenario, dan aturan body, aktifkan endpoint, lalu simpan. |
| Edit scenario | Pada editor endpoint, klik ikon edit di scenario yang dipilih. |
| Hapus scenario | Klik ikon hapus pada scenario dan konfirmasikan. Jika default dihapus, pilih default baru. |
| Hapus endpoint | Quick view endpoint → Hapus → konfirmasikan. Scenario endpoint ikut dihapus. |
| Hapus proyek | Pengaturan proyek atau quick view proyek → Hapus → konfirmasikan. Endpoint, scenario, API key, dan log proyek ikut dihapus. |

Penghapusan tidak mempunyai fitur undo di UI. Pastikan proyek/endpoint yang dipilih benar sebelum mengonfirmasi.

Jika muncul **409: data telah berubah**, ada penyimpanan lain setelah formulir dibuka. Salin perubahan yang belum tersimpan bila perlu, muat ulang data, lalu terapkan dan simpan kembali. Jangan terus menekan tombol simpan pada versi lama.

## 14. Mengatasi masalah

| Gejala/status | Penyebab yang perlu diperiksa | Tindakan |
| --- | --- | --- |
| Halaman tidak dapat dijangkau | Server aplikasi belum berjalan atau alamat/port salah. | Jalankan aplikasi; administrator lokal dapat memakai `npm run dev`. |
| Login gagal | Akun/password tidak cocok, server LDAP/database tidak tersedia, atau email berbenturan dengan akun lama. | Periksa akun dan hubungi administrator; lihat panduan LDAP. |
| Workspace belum terhubung | PostgreSQL tidak berjalan, konfigurasi koneksi salah, atau migration belum diterapkan. | Minta administrator memeriksa database dan README. |
| 400 dari mock | JSON request rusak pada endpoint dengan validasi aktif. | Periksa kurung, kutip, koma, dan format JSON. |
| 401 dari mock | Proyek mewajibkan API key; key hilang/salah/sudah dirotasi. | Isi header `X-API-Key` dengan key yang masih berlaku. |
| 403 atau pesan CORS | Origin frontend tidak ada dalam daftar proyek. | Tambahkan origin persis sesuai protokol, host, dan port. |
| 404 dari mock | Slug, method, atau path salah; proyek/endpoint nonaktif. | Cocokkan URL dengan daftar endpoint dan aktifkan statusnya. |
| 404 pada halaman pengelolaan | Data tidak ada atau bukan hak akun yang login. | Periksa akun dan proyek yang dipilih. |
| 409 saat membuat endpoint | Method dan pola path duplikat/ambigu. | Ubah method atau pola path menjadi berbeda dan konsisten. |
| 409 saat edit/hapus | Versi data sudah berubah. | Muat ulang, periksa data terbaru, lalu ulangi perubahan. |
| 413 | Request mock lebih besar dari 64 KiB. | Kurangi ukuran body. |
| 415 | Validasi body aktif, tetapi Content-Type bukan JSON. | Gunakan `Content-Type: application/json`. |
| 422 | Field wajib tidak dikirim, tipe/batas/format salah, atau field tambahan ditolak. | Baca `errors`, lalu sesuaikan body atau aturan endpoint. |
| 503 tanpa scenario default | Belum ada scenario default. | Buat/pilih scenario dan aktifkan sebagai default. |
| 503 layanan belum tersedia | Koneksi database gagal atau konfigurasi scenario bermasalah. | Periksa koneksi dan konfigurasi bersama administrator. |
| Response masih sama setelah mengubah body/query | Response default bersifat statis. | Edit JSON scenario; parameter belum menghasilkan response dinamis. |
| POST sukses tetapi GET tidak bertambah | POST hanya memvalidasi dan mengirim contoh response. | Tambahkan data contoh secara manual pada scenario GET bila dibutuhkan. |
| Error saat membaca response DELETE | Status 204 tidak memiliki body JSON. | Jangan memanggil `response.json()` untuk response tanpa body. |
| Request tidak muncul pada log | Daftar belum di-refresh, filter/periode berbeda, atau penulisan log gagal. | Refresh, periksa filter, lalu hubungi administrator bila tetap tidak tercatat. |

Status 404, 422, atau 500 juga bisa sengaja dikembalikan oleh **scenario default**. Periksa pesan response dan scenario aktif untuk membedakan simulasi error dari penolakan sistem.

## 15. Batas fitur dan catatan administrator

| Batas | Nilai/perilaku |
| --- | --- |
| Request mock | Maksimum 64 KiB. |
| Response body | Maksimum 256 KiB JSON. |
| Delay scenario | 0–5.000 ms. |
| Timeout playground | 15 detik. |
| Aturan body | Maksimum 50 field tingkat atas. |
| HTTP status scenario | 200–599; 204/205/304 tanpa body. |
| Sesi login | Maksimum 8 jam; login ulang bila berakhir. |
| Retensi log | Tujuh hari; sekitar 10.000 log per proyek. |

Belum tersedia: pemisahan proyek berdasarkan tim, role anggota, import/export, import OpenAPI, response template dinamis, dan proxy ke URL eksternal.

Data konfigurasi proyek disimpan di PostgreSQL dan tetap ada setelah refresh atau restart aplikasi. Pada lingkungan lokal ini, database `mocklab` berada pada instance PostgreSQL Docker bersama di **localhost:5432**. Container lama port 55432 sudah dihentikan; volumenya hanya cadangan sebelum pemindahan. Perubahan data berikutnya menggunakan instance 5432.

Pengguna biasa tidak perlu mengetahui password database. Administrator menyimpan credential pada `.env` lokal dan mengikuti petunjuk instalasi, migration, seed, serta pengoperasian database di [README](README.md). Jangan membagikan `.env`, password, API key, atau data pegawai asli sebagai contoh mock.

### Checklist sebelum membagikan mock

- Proyek dan endpoint aktif.
- Method dan path sudah sesuai kebutuhan frontend.
- Ada satu scenario default dengan JSON valid.
- Aturan body sesuai kontrak request, jika diperlukan.
- Mode publik/API key dipilih dengan sengaja.
- Origin frontend ditambahkan jika berbeda dari origin MockLab.
- URL dapat dijangkau perangkat penerima dan sudah diuji.
- Response dan request contoh memakai data fiktif.
- Rekan tim mengetahui bahwa response masih statis dan POST tidak mengubah daftar GET.
