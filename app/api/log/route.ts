import { requireRole } from "@/lib/server/auth";
import { pageParams, route } from "@/lib/server/http";
import { listLog } from "@/lib/server/services/log";

export async function GET(request: Request) {
  return route(async () => {
    const actor = await requireRole("admin");
    const { searchParams } = new URL(request.url);
    const { page, limit } = pageParams(searchParams, 10);
    return listLog(actor, { page, limit });
  });
}
