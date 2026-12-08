import { randomBytes } from "node:crypto";
import { z } from "zod";
import { addDaysJakarta, isoDateOnly, todayJakarta } from "@/lib/format";
import type { AdminStatistik, Pagination, SessionUser, SiswaStatistik, StatusTransaksi, TransaksiRow } from "@/lib/types";
import { assertActorRole } from "../auth";
import { query, withTransaction } from "../db";
import { AppError, mapDbError } from "../errors";
import { dateString, parseInput, STATUS_TRANSAKSI_VALUES } from "../validate";

const listSchema = z.object({
  q: z.string().trim().max(100).optional().nullable(),
  status: z.enum(STATUS_TRANSAKSI_VALUES).optional().nullable(),
  dari: dateString.optional().nullable(),
  sampai: dateString.optional().nullable(),
  anggotaId: z.coerce.number().int().positive().optional().nullable(),
  bukuId: z.coerce.number().int().positive().optional().nullable(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
});

const pinjamSchema = z.object({
  anggota_id: z.coerce.number().int().positive().optional().nullable(),
  buku_id: z.coerce.number().int("Buku tidak valid.").positive("Pilih buku terlebih dahulu."),
  tanggal_pinjam: dateString.optional().nullable(),
  tanggal_target: dateString.optional().nullable(),
  catatan: z.string().trim().max(255, "Catatan maksimal 255 karakter.").optional().nullable(),
});

const ubahSchema = z.object({
  tanggal_target: dateString.optional().nullable(),
  catatan: z.string().trim().max(255, "Catatan maksimal 255 karakter.").optional().nullable(),
  status: z.enum(STATUS_TRANSAKSI_VALUES).optional(),
  tanggal_kembali: dateString.optional().nullable(),
});

type DbRow = {
  id: number;
  kode_transaksi: string;
  anggota_id: number;
  nis: string;
  nama_anggota: string;
  kelas: string | null;
  buku_id: number;
  kode_buku: string;
  judul_buku: string;
  penulis_buku: string | null;
  tanggal_pinjam: string | Date;
  tanggal_target: string | Date | null;
  tanggal_kembali: string | Date | null;
  status: StatusTransaksi;
  dibuat_oleh: number | null;
  catatan: string | null;
  created_at: string | Date;
};

function mapRow(row: DbRow): TransaksiRow {
  return {
    id: Number(row.id),
    kode_transaksi: row.kode_transaksi,
    anggota_id: Number(row.anggota_id),
    nis: row.nis,
    nama_anggota: row.nama_anggota,
    kelas: row.kelas,
    buku_id: Number(row.buku_id),
    kode_buku: row.kode_buku,
    judul_buku: row.judul_buku,
    penulis_buku: row.penulis_buku,
    tanggal_pinjam: isoDateOnly(row.tanggal_pinjam) ?? todayJakarta(),
    tanggal_target: isoDateOnly(row.tanggal_target),
    tanggal_kembali: isoDateOnly(row.tanggal_kembali),
    status: row.status,
    dibuat_oleh: row.dibuat_oleh !== null && row.dibuat_oleh !== undefined ? Number(row.dibuat_oleh) : null,
    catatan: row.catatan,
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : new Date(row.created_at).toISOString(),
  };
}

const SELECT = `
  select t.id, t.kode_transaksi, t.anggota_id, a.nis, a.nama as nama_anggota, a.kelas,
         t.buku_id, b.kode_buku, b.judul as judul_buku, b.penulis as penulis_buku,
         t.tanggal_pinjam, t.tanggal_target, t.tanggal_kembali, t.status, t.dibuat_oleh, t.catatan, t.created_at
  from transaksi t
  join anggota a on a.id = t.anggota_id
  join buku b on b.id = t.buku_id
`;

function genKodeTransaksi(): string {
  const ymd = todayJakarta().replaceAll("-", "");
  const suffix = randomBytes(2).toString("hex").toUpperCase();
  return `TRX-${ymd}-${suffix}`;
}

export async function listTransaksi(
  actor: SessionUser,
  input: unknown = {},
): Promise<{ items: TransaksiRow[]; pagination: Pagination }> {
  assertActorRole(actor, "admin", "siswa");
  const data = parseInput(listSchema, input);
  if (data.dari && data.sampai && data.dari > data.sampai) {
    throw new AppError(400, "RENTANG_TIDAK_VALID", "Tanggal awal tidak boleh melewati tanggal akhir.");
  }

  const conditions: string[] = [];
  const values: unknown[] = [];

  if (actor.role === "siswa") {
    if (!actor.anggotaId) {
      return { items: [], pagination: { page: 1, limit: data.limit, total: 0, totalPages: 1 } };
    }
    values.push(actor.anggotaId);
    conditions.push(`t.anggota_id = $${values.length}`);
  } else if (data.anggotaId) {
    values.push(data.anggotaId);
    conditions.push(`t.anggota_id = $${values.length}`);
  }

  if (data.bukuId) {
    values.push(data.bukuId);
    conditions.push(`t.buku_id = $${values.length}`);
  }
  if (data.status) {
    values.push(data.status);
    conditions.push(`t.status = $${values.length}`);
  }
  if (data.dari) {
    values.push(data.dari);
    conditions.push(`t.tanggal_pinjam >= $${values.length}::date`);
  }
  if (data.sampai) {
    values.push(data.sampai);
    conditions.push(`t.tanggal_pinjam <= $${values.length}::date`);
  }
  if (data.q) {
    values.push(`%${data.q}%`);
    const i = values.length;
    conditions.push(
      `(t.kode_transaksi ilike $${i} or b.judul ilike $${i} or b.kode_buku ilike $${i} or a.nama ilike $${i} or a.nis ilike $${i})`,
    );
  }

  const where = conditions.length ? `where ${conditions.join(" and ")}` : "";
  const count = await query<{ n: number }>(
    `select count(*)::int as n from transaksi t join anggota a on a.id = t.anggota_id join buku b on b.id = t.buku_id ${where}`,
    values,
  );
  const total = Number(count.rows[0]?.n ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / data.limit));
  const page = Math.min(data.page, totalPages);
  const offset = (page - 1) * data.limit;

  const res = await query<DbRow>(
    `${SELECT} ${where} order by t.tanggal_pinjam desc, t.id desc limit $${values.length + 1} offset $${values.length + 2}`,
    [...values, data.limit, offset],
  );

  return {
    items: res.rows.map(mapRow),
    pagination: { page, limit: data.limit, total, totalPages },
  };
}

