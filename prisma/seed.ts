import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";

// Data awal: Budi (id 1) dan Siti (id 2), sama seperti versi array sebelumnya.
// Seed bersifat idempoten: aman dijalankan berulang kali.
const DATA_AWAL = [
  { id: 1, nama: "Budi" },
  { id: 2, nama: "Siti" },
];

const adapter = new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

for (const mahasiswa of DATA_AWAL) {
  await prisma.mahasiswa.upsert({
    where: { id: mahasiswa.id },
    update: { nama: mahasiswa.nama },
    create: mahasiswa,
  });
}

// Sinkronkan sequence AUTO_INCREMENT agar id berikutnya tidak bentrok.
await prisma.$queryRaw`SELECT setval(pg_get_serial_sequence('mahasiswa', 'id'), GREATEST((SELECT COALESCE(MAX(id), 1) FROM mahasiswa), 1))`;

const jumlah = await prisma.mahasiswa.count();
console.log(`Seed selesai: ${jumlah} mahasiswa di tabel.`);

await prisma.$disconnect();
