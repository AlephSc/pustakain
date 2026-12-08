import { z } from "zod";
import type { LogAktivitasRow, Pagination, Role, SessionUser } from "@/lib/types";
import { assertActorRole } from "../auth";
import { query } from "../db";
import { parseInput } from "../validate";

const listSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export async function listLog(
  actor: SessionUser,
  input: unknown = {},
): Promise<{ items: LogAktivitasRow[]; pagination: Pagination }> {
  assertActorRole(actor, "admin");
  const data = parseInput(listSchema, input);

  const count = await query<{ n: number }>("select count(*)::int as n from log_aktivitas");
  const total = Number(count.rows[0]?.n ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / data.limit));
  const page = Math.min(data.page, totalPages);
  const offset = (page - 1) * data.limit;

  const res = await query<{
    id: number;
    user_id: number | null;
    username: string | null;
    role: Role | null;
    aktivitas: string;
    waktu: string | Date;
  }>(
    `select l.id, l.user_id, u.username, u.role, l.aktivitas, l.waktu
     from log_aktivitas l
     left join users u on u.id = l.user_id
     order by l.waktu desc, l.id desc
     limit $1 offset $2`,
    [data.limit, offset],
  );

  return {
    items: res.rows.map((r) => ({
      id: Number(r.id),
      user_id: r.user_id !== null && r.user_id !== undefined ? Number(r.user_id) : null,
      username: r.username ?? null,
      role: r.role ?? null,
      aktivitas: r.aktivitas,
      waktu: r.waktu instanceof Date ? r.waktu.toISOString() : new Date(r.waktu).toISOString(),
    })),
    pagination: { page, limit: data.limit, total, totalPages },
  };
}
