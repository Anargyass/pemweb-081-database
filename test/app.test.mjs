import "dotenv/config";
import assert from "node:assert/strict";
import { once } from "node:events";
import path from "node:path";
import test, { after, before } from "node:test";
import { fileURLToPath } from "node:url";

// Jalankan dari root proyek agar express.static("public") menemukan aset.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
process.env.NODE_ENV = "test";

// Tes memakai database KHUSUS TES, bukan database utama.
// Variabel diisi sebelum dist/app.js diimpor; dotenv tidak menimpa variabel
// yang sudah ada, jadi DATABASE_URL di bawah ini yang dipakai PrismaClient.
if (!process.env.TEST_DATABASE_URL) {
  throw new Error(
    "TEST_DATABASE_URL belum diisi. Salin .env.example menjadi .env lalu isi TEST_DATABASE_URL " +
      "(database tes terpisah, misalnya pemweb_081_test) sebelum menjalankan npm test.",
  );
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const { default: app } = await import("../dist/app.js");
const { prisma } = await import("../dist/lib/prisma.js");

let server;
let baseUrl;

// Kembalikan isi tabel ke kondisi awal: Budi (1) dan Siti (2), ID berikutnya 3.
async function resetData() {
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "mahasiswa" RESTART IDENTITY');
  await prisma.mahasiswa.createMany({
    data: [
      { id: 1, nama: "Budi" },
      { id: 2, nama: "Siti" },
    ],
  });
  await prisma.$queryRawUnsafe(
    "SELECT setval(pg_get_serial_sequence('mahasiswa', 'id'), (SELECT MAX(id) FROM mahasiswa), true)",
  );
}

before(async () => {
  await resetData();
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeAllConnections();
    });
  }
  await prisma.$disconnect();
});

async function panggil(pathname, { method = "GET", json, raw, headers = {} } = {}) {
  const init = { method, headers: { ...headers } };

  if (json !== undefined) {
    init.headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(json);
  } else if (raw !== undefined) {
    init.body = raw;
  }

  const response = await fetch(`${baseUrl}${pathname}`, init);
  const contentType = response.headers.get("content-type") ?? "";
  const text = await response.text();
  const payload = contentType.startsWith("application/json") ? JSON.parse(text) : text;
  return { status: response.status, contentType, payload };
}