export async function getTransaksi(actor: SessionUser, id: number): Promise<TransaksiRow> {
  assertActorRole(actor, "admin", "siswa");
  const values: unknown[] = [id];
  let where = "where t.id = $1";
  if (actor.role === "siswa") {
    if (!actor.anggotaId) throw new AppError(403, "FORBIDDEN", "Akun ini belum terdaftar sebagai anggota.");
    values.push(actor.anggotaId);
    where += " and t.anggota_id = $2";
  }
  const res = await query<DbRow>(`${SELECT} ${where} limit 1`, values);
  const row = res.rows[0];
  if (!row) throw new AppError(404, "TIDAK_DITEMUKAN", "Transaksi tidak ditemukan.");
  return mapRow(row);
}

/** Peminjaman buku atomik dengan row lock FOR UPDATE agar tersedia tidak pernah negatif. */
export async function pinjamBuku(actor: SessionUser, input: unknown): Promise<TransaksiRow> {
  assertActorRole(actor, "admin", "siswa");
  const data = parseInput(pinjamSchema, input);

  let targetAnggotaId: number;
  if (actor.role === "siswa") {
    if (!actor.anggotaId) {
      throw new AppError(403, "BELUM_ANGGOTA", "Akun Anda belum terhubung dengan data anggota perpustakaan.");
    }
    if (data.anggota_id && data.anggota_id !== actor.anggotaId) {
      throw new AppError(403, "FORBIDDEN", "Siswa hanya boleh meminjam atas nama dirinya sendiri.");
    }
    targetAnggotaId = actor.anggotaId;
  } else {
    if (!data.anggota_id) {
      throw new AppError(400, "VALIDASI", "Pilih anggota yang meminjam buku.");
    }
    targetAnggotaId = data.anggota_id;
  }

  const tanggalPinjam = data.tanggal_pinjam || todayJakarta();
  const tanggalTarget = data.tanggal_target === undefined ? addDaysJakarta(7, tanggalPinjam) : data.tanggal_target;

  try {
    return await withTransaction(async (tx) => {
      const anggotaRes = await tx.query<{ id: number; nis: string; aktif: boolean }>(
        "select id, nis, aktif from anggota where id = $1 for update",
        [targetAnggotaId],
      );
      const anggota = anggotaRes.rows[0];
      if (!anggota) throw new AppError(404, "ANGGOTA_TIDAK_ADA", "Anggota tidak ditemukan.");
      if (!anggota.aktif) throw new AppError(409, "ANGGOTA_NONAKTIF", "Anggota sedang nonaktif dan tidak dapat meminjam.");

      const bukuRes = await tx.query<{ id: number; kode_buku: string; stok: number; tersedia: number; aktif: boolean }>(
        "select id, kode_buku, stok, tersedia, aktif from buku where id = $1 for update",
        [data.buku_id],
      );
      const buku = bukuRes.rows[0];
      if (!buku) throw new AppError(404, "BUKU_TIDAK_ADA", "Buku tidak ditemukan.");
      if (!buku.aktif) throw new AppError(409, "BUKU_NONAKTIF", "Buku sedang dinonaktifkan dari sirkulasi.");
      if (Number(buku.tersedia) <= 0) {
        throw new AppError(409, "STOK_HABIS", `Stok tersedia untuk buku ${buku.kode_buku} sedang habis (0).`);
      }

      const kode = genKodeTransaksi();
      await tx.query("update buku set tersedia = tersedia - 1 where id = $1", [buku.id]);

      const trxRes = await tx.query<{ id: number }>(
        `insert into transaksi (kode_transaksi, anggota_id, buku_id, tanggal_pinjam, tanggal_target, status, dibuat_oleh, catatan)
         values ($1, $2, $3, $4::date, $5::date, 'dipinjam', $6, $7)
         returning id`,
        [kode, anggota.id, buku.id, tanggalPinjam, tanggalTarget, actor.id, data.catatan || null],
      );

      await tx.query("insert into log_aktivitas (user_id, aktivitas) values ($1, $2)", [
        actor.id,
        `Pinjam buku ${buku.kode_buku} (${kode}) oleh NIS ${anggota.nis}`.slice(0, 100),
      ]);

      const row = await tx.query<DbRow>(`${SELECT} where t.id = $1 limit 1`, [trxRes.rows[0].id]);
      return mapRow(row.rows[0]);
    });
  } catch (error) {
    const mapped = mapDbError(error);
    if (mapped) throw mapped;
    throw error;
  }
}

