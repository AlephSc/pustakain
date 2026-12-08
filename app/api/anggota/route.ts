import { requireRole } from "@/lib/server/auth";
import { assertSameOrigin, pageParams, readJson, route } from "@/lib/server/http";
import { createAnggota, listAnggota } from "@/lib/server/services/anggota";

export async function GET(request: Request) {
  return route(async () => {
    const actor = await requireRole("admin");
    const { searchParams } = new URL(request.url);
    const { page, limit } = pageParams(searchParams, 12);
    return listAnggota(actor, {
      q: searchParams.get("q") || undefined,
      kelas: searchParams.get("kelas") || undefined,
      status: searchParams.get("status") || undefined,
      page,
      limit,
    });
  });
}

export async function POST(request: Request) {
  return route(async () => {
    assertSameOrigin(request);
    const actor = await requireRole("admin");
    const item = await createAnggota(actor, await readJson(request));
    return { item };
  }, 201);
}
