import { requireRole } from "@/lib/server/auth";
import { route } from "@/lib/server/http";

export async function GET() {
  return route(async () => {
    const user = await requireRole("admin", "siswa");
    return { user };
  });
}