/** Pengembalian buku atomik; menolak pengembalian ganda agar tersedia <= stok tetap terjaga. */
export async function kembalikanBuku(
  actor: SessionUser,
  id: number,
  input: unknown = {},
): Promise<TransaksiRow> {
  assertActorRole(actor, "admin", "siswa");
  const parsed = parseInput(
    z.object({
      catatan: z.string().trim().max(255).optional().nullable(),
      tanggal_kembali: dateString.optional().nullable(),
    }),
    input,
  );
  const tanggalKembali = parsed.tanggal_kembali || todayJakarta();

  return withTransaction(async (tx) => {
    const trxRes = await tx.query<{
      id: number;
      kode_transaksi: string;
      anggota_id: number;
      buku_id: number;
      status: StatusTransaksi;
      catatan: string | null;
    }>("select id, kode_transaksi, anggota_id, buku_id, status, catatan from transaksi where id = $1 for update", [
      id,
    ]);
    const trx = trxRes.rows[0];
    if (!trx) throw new AppError(404, "TIDAK_DITEMUKAN", "Transaksi tidak ditemukan.");

    if (actor.role === "siswa" && trx.anggota_id !== actor.anggotaId) {
      throw new AppError(403, "FORBIDDEN", "Anda hanya boleh mengembalikan buku milik Anda sendiri.");
    }
    if (trx.status !== "dipinjam") {
      throw new AppError(409, "SUDAH_DIKEMBALIKAN", "Transaksi ini sudah berstatus dikembalikan.");
    }

    const bukuRes = await tx.query<{ id: number; kode_buku: string; stok: number; tersedia: number }>(
      "select id, kode_buku, stok, tersedia from buku where id = $1 for update",
      [trx.buku_id],
    );
    const buku = bukuRes.rows[0];
    if (!buku) throw new AppError(404, "BUKU_TIDAK_ADA", "Data buku transaksi tidak ditemukan.");

    const nextTersedia = Math.min(Number(buku.stok), Number(buku.tersedia) + 1);
    await tx.query("update buku set tersedia = $1 where id = $2", [nextTersedia, buku.id]);
    await tx.query(
      "update transaksi set status = 'dikembalikan', tanggal_kembali = $1::date, catatan = $2 where id = $3",
      [tanggalKembali, parsed.catatan !== undefined ? parsed.catatan || null : trx.catatan, trx.id],
    );

    await tx.query("insert into log_aktivitas (user_id, aktivitas) values ($1, $2)", [
      actor.id,
      `Kembalikan buku ${buku.kode_buku} (${trx.kode_transaksi})`.slice(0, 100),
    ]);

    const row = await tx.query<DbRow>(`${SELECT} where t.id = $1 limit 1`, [trx.id]);
    return mapRow(row.rows[0]);
  });
}

