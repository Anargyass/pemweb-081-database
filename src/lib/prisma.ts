import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

// Satu instance PrismaClient untuk seluruh aplikasi.
// Prisma 7 wajib memakai driver adapter; di sini PostgreSQL lewat `pg`
// (kompatibel dengan Neon melalui connection string ber-"-pooler").
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "DATABASE_URL belum diisi. Salin .env.example menjadi .env lalu isi connection string Neon.",
  );
}

const adapter = new PrismaPg({ connectionString });

export const prisma = new PrismaClient({ adapter });
