# Demo Nama Mahasiswa — Express + TypeScript + Prisma + Neon Postgres

Aplikasi web sederhana untuk melihat dan menambah nama mahasiswa. Data disimpan di **database PostgreSQL (Neon)** melalui ORM **Prisma 7**, bukan lagi array di memori. Halaman web hanya memakai **GET** dan **POST**; API `/hello` tetap menyediakan CRUD lengkap (GET, POST, PUT, DELETE) untuk latihan Postman.

![Tampilan halaman Nama Mahasiswa](docs/tampilan-web.png)

## Fitur

- **Halaman web** di `http://localhost:3000` untuk melihat tabel dan menambahkan nama.
- **API JSON** di `http://localhost:3000/hello` dengan GET, POST, PUT, dan DELETE.
- **Database nyata**: tabel `mahasiswa (id, nama)` di Neon Postgres, diakses lewat Prisma Client + driver adapter `pg`.
- **Data awal**: Budi (id 1) dan Siti (id 2) diisi lewat seed; `id` berikutnya dibuat otomatis oleh database (`SERIAL`).
- **Validasi server**: nama wajib berupa teks yang tidak kosong; spasi di awal dan akhir nama dipangkas.
- **Keamanan tampilan**: nama dari API ditampilkan dengan `textContent`, sehingga markup seperti `<img ...>` tampil sebagai teks dan tidak dijalankan sebagai HTML.
- **Error JSON yang konsisten** untuk body JSON rusak maupun error server/database.
- **Pengujian otomatis** memakai test runner bawaan Node.js terhadap database tes terpisah (`pemweb_081_test`).
- **Siap deploy** ke Vercel (Express dideteksi otomatis sebagai satu Vercel Function).

## Arsitektur singkat

```text
Browser / Postman
      │  HTTP
      ▼
Express (src/app.ts) ── express.json ── requestLogger ── static public/ ── /hello
      │
      ▼
Controller (src/controllers/hello.controller.ts)
      │  prisma.mahasiswa.findMany / create / updateMany / deleteMany
      ▼
Prisma Client (src/lib/prisma.ts) ── @prisma/adapter-pg ── pg Pool
      │  DATABASE_URL (pooler, sslmode=require)
      ▼
Neon Postgres — tabel mahasiswa (id SERIAL PK, nama VARCHAR(100) NOT NULL)
```

- Prisma 7 mewajibkan **driver adapter**; proyek ini memakai `@prisma/adapter-pg` di atas driver `pg`, sehingga connection string Neon (termasuk host `-pooler`) langsung bisa dipakai.
- `prisma.config.ts` mengarahkan perintah CLI Prisma (`migrate`, `db seed`, `studio`) ke `DIRECT_URL` (koneksi langsung tanpa pooler), sedangkan aplikasi saat berjalan memakai `DATABASE_URL`.
- Prisma Client di-generate ke `src/generated/prisma` (tidak di-commit; dibuat ulang oleh `npm run build` / `postinstall`).

## ERD

![ERD database pemweb_081](docs/erd.svg)

```mermaid
erDiagram
    mahasiswa {
        int id PK "SERIAL, auto increment"
        varchar(100) nama "NOT NULL"
    }
```

Satu tabel, tanpa relasi. Definisi lengkap ada di `prisma/schema.prisma` dan SQL migrasi di `prisma/migrations/`.

## Prasyarat

- Node.js **24 atau lebih baru** (sesuai `engines` pada `package.json`).
- npm yang disertakan bersama Node.js.
- Akun/proyek **Neon** dengan database `pemweb_081` (utama) dan `pemweb_081_test` (tes).
- Port **3000** tidak sedang dipakai aplikasi lain (untuk mode lokal).

Periksa versi:

```bash
node --version
npm --version
```

## Menyiapkan Database (Neon)