test("halaman web dan aset statis disajikan oleh Express", async () => {
  const halaman = await panggil("/");
  assert.equal(halaman.status, 200);
  assert.match(halaman.contentType, /^text\/html/);
  assert.match(halaman.payload, /<html lang="id">/);
  assert.match(halaman.payload, /<form id="form-nama">/);
  assert.match(halaman.payload, /<tbody id="daftar-nama"><\/tbody>/);
  assert.match(halaman.payload, /href="\/style\.css"/);
  assert.match(halaman.payload, /src="\/script\.js"/);
  assert.match(halaman.payload, /rel="icon" href="\/favicon\.svg"/);

  const css = await panggil("/style.css");
  assert.equal(css.status, 200);
  assert.match(css.contentType, /^text\/css/);
  assert.match(css.payload, /table/);

  const script = await panggil("/script.js");
  assert.equal(script.status, 200);
  assert.match(script.contentType, /javascript/);
  assert.match(script.payload, /fetch\("\/hello"\)/);
  // Hanya POST yang ditulis eksplisit; fetch("/hello") lainnya adalah GET.
  const methods = [...script.payload.matchAll(/method:\s*["']([A-Z]+)["']/g)].map(
    (match) => match[1],
  );
  assert.deepEqual(methods, ["POST"]);
  assert.doesNotMatch(script.payload, /\b(PUT|DELETE|PATCH)\b/i);
  assert.match(script.payload, /JSON\.stringify\(\{ nama: inputNama\.value \}\)/);
  // Data dari API ditampilkan sebagai teks, bukan HTML.
  assert.match(script.payload, /\.textContent = mahasiswa\.nama/);
  assert.doesNotMatch(script.payload, /innerHTML/);

  const ikon = await panggil("/favicon.svg");
  assert.equal(ikon.status, 200);
  assert.match(ikon.contentType, /^image\/svg\+xml/);
  assert.match(ikon.payload, /^<svg/);
});

test("GET /hello mengembalikan sapaan dan data awal", async () => {
  const { status, contentType, payload } = await panggil("/hello");
  assert.equal(status, 200);
  assert.match(contentType, /^application\/json/);
  assert.deepEqual(payload, {
    message: "Halo, World!",
    data: [
      { id: 1, nama: "Budi" },
      { id: 2, nama: "Siti" },
    ],
  });
});

test("GET /hello?nama=Budi tetap mendukung query sapaan", async () => {
  const { status, payload } = await panggil("/hello?nama=Budi");
  assert.equal(status, 200);
  assert.equal(payload.message, "Halo, Budi!");
  assert.deepEqual(payload.data, [
    { id: 1, nama: "Budi" },
    { id: 2, nama: "Siti" },
  ]);
});

test("POST /hello menolak nama yang kosong atau bukan teks", async () => {
  const tidakValid = [
    {},
    { nama: "" },
    { nama: "   " },
    { nama: 123 },
    { nama: null },
    { nama: ["Rina"] },
    { nama: { depan: "Rina" } },
  ];

  for (const body of tidakValid) {
    const { status, contentType, payload } = await panggil("/hello", {
      method: "POST",
      json: body,
    });
    assert.equal(status, 400, `Body: ${JSON.stringify(body)}`);
    assert.match(contentType, /^application\/json/);
    assert.deepEqual(payload, {
      message: "nama wajib berupa teks dan tidak boleh kosong",
    });
  }

  const daftar = await panggil("/hello");
  assert.equal(daftar.payload.data.length, 2, "input tidak valid tidak mengubah data");
});

test("PUT /hello/:id dan DELETE /hello/:id menolak ID yang tidak ada", async () => {
  const ubah = await panggil("/hello/999", {
    method: "PUT",
    json: { nama: "Tidak Ada" },
  });
  assert.equal(ubah.status, 404);
  assert.deepEqual(ubah.payload, { message: "Data tidak ditemukan" });

  const hapus = await panggil("/hello/999", { method: "DELETE" });
  assert.equal(hapus.status, 404);
  assert.deepEqual(hapus.payload, { message: "Data tidak ditemukan" });
});

test("POST, PUT, GET, dan DELETE mengubah data yang sama di database", async () => {
  const tambah = await panggil("/hello", {
    method: "POST",
    json: { nama: "  Rina  ", id: 99 },
  });
  assert.equal(tambah.status, 201);
  assert.deepEqual(tambah.payload, {
    message: "Data berhasil ditambahkan",
    data: { id: 3, nama: "Rina" },
  });

  const tambahLagi = await panggil("/hello", {
    method: "POST",
    json: { nama: "Andi" },
  });
  assert.equal(tambahLagi.status, 201);
  assert.deepEqual(tambahLagi.payload.data, { id: 4, nama: "Andi" });

  // Baris benar-benar tersimpan di tabel PostgreSQL (bukan array memori).
  const barisDb = await prisma.mahasiswa.findMany({ orderBy: { id: "asc" } });
  assert.deepEqual(barisDb, [
    { id: 1, nama: "Budi" },
    { id: 2, nama: "Siti" },
    { id: 3, nama: "Rina" },
    { id: 4, nama: "Andi" },
  ]);

  const ubah = await panggil("/hello/3", {
    method: "PUT",
    json: { nama: "  Rina Dewi  ", id: 99, lain: true },
  });
  assert.equal(ubah.status, 200);
  assert.deepEqual(ubah.payload, {
    message: "Data berhasil diganti",
    data: { id: 3, nama: "Rina Dewi" },
  });

  const ubahKosong = await panggil("/hello/3", {
    method: "PUT",
    json: { nama: "   " },
  });
  assert.equal(ubahKosong.status, 400);
  assert.deepEqual(ubahKosong.payload, {
    message: "nama wajib berupa teks dan tidak boleh kosong",
  });

  const sebelumHapus = await panggil("/hello");
  assert.deepEqual(sebelumHapus.payload.data, [
    { id: 1, nama: "Budi" },
    { id: 2, nama: "Siti" },
    { id: 3, nama: "Rina Dewi" },
    { id: 4, nama: "Andi" },
  ]);

  const hapus = await panggil("/hello/3", { method: "DELETE" });
  assert.equal(hapus.status, 200);
  assert.deepEqual(hapus.payload, { message: "Data berhasil dihapus" });

  const hapusLagi = await panggil("/hello/3", { method: "DELETE" });
  assert.equal(hapusLagi.status, 404);

  const ubahTerhapus = await panggil("/hello/3", {
    method: "PUT",
    json: { nama: "Muncul Lagi" },
  });
  assert.equal(ubahTerhapus.status, 404);

  const tambahSetelahHapus = await panggil("/hello", {
    method: "POST",
    json: { nama: "Aisyah" },
  });
  assert.equal(tambahSetelahHapus.status, 201);
  assert.deepEqual(tambahSetelahHapus.payload.data, { id: 5, nama: "Aisyah" });

  const akhir = await panggil("/hello");
  assert.equal(akhir.status, 200);
  assert.deepEqual(akhir.payload.data, [
    { id: 1, nama: "Budi" },
    { id: 2, nama: "Siti" },
    { id: 4, nama: "Andi" },
    { id: 5, nama: "Aisyah" },
  ]);
});

test("body JSON rusak atau bukan JSON ditolak tanpa mengubah data", async () => {
  const rusak = await panggil("/hello", {
    method: "POST",
    raw: '{"nama":',
    headers: { "Content-Type": "application/json" },
  });
  assert.equal(rusak.status, 400);
  assert.match(rusak.contentType, /^application\/json/);
  assert.deepEqual(rusak.payload, { message: "Body JSON tidak valid" });

  const bukanJson = await panggil("/hello", {
    method: "POST",
    raw: "nama=Teks",
    headers: { "Content-Type": "text/plain" },
  });
  assert.equal(bukanJson.status, 400);
  assert.deepEqual(bukanJson.payload, {
    message: "nama wajib berupa teks dan tidak boleh kosong",
  });

  const daftar = await panggil("/hello");
  assert.deepEqual(
    daftar.payload.data.map((mahasiswa) => mahasiswa.id),
    [1, 2, 4, 5],
    "ID tidak bereaksi terhadap request yang gagal",
  );
});
