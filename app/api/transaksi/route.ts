import { requireRole } from "@/lib/server/auth";
import { assertSameOrigin, pageParams, readJson, route } from "@/lib/server/http";
import { listTransaksi, pinjamBuku } from "@/lib/server/services/transaksi";

export async function GET(request: Request) {
  return route(async () => {
    const actor = await requireRole("admin", "siswa");
    const { searchParams } = new URL(request.url);
    const { page, limit } = pageParams(searchParams, 12);
    return listTransaksi(actor, {
      q: searchParams.get("q") || undefined,
      status: searchParams.get("status") || undefined,
      dari: searchParams.get("dari") || undefined,
      sampai: searchParams.get("sampai") || undefined,
      anggotaId: searchParams.get("anggotaId") || undefined,
      bukuId: searchParams.get("bukuId") || undefined,
      page,
      limit,
    });
  });
}

export async function POST(request: Request) {
  return route(async () => {
    assertSameOrigin(request);
    const actor = await requireRole("admin", "siswa");
    const item = await pinjamBuku(actor, await readJson(request));
    return { item };
  }, 201);
}
