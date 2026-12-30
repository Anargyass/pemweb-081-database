import type { Request, Response } from "express";
import { prisma } from "../lib/prisma.js";

const PESAN_NAMA_TIDAK_VALID = "nama wajib berupa teks dan tidak boleh kosong";
const PESAN_TIDAK_DITEMUKAN = "Data tidak ditemukan";

function namaValid(body: unknown): string | null {
  const nama = (body as { nama?: unknown } | undefined)?.nama;
  if (typeof nama !== "string" || nama.trim() === "") return null;
  return nama.trim();
}

// SELECT: seluruh data mahasiswa, urut berdasarkan id.
export async function getHello(req: Request, res: Response): Promise<void> {
  const nama = typeof req.query.nama === "string" ? req.query.nama : "World";
  const daftarNama = await prisma.mahasiswa.findMany({
    orderBy: { id: "asc" },
    select: { id: true, nama: true },
  });

  res.status(200).json({
    message: `Halo, ${nama}!`,
    data: daftarNama,
  });
}

// INSERT: tambah satu mahasiswa; id dibuat otomatis oleh database.
export async function postHello(req: Request, res: Response): Promise<void> {
  const nama = namaValid(req.body);

  if (nama === null) {
    res.status(400).json({ message: PESAN_NAMA_TIDAK_VALID });
    return;
  }

  const dataBaru = await prisma.mahasiswa.create({
    data: { nama },
    select: { id: true, nama: true },
  });

  res.status(201).json({
    message: "Data berhasil ditambahkan",
    data: dataBaru,
  });
}

// UPDATE: ganti nama mahasiswa berdasarkan id.
export async function putHello(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);

  if (!Number.isInteger(id)) {
    res.status(404).json({ message: PESAN_TIDAK_DITEMUKAN });
    return;
  }

  const nama = namaValid(req.body);
  if (nama === null) {
    // Periksa dulu apakah ID ada, agar ID yang tidak ada tetap 404.
    const ada = await prisma.mahasiswa.findUnique({ where: { id }, select: { id: true } });
    if (!ada) {
      res.status(404).json({ message: PESAN_TIDAK_DITEMUKAN });
      return;
    }
    res.status(400).json({ message: PESAN_NAMA_TIDAK_VALID });
    return;
  }

  const data = await prisma.mahasiswa.updateMany({
    where: { id },
    data: { nama },
  });

  if (data.count === 0) {
    res.status(404).json({ message: PESAN_TIDAK_DITEMUKAN });
    return;
  }

  res.status(200).json({
    message: "Data berhasil diganti",
    data: { id, nama },
  });
}

// DELETE: hapus mahasiswa berdasarkan id.
export async function deleteHello(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);

  if (!Number.isInteger(id)) {
    res.status(404).json({ message: PESAN_TIDAK_DITEMUKAN });
    return;
  }

  const hasil = await prisma.mahasiswa.deleteMany({ where: { id } });

  if (hasil.count === 0) {
    res.status(404).json({ message: PESAN_TIDAK_DITEMUKAN });
    return;
  }

  res.status(200).json({
    message: "Data berhasil dihapus",
  });
}
