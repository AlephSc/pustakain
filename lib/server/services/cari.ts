import { z } from "zod";
import type { SessionUser } from "@/lib/types";
import { assertActorRole } from "../auth";
import { AppError } from "../errors";
import { dateString, parseInput } from "../validate";
import { listAnggota } from "./anggota";
import { listBuku } from "./buku";
import { listTransaksi } from "./transaksi";

const cariSchema = z.object({
  tipe: z.enum(["buku", "anggota", "transaksi"]).default("buku"),
  q: z.string().trim().max(100).optional().nullable(),
  status: z.string().trim().max(30).optional().nullable(),
  dari: dateString.optional().nullable(),
  sampai: dateString.optional().nullable(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
});

/**
 * Pencarian untuk kondisi tertentu sesuai tabel fitur SPK P4:
 * - buku: judul/kode/penulis + kondisi tersedia / habis / aktif / nonaktif
 * - anggota (khusus admin): nis/nama/kelas + aktif/nonaktif
 * - transaksi: kode/judul/siswa + status dipinjam/dikembalikan + rentang tanggal pinjam
 */
export async function cariKondisiTertentu(actor: SessionUser, input: unknown = {}) {
  assertActorRole(actor, "admin", "siswa");
  const data = parseInput(cariSchema, input);

  if (data.tipe === "anggota") {
    if (actor.role !== "admin") {
      throw new AppError(403, "FORBIDDEN", "Pencarian data anggota hanya diizinkan untuk admin.");
    }
    const status = data.status === "aktif" || data.status === "nonaktif" ? data.status : "semua";
    const result = await listAnggota(actor, { q: data.q, status, page: data.page, limit: data.limit });
    return { tipe: "anggota" as const, ...result };
  }

  if (data.tipe === "transaksi") {
    const status = data.status === "dipinjam" || data.status === "dikembalikan" ? data.status : undefined;
    const result = await listTransaksi(actor, {
      q: data.q,
      status,
      dari: data.dari,
      sampai: data.sampai,
      page: data.page,
      limit: data.limit,
    });
    return { tipe: "transaksi" as const, ...result };
  }

  const kondisi =
    data.status === "tersedia" || data.status === "habis" || data.status === "aktif" || data.status === "nonaktif"
      ? data.status
      : "semua";
  const result = await listBuku(actor, { q: data.q, kondisi, page: data.page, limit: data.limit });
  return { tipe: "buku" as const, ...result };
}
