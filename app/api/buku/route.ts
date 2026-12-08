import { requireRole } from "@/lib/server/auth";
import { assertSameOrigin, pageParams, readJson, route } from "@/lib/server/http";
import { createBuku, listBuku } from "@/lib/server/services/buku";

export async function GET(request: Request) {
  return route(async () => {
    const actor = await requireRole("admin", "siswa");
    const { searchParams } = new URL(request.url);
    const { page, limit } = pageParams(searchParams, 12);
    return listBuku(actor, {
      q: searchParams.get("q") || undefined,
      kondisi: searchParams.get("kondisi") || undefined,
      page,
      limit,
    });
  });
}

export async function POST(request: Request) {
  return route(async () => {
    assertSameOrigin(request);
    const actor = await requireRole("admin");
    const item = await createBuku(actor, await readJson(request));
    return { item };
  }, 201);
}
