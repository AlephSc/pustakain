import { cookies } from "next/headers";
import { clearSessionCookie, getSessionUser, revokeSessions } from "@/lib/server/auth";
import { assertSameOrigin, route } from "@/lib/server/http";

export async function POST(request: Request) {
  return route(async () => {
    assertSameOrigin(request);
    const user = await getSessionUser();
    const cookie = clearSessionCookie(request);
    const jar = await cookies();
    jar.set(cookie.name, cookie.value, cookie.options);
    if (user) {
      // Cabut token stateless agar tidak bisa dipakai ulang bila disalin.
      // Cookie tetap dihapus; kegagalan revokasi dicatat agar terlihat di log server.
      await revokeSessions(user.id).catch((error: unknown) => {
        console.error("Gagal mencabut sesi saat logout", error);
      });
    }
    return { ok: true };
  });
}