1. Buka dashboard [Neon](https://console.neon.tech) → project → **Connect** → salin connection string.
   - `DATABASE_URL` → host ber-`-pooler` (dipakai aplikasi).
   - `DIRECT_URL` → host **tanpa** `-pooler` (dipakai Prisma CLI).
2. Salin `.env.example` menjadi `.env`, lalu isi:

   ```dotenv
   DATABASE_URL="postgresql://…-pooler.…neon.tech/pemweb_081?sslmode=require"
   DIRECT_URL="postgresql://…neon.tech/pemweb_081?sslmode=require"
   TEST_DATABASE_URL="postgresql://…-pooler.…neon.tech/pemweb_081_test?sslmode=require"
   TEST_DIRECT_URL="postgresql://…neon.tech/pemweb_081_test?sslmode=require"
   ```

   `.env` sudah masuk `.gitignore` — **jangan pernah di-commit**.
3. Terapkan skema dan isi data awal ke database utama:

   ```bash
   npm ci
   npm run db:setup      # prisma migrate deploy + prisma db seed
   ```

   Untuk database tes, jalankan sekali dengan env tes (PowerShell):

   ```powershell
   $env:DIRECT_URL=$env:TEST_DIRECT_URL; $env:DATABASE_URL=$env:TEST_DATABASE_URL
   npx prisma migrate deploy; npx prisma db seed
   ```

   (Di bash/WSL: `DIRECT_URL=$TEST_DIRECT_URL DATABASE_URL=$TEST_DATABASE_URL npx prisma migrate deploy && npx prisma db seed`.)

## Menjalankan

Buka terminal di folder proyek, yaitu folder yang berisi `package.json`, lalu jalankan:

```bash
npm run dev
```

Buka:

- Website: **http://localhost:3000**
- API: **http://localhost:3000/hello**

Hentikan server dengan `Ctrl+C`. Jangan menjalankan `npm run dev` dan `npm start` bersamaan karena keduanya memakai port yang sama.

> Buka halaman melalui Express di `http://localhost:3000`, bukan dengan klik langsung `public/index.html` atau Live Server. Selalu jalankan perintah dari folder proyek karena `express.static("public")` memakai path relatif terhadap direktori kerja.

### Mode pengembangan

```bash
npm run dev
```

Menjalankan `tsx watch src/index.ts`. Perubahan pada kode server memicu restart otomatis; perubahan pada `public/` cukup dilihat dengan memuat ulang browser.

### Build dan mode produksi

```bash
npm run build
npm start
```

`npm run build` menjalankan `prisma generate` lalu mengompilasi TypeScript ke `dist/`. `npm start` menjalankan `node dist/index.js`, sehingga build harus dilakukan terlebih dahulu (atau ulangi setelah mengubah `src/`).

### Perintah database lain

| Perintah | Fungsi |
| --- | --- |
| `npm run db:generate` | Generate ulang Prisma Client ke `src/generated/prisma` |
| `npm run db:migrate` | Buat + terapkan migrasi baru saat `schema.prisma` diubah (dev) |
| `npm run db:deploy` | Terapkan migrasi yang sudah ada (`prisma migrate deploy`) |
| `npm run db:seed` | Isi data awal Budi & Siti (idempoten) |
| `npm run db:studio` | Buka Prisma Studio untuk melihat/mengedit tabel |
| `npm run db:setup` | `db:deploy` + `db:seed` untuk database utama |

### Pengujian otomatis

```bash
npm test
```

Perintah ini membangun proyek lalu menjalankan tujuh pengujian pada `test/app.test.mjs` dengan Node Test Runner. Server uji memakai port sementara, bukan port 3000. Pengujian memakai **`TEST_DATABASE_URL`** (database `pemweb_081_test`) dan **mereset isi tabelnya** di awal — karena itu database tes harus terpisah dari database utama. Cakupannya:

- penyajian HTML, CSS, JavaScript, dan favicon;
- kontrak halaman yang hanya memakai GET/POST dan menampilkan nama sebagai teks;
- data awal serta query sapaan;
- penolakan nama kosong, hanya spasi, atau bukan teks;
- ID yang tidak ditemukan pada PUT dan DELETE, termasuk ID non-angka;
- alur POST → PUT → GET → DELETE, pemangkasan spasi, ID berikutnya (`SERIAL`), baris benar-benar tersimpan di PostgreSQL, dan ID yang tidak dipakai ulang;
- body JSON rusak atau bukan JSON tanpa mengubah data.

## Struktur proyek

```text
.
├── docs/
│   ├── erd.svg                   # ERD tabel mahasiswa
│   └── tampilan-web.png          # Tangkapan layar dokumentasi
├── prisma/
│   ├── schema.prisma             # Model Mahasiswa → tabel mahasiswa
│   ├── seed.ts                   # Data awal Budi & Siti (upsert idempoten)
│   └── migrations/               # SQL migrasi + migration_lock.toml
├── prisma.config.ts              # Konfigurasi Prisma CLI (schema, seed, DATABASE DIRECT_URL)
├── public/                       # Aset halaman yang disajikan Express
│   ├── favicon.svg
│   ├── index.html                # Form satu nama dan tabel ID/nama
│   ├── style.css                 # Gaya sederhana
│   └── script.js                 # GET untuk tabel, POST untuk menambah nama
├── src/
│   ├── app.ts                    # Middleware, aset statis, router, error JSON
│   ├── controllers/
│   │   └── hello.controller.ts   # Logika CRUD dengan Prisma
│   ├── lib/
│   │   └── prisma.ts             # PrismaClient + adapter pg (satu instance)
│   ├── index.ts                  # Server lokal; export default app untuk Vercel
│   ├── middleware/
│   │   └── request-logger.ts     # Mencatat method dan URL setiap request
│   ├── routes/
│   │   └── hello.routes.ts       # Pemetaan endpoint /hello
│   └── generated/prisma/         # (generate) Prisma Client — tidak di-commit
├── test/
│   └── app.test.mjs              # Pengujian otomatis API, database, dan aset web
├── .env.example                  # Contoh isi .env
├── .gitignore
├── package.json
├── package-lock.json             # Versi dependensi terkunci
├── tsconfig.json                 # TypeScript strict, ES2022, NodeNext
├── vercel.json                   # Konfigurasi deploy Vercel (framework express, region sin1)
└── README.md
```

Folder `node_modules/`, `dist/`, dan `src/generated/` dibuat otomatis (oleh `npm ci` dan `npm run build`).

## Referensi API

Base URL lokal: `http://localhost:3000`. Endpoint API mengembalikan JSON dengan `Content-Type: application/json; charset=utf-8`.

Keadaan awal setelah `db:setup`:

| ID | Nama |
| --- | --- |
| 1 | Budi |
| 2 | Siti |

ID untuk POST berikutnya dibuat oleh sequence PostgreSQL `mahasiswa_id_seq`, mulai dari **3**. ID hanya naik setelah POST berhasil dan tidak dipakai ulang untuk data baru walaupun barisnya dihapus. Karena data ada di database, data **bertahan** saat server di-restart.

| Method | URL | Body | Status sukses |
| --- | --- | --- | --- |
| GET | `/hello` | Tidak ada | 200 |
| GET | `/hello?nama=Budi` | Tidak ada | 200 |
| POST | `/hello` | `{"nama":"Rina"}` | 201 |
| PUT | `/hello/3` | `{"nama":"Rina Dewi"}` | 200 |
| DELETE | `/hello/3` | Tidak ada | 200 |

### GET `/hello`

Mengambil seluruh data (diurutkan berdasarkan `id`). Tanpa query `nama`, pesan sapaan memakai `World`. Query `nama` hanya mengubah pesan sapaan, bukan datanya.

```http
GET /hello?nama=Budi HTTP/1.1
Host: localhost:3000
```

```json
{
  "message": "Halo, Budi!",
  "data": [
    { "id": 1, "nama": "Budi" },
    { "id": 2, "nama": "Siti" }
  ]
}
```

### POST `/hello`

Menambahkan satu nama. Untuk Postman pilih **Body → raw → JSON**; untuk `curl` gunakan `-H "Content-Type: application/json"`.

```http
POST /hello HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{"nama":"Rina"}
```

Respons `201 Created`:

```json
{
  "message": "Data berhasil ditambahkan",
  "data": { "id": 3, "nama": "Rina" }
}
```

`id` selalu ditentukan database; `id` atau field lain yang dikirim klien diabaikan. Nama `"  Rina  "` disimpan sebagai `"Rina"`.

Jika `nama` tidak ada, bukan string (misalnya angka, `null`, array, atau objek), kosong, atau hanya spasi, server membalas `400 Bad Request`:

```json
{ "message": "nama wajib berupa teks dan tidak boleh kosong" }
```

### PUT `/hello/:id`

Mengganti nama untuk ID yang ada. Hanya `nama` yang dapat diubah; `id` tetap.

```http
PUT /hello/3 HTTP/1.1
Host: localhost:3000
Content-Type: application/json

{"nama":"Rina Dewi"}
```

Respons `200 OK`:

```json
{
  "message": "Data berhasil diganti",
  "data": { "id": 3, "nama": "Rina Dewi" }
}
```

Aturan `nama` sama dengan POST. Jika ID tidak ditemukan (termasuk ID yang bukan angka), server membalas `404 Not Found`:

```json
{ "message": "Data tidak ditemukan" }
```

Server memeriksa keberadaan ID terlebih dahulu, kemudian memvalidasi `nama`. Jadi, ID yang tidak ada tetap menghasilkan 404 meskipun body-nya juga tidak valid.

### DELETE `/hello/:id`

Menghapus data berdasarkan ID. Tidak perlu body; di Postman pilih **Body: none**.

```http
DELETE /hello/3 HTTP/1.1
Host: localhost:3000
```

Respons `200 OK` hanya berisi pesan:

```json
{ "message": "Data berhasil dihapus" }
```

ID yang tidak ada menghasilkan `404 Not Found` dengan `{"message":"Data tidak ditemukan"}`. Setelah dihapus, ID tersebut juga menghasilkan 404 untuk PUT maupun DELETE berikutnya.

### Ringkasan status dan error

| Kondisi | Status | Bentuk respons |
| --- | --- | --- |
| GET berhasil (dengan atau tanpa `?nama=`) | 200 | JSON `message` + `data` array |
| POST berhasil | 201 | JSON `message` + `data` objek baru |
| PUT berhasil | 200 | JSON `message` + `data` terbaru |
| DELETE berhasil | 200 | JSON `message` |
| `nama` hilang, kosong, hanya spasi, atau bukan string pada POST/PUT yang ID-nya ada | 400 | JSON `nama wajib berupa teks dan tidak boleh kosong` |
| Body JSON rusak | 400 | JSON `Body JSON tidak valid` |
| ID tidak ditemukan pada PUT/DELETE | 404 | JSON `Data tidak ditemukan` |
| Error tak terduga (mis. database tidak terjangkau) | 500 | JSON `Terjadi kesalahan pada server` |

Tanpa header `Content-Type: application/json`, body tidak diurai sebagai JSON sehingga POST/PUT akan diperlakukan seperti tidak mengirim `nama` dan menghasilkan 400.

## Demo 1: empat method melalui Postman

Kirim request berurutan dan periksa status serta body respons:

1. **GET** `http://localhost:3000/hello` → `200`, tabel berisi Budi dan Siti.
2. **POST** `http://localhost:3000/hello`, Body → raw → JSON: `{"nama":"Rina"}` → `201`, ID pertama adalah `3`. Catat ID dari respons jika sudah pernah POST sebelumnya.
3. **PUT** `http://localhost:3000/hello/3`, Body → raw → JSON: `{"nama":"Rina Dewi"}` → `200`, nama berubah dan ID tetap `3`.
4. **GET** `http://localhost:3000/hello` → `200`, perubahan dari PUT sudah terlihat.
5. **DELETE** `http://localhost:3000/hello/3`, Body → none → `200`, data Rina Dewi terhapus.
6. **GET** `http://localhost:3000/hello` → `200`, kembali hanya Budi dan Siti. ID `3` tidak muncul lagi; POST baru berikutnya mendapat ID `4`.

Terminal server juga menampilkan log setiap request, misalnya:

```text
[1:24:31 PM] GET /hello
[1:24:31 PM] POST /hello
[1:24:31 PM] PUT /hello/3
[1:24:31 PM] DELETE /hello/3
```

## Demo 2: halaman web hanya GET dan POST

1. Buka `http://localhost:3000`. JavaScript memanggil `GET /hello`, membaca array `hasil.data`, lalu menampilkan kolom ID dan nama.
2. Isi nama mahasiswa, misalnya `Rina`, lalu klik **Tambah nama**.
3. Halaman mengirim `POST /hello` dengan body `{"nama":"Rina"}` dan header `Content-Type: application/json`.
4. Jika berhasil, form dikosongkan, pesan `Data berhasil ditambahkan` tampil, lalu `GET /hello` dijalankan lagi untuk memperbarui tabel.
5. Buka Postman dan kirim `GET /hello`; nama yang baru ditambahkan dari halaman muncul pada API yang sama.
6. Untuk melihat perubahan yang dilakukan lewat Postman (PUT/DELETE), muat ulang halaman agar tabel mengambil data terbaru.

Jika isian hanya berisi spasi, validasi HTML `required` mungkin meloloskan form, tetapi server menolak dengan 400. Halaman menampilkan pesan `nama wajib berupa teks dan tidak boleh kosong`, mempertahankan isian, dan tidak menambah baris. Tombol dinonaktifkan sementara selama request berlangsung.

Tidak ada tombol Edit atau Hapus pada halaman dan tidak ada PUT/DELETE di JavaScript halaman. Kedua method tersebut tetap tersedia melalui API untuk demo Postman.

Data bertahan di database saat server di-restart. Untuk mengembalikan data ke kondisi awal (hanya Budi dan Siti dengan ID berikutnya 3), jalankan ulang seed:

```bash
npm run db:seed
```

> Seed memakai `upsert` untuk id 1 dan 2 tanpa menghapus baris lain; untuk reset total, jalankan `TRUNCATE mahasiswa RESTART IDENTITY` lalu `npm run db:seed` (atau lewat Prisma Studio).

## Urutan penjelasan singkat kode

**Sisi server**

1. `src/index.ts` memuat `dotenv/config`, mengimpor `app`, lalu menjalankan `app.listen(3000)` hanya jika bukan di Vercel; `export default app` dipakai Vercel sebagai handler.
2. `express.json()` membaca body JSON. Jika JSON rusak, middleware error di `src/app.ts` membalas 400 JSON. Error lain (termasuk database) dibalas 500 JSON.
3. `requestLogger` mencatat method dan URL sebelum request diteruskan.
4. `express.static("public")` menyajikan halaman HTML, CSS, JavaScript, dan favicon.
5. `helloRouter` memetakan `/hello` ke `getHello`, `postHello`, `putHello`, dan `deleteHello`.
6. Controller memanggil `prisma.mahasiswa.findMany / create / updateMany / deleteMany`, lalu mengirim respons dengan status yang sesuai.

**Sisi database**

1. `src/lib/prisma.ts` membuat satu `PrismaClient` dengan adapter `PrismaPg` memakai `DATABASE_URL`.
2. `prisma/schema.prisma` mendefinisikan model `Mahasiswa` → tabel `mahasiswa` (kolom `id SERIAL` primary key, `nama VARCHAR(100)`).
3. `prisma/migrations/…_init/migration.sql` membuat tabel; `prisma migrate deploy` menerapkannya ke Neon lewat `DIRECT_URL`.
4. `prisma/seed.ts` mengisi Budi & Siti dengan `upsert` lalu menyinkronkan sequence.
5. `src/generated/prisma` adalah Prisma Client hasil generate (dibuat ulang oleh `npm run build` / `postinstall`).

**Sisi browser**

1. `public/index.html` berisi form, tempat pesan, dan `tbody` kosong untuk baris tabel.
2. `muatNama()` memakai `fetch("/hello")` (GET), memeriksa `response.ok`, membaca JSON, mengosongkan tabel, lalu menambahkan baris dengan `textContent`.
3. Event `submit` memanggil `preventDefault()` agar halaman tidak berpindah, menonaktifkan tombol, lalu mengirim POST dengan `JSON.stringify` dan header JSON.
4. Setelah POST berhasil, form di-reset dan `muatNama()` mengambil ulang data. Jika gagal, pesan dari server ditampilkan tanpa menghapus isian.
5. Error jaringan atau HTTP ditampilkan pada elemen pesan; tombol selalu diaktifkan kembali di blok `finally`.

## Deploy ke Vercel

Proyek sudah dilengkapi `vercel.json` (`framework: "express"`, region `sin1` — dekat dengan Neon Singapore). Vercel mendeteksi `src/index.ts` yang mengimpor `express` dan mengekspor `app` sebagai satu Vercel Function; folder `public/` disajikan langsung oleh CDN Vercel.

1. Push kode ke GitHub (`Anargyass/pemweb-081-database`).
2. Buka [vercel.com/new](https://vercel.com/new) → import repository tersebut. Framework Preset akan terdeteksi **Express**; biarkan Build Command kosong (default) dan Output Directory kosong.
3. Tambahkan **Environment Variables** untuk Production (dan Preview bila perlu):
   - `DATABASE_URL` → connection string Neon ber-`-pooler` untuk `pemweb_081`
   - `DIRECT_URL` → connection string langsung (tanpa `-pooler`) — dipakai saat build/prisma generate
   - (opsional) `TEST_DATABASE_URL`, `TEST_DIRECT_URL`
4. Klik **Deploy**. Setelah selesai, buka `https://<project>.vercel.app` dan `https://<project>.vercel.app/hello`.
5. Untuk deploy berikutnya cukup `git push`; Vercel build ulang otomatis.

Alternatif lewat CLI:

```bash
npx vercel login
npx vercel            # deploy preview
npx vercel --prod     # deploy production
```

> Build di Vercel menjalankan `prisma generate && tsc` (script `build`). `express.static("public")` diabaikan Vercel, tetapi `public/` tetap tersaji dari CDN dengan path yang sama (`/`, `/style.css`, `/script.js`, `/favicon.svg`).

## Penanganan masalah

- **`DATABASE_URL belum diisi`** — salin `.env.example` menjadi `.env` dan isi connection string Neon; pastikan file berada di folder proyek.
- **`P1001` / `Can't reach database server`** — periksa koneksi internet dan connection string; pastikan host & password benar dan `sslmode=require` ada di URL.
- **`prisma migrate` / `db push` gagal atau menggantung** — pastikan `DIRECT_URL` memakai host tanpa `-pooler`.
- **`npm test` gagal dengan `TEST_DATABASE_URL belum diisi`** — isi `TEST_DATABASE_URL` di `.env` dengan database tes terpisah (`pemweb_081_test`), lalu terapkan migrasi + seed ke database itu (lihat bagian Menyiapkan Database).
- **`EADDRINUSE` / port 3000 sudah digunakan** — hentikan server proyek lain dengan `Ctrl+C`. Di Windows, jalankan `Get-NetTCPConnection -LocalPort 3000 -State Listen` untuk melihat proses pemakai port. Jangan menjalankan mode pengembangan dan produksi sekaligus.
- **`Cannot find module ... dist/index.js` saat `npm start`** — jalankan `npm run build` terlebih dahulu.
- **Halaman tampil tanpa CSS atau JavaScript, atau muncul 404 aset** — pastikan server dijalankan dari folder proyek yang memiliki `public/`, bukan dari folder lain.
- **Membuka file HTML langsung tidak memuat data** — jalankan Express dan buka `http://localhost:3000`; `fetch("/hello")` membutuhkan server.
- **Perubahan dari Postman belum terlihat di browser** — muat ulang halaman; tabel hanya diperbarui saat GET awal, setelah POST dari halaman, atau saat refresh.
- **Perintah `npm` gagal karena versi Node terlalu lama** — gunakan Node.js 24 atau lebih baru, lalu jalankan `npm ci` kembali.
- **`prisma generate` error saat build Vercel** — pastikan `prisma` ada di `dependencies` (sudah) dan `DIRECT_URL` diisi di Environment Variables.

## Batasan

Proyek ini ditujukan untuk demo pembelajaran. Tidak ada autentikasi maupun pembatasan akses, dan halaman web sengaja hanya menyediakan baca serta tambah. Method PUT dan DELETE hanya untuk latihan API, misalnya melalui Postman. Database tes berbagi project Neon yang sama dengan database utama — pastikan `TEST_DATABASE_URL` tidak pernah diarahkan ke `pemweb_081` karena tes mereset tabel.
