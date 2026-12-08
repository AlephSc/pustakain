import { requireRole } from "@/lib/server/auth";
import { AppError } from "@/lib/server/errors";
import { assertSameOrigin, parseId, route } from "@/lib/server/http";
import { objectBody } from "@/lib/server/request";
import { kembalikanBuku } from "@/lib/server/services/transaksi";

async function readOptionalBody(request: Request): Promise<Record<string, unknown>> {
  const raw = await request.text();
  if (!raw.trim()) return {};
  try {
    return objectBody(JSON.parse(raw));
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(400, "INVALID_JSON", "Isi permintaan bukan JSON yang valid.");
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return route(async () => {
    assertSameOrigin(request);
    const actor = await requireRole("admin", "siswa");
    const { id } = await context.params;
    const body = await readOptionalBody(request);
    return { item: await kembalikanBuku(actor, parseId(id), body) };
  });
}
