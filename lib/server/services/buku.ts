import { z } from "zod";
import type { BukuRow, Pagination, SessionUser } from "@/lib/types";
import { assertActorRole } from "../auth";
import { query, withTransaction } from "../db";
import { AppError, mapDbError } from "../errors";
import { parseInput } from "../validate";

const listSchema = z.object({
  q: z.string().trim().max(100).optional().nullable(),
  kondisi: z.enum(["semua", "tersedia", "habis", "aktif", "nonaktif"]).default("semua"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
});

const buatSchema = z.object({
  kode_buku: z.string().trim().min(2, "Kode buku minimal 2 karakter.").max(20, "Kode buku maksimal 20 karakter."),
  judul: z.string().trim().min(1, "Judul buku wajib diisi.").max(100, "Judul maksimal 100 karakter."),
  penulis: z.string().trim().max(50, "Penulis maksimal 50 karakter.").optional().nullable(),
  penerbit: z.string().trim().max(50, "Penerbit maksimal 50 karakter.").optional().nullable(),
  tahun: z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? null : v),
    z.coerce.number().int().min(1900, "Tahun minimal 1900.").max(2100, "Tahun maksimal 2100.").nullable(),
  ),
  stok: z.coerce.number().int().min(0, "Stok minimal 0.").max(10000, "Stok maksimal 10.000."),
  aktif: z.boolean().default(true),
});

const ubahSchema = buatSchema.partial();

type DbRow = {
  id: number;
  kode_buku: string;
  judul: string;
  penulis: string | null;
  penerbit: string | null;
  tahun: number | null;
  stok: number;
  tersedia: number;
  aktif: boolean;
  dipinjam_aktif: number;
  created_at: string | Date;
};

function mapRow(row: DbRow): BukuRow {
  return {
    id: Number(row.id),
    kode_buku: row.kode_buku,
    judul: row.judul,
    penulis: row.penulis,
    penerbit: row.penerbit,
    tahun: row.tahun !== null && row.tahun !== undefined ? Number(row.tahun) : null,
    stok: Number(row.stok),
    tersedia: Number(row.tersedia),
    aktif: Boolean(row.aktif),
    dipinjam_aktif: Number(row.dipinjam_aktif ?? 0),
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : new Date(row.created_at).toISOString(),
  };
}

const SELECT = `
  select b.id, b.kode_buku, b.judul, b.penulis, b.penerbit, b.tahun, b.stok, b.tersedia, b.aktif, b.created_at,
         coalesce((select count(*)::int from transaksi t where t.buku_id = b.id and t.status = 'dipinjam'), 0) as dipinjam_aktif
  from buku b
`;

export async function listBuku(
  actor: SessionUser,
  input: unknown = {},
): Promise<{ items: BukuRow[]; pagination: Pagination }> {
  assertActorRole(actor, "admin", "siswa");
  const data = parseInput(listSchema, input);

  const conditions: string[] = [];
  const values: unknown[] = [];

  if (actor.role === "siswa") {
    conditions.push("b.aktif = true");
  }

  if (data.q) {
    values.push(`%${data.q}%`);
    const i = values.length;
    conditions.push(`(b.judul ilike $${i} or b.kode_buku ilike $${i} or coalesce(b.penulis, '') ilike $${i} or coalesce(b.penerbit, '') ilike $${i})`);
  }

  if (data.kondisi === "tersedia") conditions.push("b.tersedia > 0");
  else if (data.kondisi === "habis") conditions.push("b.tersedia = 0");
  else if (data.kondisi === "aktif" && actor.role === "admin") conditions.push("b.aktif = true");
  else if (data.kondisi === "nonaktif" && actor.role === "admin") conditions.push("b.aktif = false");

  const where = conditions.length ? `where ${conditions.join(" and ")}` : "";
  const count = await query<{ n: number }>(`select count(*)::int as n from buku b ${where}`, values);
  const total = Number(count.rows[0]?.n ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / data.limit));
  const page = Math.min(data.page, totalPages);
  const offset = (page - 1) * data.limit;

  const res = await query<DbRow>(
    `${SELECT} ${where} order by b.judul asc, b.id asc limit $${values.length + 1} offset $${values.length + 2}`,
    [...values, data.limit, offset],
  );

  return {
    items: res.rows.map(mapRow),
    pagination: { page, limit: data.limit, total, totalPages },
  };
}

export async function getBuku(actor: SessionUser, id: number): Promise<BukuRow> {
  assertActorRole(actor, "admin", "siswa");
  const where = actor.role === "siswa" ? "where b.id = $1 and b.aktif = true" : "where b.id = $1";
  const res = await query<DbRow>(`${SELECT} ${where} limit 1`, [id]);
  const row = res.rows[0];
  if (!row) throw new AppError(404, "TIDAK_DITEMUKAN", "Buku tidak ditemukan.");
  return mapRow(row);
}

