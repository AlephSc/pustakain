import { z } from "zod";
import type { AnggotaRow, Pagination, SessionUser } from "@/lib/types";
import { assertActorRole, hashPassword } from "../auth";
import { query, withTransaction } from "../db";
import { AppError, mapDbError } from "../errors";
import { parseInput } from "../validate";

const listSchema = z.object({
  q: z.string().trim().max(100).optional().nullable(),
  kelas: z.string().trim().max(20).optional().nullable(),
  status: z.enum(["semua", "aktif", "nonaktif"]).default("semua"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
});

const buatSchema = z.object({
  nis: z.string().trim().regex(/^[a-zA-Z0-9-]{3,15}$/, "NIS harus 3–15 karakter (angka atau huruf)."),
  nama: z.string().trim().min(2, "Nama minimal 2 karakter.").max(50, "Nama maksimal 50 karakter."),
  kelas: z.string().trim().max(20, "Kelas maksimal 20 karakter.").optional().nullable(),
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]{3,50}$/, "Username minimal 3 karakter.")
    .optional()
    .nullable(),
  password: z.string().min(6, "Kata sandi minimal 6 karakter.").max(200).optional().nullable(),
  aktif: z.boolean().default(true),
});

const ubahSchema = buatSchema.partial();

type DbRow = {
  id: number;
  nis: string;
  nama: string;
  kelas: string | null;
  user_id: number | null;
  username: string | null;
  aktif: boolean;
  pinjaman_aktif: number;
  total_transaksi: number;
  created_at: string | Date;
};

function mapRow(row: DbRow): AnggotaRow {
  return {
    id: Number(row.id),
    nis: row.nis,
    nama: row.nama,
    kelas: row.kelas,
    user_id: row.user_id !== null && row.user_id !== undefined ? Number(row.user_id) : null,
    username: row.username ?? null,
    aktif: Boolean(row.aktif),
    pinjaman_aktif: Number(row.pinjaman_aktif ?? 0),
    total_transaksi: Number(row.total_transaksi ?? 0),
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : new Date(row.created_at).toISOString(),
  };
}

const SELECT = `
  select a.id, a.nis, a.nama, a.kelas, a.user_id, u.username, a.aktif, a.created_at,
         coalesce((select count(*)::int from transaksi t where t.anggota_id = a.id and t.status = 'dipinjam'), 0) as pinjaman_aktif,
         coalesce((select count(*)::int from transaksi t where t.anggota_id = a.id), 0) as total_transaksi
  from anggota a
  left join users u on u.id = a.user_id
`;

export async function listAnggota(
  actor: SessionUser,
  input: unknown = {},
): Promise<{ items: AnggotaRow[]; pagination: Pagination }> {
  assertActorRole(actor, "admin");
  const data = parseInput(listSchema, input);

  const conditions: string[] = [];
  const values: unknown[] = [];

  if (data.q) {
    values.push(`%${data.q}%`);
    const i = values.length;
    conditions.push(`(a.nis ilike $${i} or a.nama ilike $${i} or coalesce(a.kelas, '') ilike $${i} or coalesce(u.username, '') ilike $${i})`);
  }
  if (data.kelas) {
    values.push(`%${data.kelas}%`);
    conditions.push(`coalesce(a.kelas, '') ilike $${values.length}`);
  }
  if (data.status === "aktif") conditions.push("a.aktif = true");
  else if (data.status === "nonaktif") conditions.push("a.aktif = false");

  const where = conditions.length ? `where ${conditions.join(" and ")}` : "";
  const count = await query<{ n: number }>(
    `select count(*)::int as n from anggota a left join users u on u.id = a.user_id ${where}`,
    values,
  );
  const total = Number(count.rows[0]?.n ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / data.limit));
  const page = Math.min(data.page, totalPages);
  const offset = (page - 1) * data.limit;

  const res = await query<DbRow>(
    `${SELECT} ${where} order by a.nama asc, a.id asc limit $${values.length + 1} offset $${values.length + 2}`,
    [...values, data.limit, offset],
  );

  return {
    items: res.rows.map(mapRow),
    pagination: { page, limit: data.limit, total, totalPages },
  };
}

export async function getAnggota(actor: SessionUser, id: number): Promise<AnggotaRow> {
  assertActorRole(actor, "admin");
  const res = await query<DbRow>(`${SELECT} where a.id = $1 limit 1`, [id]);
  const row = res.rows[0];
  if (!row) throw new AppError(404, "TIDAK_DITEMUKAN", "Anggota tidak ditemukan.");
  return mapRow(row);
}