export async function updateTransaksi(actor: SessionUser, id: number, input: unknown): Promise<TransaksiRow> {
  assertActorRole(actor, "admin");
  const data = parseInput(ubahSchema, input);
  if (Object.keys(data).length === 0) {
    throw new AppError(400, "TIDAK_ADA_PERUBAHAN", "Tidak ada perubahan transaksi.");
  }

  return withTransaction(async (tx) => {
    const trxRes = await tx.query<{
      id: number;
      kode_transaksi: string;
      buku_id: number;
      status: StatusTransaksi;
      tanggal_target: string | Date | null;
      tanggal_kembali: string | Date | null;
      catatan: string | null;
    }>("select id, kode_transaksi, buku_id, status, tanggal_target, tanggal_kembali, catatan from transaksi where id = $1 for update", [
      id,
    ]);
    const trx = trxRes.rows[0];
    if (!trx) throw new AppError(404, "TIDAK_DITEMUKAN", "Transaksi tidak ditemukan.");

    const nextStatus = data.status ?? trx.status;
    if (nextStatus !== trx.status) {
      const bukuRes = await tx.query<{ id: number; stok: number; tersedia: number }>(
        "select id, stok, tersedia from buku where id = $1 for update",
        [trx.buku_id],
      );
      const buku = bukuRes.rows[0];
      if (!buku) throw new AppError(404, "BUKU_TIDAK_ADA", "Buku tidak ditemukan.");

      if (trx.status === "dipinjam" && nextStatus === "dikembalikan") {
        await tx.query("update buku set tersedia = $1 where id = $2", [
          Math.min(Number(buku.stok), Number(buku.tersedia) + 1),
          buku.id,
        ]);
      } else if (trx.status === "dikembalikan" && nextStatus === "dipinjam") {
        if (Number(buku.tersedia) <= 0) {
          throw new AppError(409, "STOK_HABIS", "Stok buku habis sehingga status tidak bisa dikembalikan ke dipinjam.");
        }
        await tx.query("update buku set tersedia = tersedia - 1 where id = $1", [buku.id]);
      }
    }

    const nextTarget =
      data.tanggal_target !== undefined ? data.tanggal_target : isoDateOnly(trx.tanggal_target);
    const nextKembali =
      nextStatus === "dipinjam"
        ? null
        : data.tanggal_kembali !== undefined
          ? data.tanggal_kembali || todayJakarta()
          : isoDateOnly(trx.tanggal_kembali) || todayJakarta();
    const nextCatatan = data.catatan !== undefined ? data.catatan || null : trx.catatan;

    await tx.query(
      "update transaksi set status = $1, tanggal_target = $2::date, tanggal_kembali = $3::date, catatan = $4 where id = $5",
      [nextStatus, nextTarget, nextKembali, nextCatatan, id],
    );

    await tx.query("insert into log_aktivitas (user_id, aktivitas) values ($1, $2)", [
      actor.id,
      `Ubah transaksi ${trx.kode_transaksi} (${nextStatus})`.slice(0, 100),
    ]);

    const row = await tx.query<DbRow>(`${SELECT} where t.id = $1 limit 1`, [id]);
    return mapRow(row.rows[0]);
  });
}

