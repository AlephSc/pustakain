import { cookies } from "next/headers";
import { clearSessionCookie } from "@/lib/server/auth";
import { assertSameOrigin, route } from "@/lib/server/http";

export async function POST(request: Request) {
  return route(async () => {
    assertSameOrigin(request);
    const cookie = clearSessionCookie(request);
    const jar = await cookies();
    jar.set(cookie.name, cookie.value, cookie.options);
    return { ok: true };
  });
}
