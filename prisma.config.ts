import "dotenv/config";
import { defineConfig } from "prisma/config";

// Prisma CLI (migrate, db push, studio, db seed) memakai koneksi langsung ke
// Neon (DIRECT_URL, tanpa "-pooler"). Aplikasi saat berjalan tetap memakai
// DATABASE_URL (pooler) melalui src/lib/prisma.ts.
// Fallback ke DATABASE_URL / string kosong supaya `prisma generate`
// (postinstall, build di Vercel) tidak gagal saat env belum tersedia.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