export async function deleteTransaksi(actor: SessionUser, id: number): Promise<{ deleted: true; id: number }> {
  assertActorRole(actor, "admin");
  return withTransaction(async (tx) => {
    const trxRes = await tx.query<{ id: number; kode_transaksi: string; buku_id: number; status: StatusTransaksi }>(
      "select id, kode_transaksi, buku_id, status from transaksi where id = $1 for update",
      [id],
    );
    const trx = trxRes.rows[0];
    if (!trx) throw new AppError(404, "TIDAK_DITEMUKAN", "Transaksi tidak ditemukan.");

    if (trx.status === "dipinjam") {
      const bukuRes = await tx.query<{ id: number; stok: number; tersedia: number }>(
        "select id, stok, tersedia from buku where id = $1 for update",
        [trx.buku_id],
      );
      const buku = bukuRes.rows[0];
      if (buku) {
        await tx.query("update buku set tersedia = $1 where id = $2", [
          Math.min(Number(buku.stok), Number(buku.tersedia) + 1),
          buku.id,
        ]);
      }
    }

    await tx.query("delete from transaksi where id = $1", [id]);
    await tx.query("insert into log_aktivitas (user_id, aktivitas) values ($1, $2)", [
      actor.id,
      `Hapus transaksi ${trx.kode_transaksi}`.slice(0, 100),
    ]);
    return { deleted: true, id };
  });
}

export async function getStatistikAdmin(actor: SessionUser): Promise<AdminStatistik> {
  assertActorRole(actor, "admin");
  const res = await query<{
    total_judul: number;
    total_stok: number;
    total_tersedia: number;
    buku_habis: number;
    anggota_aktif: number;
    pinjaman_aktif: number;
    sudah_dikembalikan: number;
    total_transaksi: number;
  }>(`
    select
      (select count(*)::int from buku where aktif = true) as total_judul,
      (select coalesce(sum(stok), 0)::int from buku where aktif = true) as total_stok,
      (select coalesce(sum(tersedia), 0)::int from buku where aktif = true) as total_tersedia,
      (select count(*)::int from buku where aktif = true and tersedia = 0) as buku_habis,
      (select count(*)::int from anggota where aktif = true) as anggota_aktif,
      (select count(*)::int from transaksi where status = 'dipinjam') as pinjaman_aktif,
      (select count(*)::int from transaksi where status = 'dikembalikan') as sudah_dikembalikan,
      (select count(*)::int from transaksi) as total_transaksi
  `);
  const r = res.rows[0];
  return {
    totalJudulBuku: Number(r?.total_judul ?? 0),
    totalStokBuku: Number(r?.total_stok ?? 0),
    totalTersediaBuku: Number(r?.total_tersedia ?? 0),
    bukuHabis: Number(r?.buku_habis ?? 0),
    totalAnggotaAktif: Number(r?.anggota_aktif ?? 0),
    pinjamanAktif: Number(r?.pinjaman_aktif ?? 0),
    sudahDikembalikan: Number(r?.sudah_dikembalikan ?? 0),
    totalTransaksi: Number(r?.total_transaksi ?? 0),
  };
}

export async function getStatistikSiswa(actor: SessionUser): Promise<SiswaStatistik> {
  assertActorRole(actor, "siswa");
  const res = await query<{
    pinjaman_aktif: number;
    sudah_dikembalikan: number;
    total_transaksi: number;
    buku_tersedia: number;
  }>(
    `select
       (select count(*)::int from transaksi where anggota_id = $1 and status = 'dipinjam') as pinjaman_aktif,
       (select count(*)::int from transaksi where anggota_id = $1 and status = 'dikembalikan') as sudah_dikembalikan,
       (select count(*)::int from transaksi where anggota_id = $1) as total_transaksi,
       (select count(*)::int from buku where aktif = true and tersedia > 0) as buku_tersedia`,
    [actor.anggotaId ?? -1],
  );
  const r = res.rows[0];
  return {
    pinjamanAktif: Number(r?.pinjaman_aktif ?? 0),
    sudahDikembalikan: Number(r?.sudah_dikembalikan ?? 0),
    totalTransaksi: Number(r?.total_transaksi ?? 0),
    bukuTersedia: Number(r?.buku_tersedia ?? 0),
  };
}
