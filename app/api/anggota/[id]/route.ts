import { requireRole } from "@/lib/server/auth";
import { assertSameOrigin, parseId, readJson, route } from "@/lib/server/http";
import { deleteAnggota, getAnggota, updateAnggota } from "@/lib/server/services/anggota";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  return route(async () => {
    const actor = await requireRole("admin");
    const { id } = await context.params;
    return { item: await getAnggota(actor, parseId(id)) };
  });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return route(async () => {
    assertSameOrigin(request);
    const actor = await requireRole("admin");
    const { id } = await context.params;
    return { item: await updateAnggota(actor, parseId(id), await readJson(request)) };
  });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  return route(async () => {
    assertSameOrigin(request);
    const actor = await requireRole("admin");
    const { id } = await context.params;
    return deleteAnggota(actor, parseId(id));
  });
}
