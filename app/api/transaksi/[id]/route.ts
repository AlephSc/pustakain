import { requireRole } from "@/lib/server/auth";
import { assertSameOrigin, parseId, readJson, route } from "@/lib/server/http";
import { deleteTransaksi, getTransaksi, updateTransaksi } from "@/lib/server/services/transaksi";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const actor = await requireRole("admin", "siswa");
    const { id } = await context.params;
    return { item: await getTransaksi(actor, parseId(id)) };
  });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return route(async () => {
    assertSameOrigin(request);
    const actor = await requireRole("admin");
    const { id } = await context.params;
    return { item: await updateTransaksi(actor, parseId(id), await readJson(request)) };
  });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  return route(async () => {
    assertSameOrigin(request);
    const actor = await requireRole("admin");
    const { id } = await context.params;
    return deleteTransaksi(actor, parseId(id));
  });
}
