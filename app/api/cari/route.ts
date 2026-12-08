import { requireRole } from "@/lib/server/auth";
import { pageParams, route } from "@/lib/server/http";
import { cariKondisiTertentu } from "@/lib/server/services/cari";

export async function GET(request: Request) {
  return route(async () => {
    const actor = await requireRole("admin", "siswa");
    const { searchParams } = new URL(request.url);
    const { page, limit } = pageParams(searchParams, 12);
    return cariKondisiTertentu(actor, {
      tipe: searchParams.get("tipe") || undefined,
      q: searchParams.get("q") || undefined,
      status: searchParams.get("status") || undefined,
      dari: searchParams.get("dari") || undefined,
      sampai: searchParams.get("sampai") || undefined,
      page,
      limit,
    });
  });
}