export async function createAnggota(actor: SessionUser, input: unknown): Promise<AnggotaRow> {
  assertActorRole(actor, "admin");
  const data = parseInput(buatSchema, input);

  if (data.username && !data.password) {
    throw new AppError(400, "VALIDASI", "Kata sandi wajib diisi jika membuat akun login anggota.");
  }

  try {
    return await withTransaction(async (tx) => {
      let userId: number | null = null;
      if (data.username && data.password) {
        // Akun dibuat aktif; status keanggotaan disimpan di anggota.aktif agar
        // penolakan login konsisten sebagai 403 NONAKTIF.
        const uRes = await tx.query<{ id: number }>(
          "insert into users (username, password, role, aktif) values ($1, $2, 'siswa', true) returning id",
          [data.username.toLowerCase(), hashPassword(data.password)],
        );
        userId = Number(uRes.rows[0].id);
      }

      const aRes = await tx.query<{ id: number }>(
        "insert into anggota (nis, nama, kelas, user_id, aktif) values ($1, $2, $3, $4, $5) returning id",
        [data.nis, data.nama, data.kelas || null, userId, data.aktif],
      );

      await tx.query("insert into log_aktivitas (user_id, aktivitas) values ($1, $2)", [
        actor.id,
        `Tambah anggota NIS ${data.nis} - ${data.nama}`.slice(0, 100),
      ]);

      const row = await tx.query<DbRow>(`${SELECT} where a.id = $1 limit 1`, [aRes.rows[0].id]);
      return mapRow(row.rows[0]);
    });
  } catch (error) {
    const mapped = mapDbError(error);
    if (mapped) throw mapped;
    throw error;
  }
}

export async function updateAnggota(actor: SessionUser, id: number, input: unknown): Promise<AnggotaRow> {
  assertActorRole(actor, "admin");
  const data = parseInput(ubahSchema, input);
  if (Object.keys(data).length === 0) {
    throw new AppError(400, "TIDAK_ADA_PERUBAHAN", "Tidak ada data anggota yang diubah.");
  }

  try {
    return await withTransaction(async (tx) => {
      const cur = await tx.query<{
        id: number;
        nis: string;
        nama: string;
        kelas: string | null;
        user_id: number | null;
        aktif: boolean;
      }>("select id, nis, nama, kelas, user_id, aktif from anggota where id = $1 for update", [id]);
      const prev = cur.rows[0];
      if (!prev) throw new AppError(404, "TIDAK_DITEMUKAN", "Anggota tidak ditemukan.");

      const nextNis = data.nis !== undefined ? data.nis : prev.nis;
      const nextAktif = data.aktif !== undefined ? data.aktif : prev.aktif;
      let nextUserId = prev.user_id;

      if (prev.user_id) {
        // `aktif` adalah status keanggotaan (anggota.aktif), bukan status akun.
        // Akun sengaja dibiarkan aktif supaya login ditolak dengan 403 NONAKTIF
        // (pesan jelas) alih-alih 401 INVALID_CREDENTIALS (disangka sandi salah).
        if (data.password) {
          // Cabut semua sesi lama saat kata sandi diganti.
          await tx.query("update users set password = $1, session_version = session_version + 1 where id = $2", [
            hashPassword(data.password),
            prev.user_id,
          ]);
        }
        if (data.username) {
          await tx.query("update users set username = $1 where id = $2", [
            data.username.toLowerCase(),
            prev.user_id,
          ]);
        }
      } else if (data.username && data.password) {
        const uRes = await tx.query<{ id: number }>(
          "insert into users (username, password, role, aktif) values ($1, $2, 'siswa', $3) returning id",
          [data.username.toLowerCase(), hashPassword(data.password), nextAktif],
        );
        nextUserId = Number(uRes.rows[0].id);
      }

      await tx.query(
        "update anggota set nis = $1, nama = $2, kelas = $3, user_id = $4, aktif = $5 where id = $6",
        [
          nextNis,
          data.nama !== undefined ? data.nama : prev.nama,
          data.kelas !== undefined ? data.kelas || null : prev.kelas,
          nextUserId,
          nextAktif,
          id,
        ],
      );

      await tx.query("insert into log_aktivitas (user_id, aktivitas) values ($1, $2)", [
        actor.id,
        `Ubah anggota NIS ${nextNis}`.slice(0, 100),
      ]);

      const row = await tx.query<DbRow>(`${SELECT} where a.id = $1 limit 1`, [id]);
      return mapRow(row.rows[0]);
    });
  } catch (error) {
    const mapped = mapDbError(error);
    if (mapped) throw mapped;
    throw error;
  }
}

export async function deleteAnggota(actor: SessionUser, id: number): Promise<{ deleted: true; id: number }> {
  assertActorRole(actor, "admin");
  try {
    return await withTransaction(async (tx) => {
      const existing = await tx.query<{ id: number; nis: string; user_id: number | null }>(
        "select id, nis, user_id from anggota where id = $1 for update",
        [id],
      );
      const row = existing.rows[0];
      if (!row) throw new AppError(404, "TIDAK_DITEMUKAN", "Anggota tidak ditemukan.");

      await tx.query("delete from anggota where id = $1", [id]);
      if (row.user_id) {
        await tx.query("delete from users where id = $1 and role = 'siswa'", [row.user_id]);
      }
      await tx.query("insert into log_aktivitas (user_id, aktivitas) values ($1, $2)", [
        actor.id,
        `Hapus anggota NIS ${row.nis}`.slice(0, 100),
      ]);
      return { deleted: true, id };
    });
  } catch (error) {
    const mapped = mapDbError(error);
    if (mapped) throw mapped;
    throw error;
  }
}