export async function createBuku(actor: SessionUser, input: unknown): Promise<BukuRow> {
  assertActorRole(actor, "admin");
  const data = parseInput(buatSchema, input);
  const kode = data.kode_buku.toUpperCase();

  try {
    return await withTransaction(async (tx) => {
      const inserted = await tx.query<{ id: number }>(
        `insert into buku (kode_buku, judul, penulis, penerbit, tahun, stok, tersedia, aktif)
         values ($1, $2, $3, $4, $5, $6, $6, $7)
         returning id`,
        [kode, data.judul, data.penulis || null, data.penerbit || null, data.tahun ?? null, data.stok, data.aktif],
      );
      await tx.query("insert into log_aktivitas (user_id, aktivitas) values ($1, $2)", [
        actor.id,
        `Tambah buku ${kode} - ${data.judul}`.slice(0, 100),
      ]);
      const row = await tx.query<DbRow>(`${SELECT} where b.id = $1 limit 1`, [inserted.rows[0].id]);
      return mapRow(row.rows[0]);
    });
  } catch (error) {
    const mapped = mapDbError(error);
    if (mapped) throw mapped;
    throw error;
  }
}

export async function updateBuku(actor: SessionUser, id: number, input: unknown): Promise<BukuRow> {
  assertActorRole(actor, "admin");
  const data = parseInput(ubahSchema, input);
  if (Object.keys(data).length === 0) {
    throw new AppError(400, "TIDAK_ADA_PERUBAHAN", "Tidak ada data buku yang diubah.");
  }

  try {
    return await withTransaction(async (tx) => {
      const cur = await tx.query<{
        id: number;
        kode_buku: string;
        judul: string;
        penulis: string | null;
        penerbit: string | null;
        tahun: number | null;
        stok: number;
        tersedia: number;
        aktif: boolean;
      }>("select id, kode_buku, judul, penulis, penerbit, tahun, stok, tersedia, aktif from buku where id = $1 for update", [
        id,
      ]);
      const prev = cur.rows[0];
      if (!prev) throw new AppError(404, "TIDAK_DITEMUKAN", "Buku tidak ditemukan.");

      const activeLoans = await tx.query<{ n: number }>(
        "select count(*)::int as n from transaksi where buku_id = $1 and status = 'dipinjam'",
        [id],
      );
      const dipinjam = Number(activeLoans.rows[0]?.n ?? 0);

      const nextStok = data.stok !== undefined ? data.stok : Number(prev.stok);
      if (nextStok < dipinjam) {
        throw new AppError(
          409,
          "STOK_KURANG",
          `Stok tidak boleh kurang dari ${dipinjam} karena masih ada ${dipinjam} eksemplar yang sedang dipinjam.`,
        );
      }
      const nextTersedia = nextStok - dipinjam;
      const nextKode = data.kode_buku !== undefined ? data.kode_buku.toUpperCase() : prev.kode_buku;

      await tx.query(
        `update buku
         set kode_buku = $1,
             judul = $2,
             penulis = $3,
             penerbit = $4,
             tahun = $5,
             stok = $6,
             tersedia = $7,
             aktif = $8
         where id = $9`,
        [
          nextKode,
          data.judul !== undefined ? data.judul : prev.judul,
          data.penulis !== undefined ? data.penulis || null : prev.penulis,
          data.penerbit !== undefined ? data.penerbit || null : prev.penerbit,
          data.tahun !== undefined ? data.tahun : prev.tahun,
          nextStok,
          nextTersedia,
          data.aktif !== undefined ? data.aktif : prev.aktif,
          id,
        ],
      );

      await tx.query("insert into log_aktivitas (user_id, aktivitas) values ($1, $2)", [
        actor.id,
        `Ubah buku ${nextKode}`.slice(0, 100),
      ]);

      const updated = await tx.query<DbRow>(`${SELECT} where b.id = $1 limit 1`, [id]);
      return mapRow(updated.rows[0]);
    });
  } catch (error) {
    const mapped = mapDbError(error);
    if (mapped) throw mapped;
    throw error;
  }
}

export async function deleteBuku(actor: SessionUser, id: number): Promise<{ deleted: true; id: number }> {
  assertActorRole(actor, "admin");
  try {
    return await withTransaction(async (tx) => {
      const existing = await tx.query<{ id: number; kode_buku: string }>(
        "select id, kode_buku from buku where id = $1 for update",
        [id],
      );
      const row = existing.rows[0];
      if (!row) throw new AppError(404, "TIDAK_DITEMUKAN", "Buku tidak ditemukan.");

      await tx.query("delete from buku where id = $1", [id]);
      await tx.query("insert into log_aktivitas (user_id, aktivitas) values ($1, $2)", [
        actor.id,
        `Hapus buku ${row.kode_buku}`.slice(0, 100),
      ]);
      return { deleted: true, id };
    });
  } catch (error) {
    const mapped = mapDbError(error);
    if (mapped) throw mapped;
    throw error;
  }
}
