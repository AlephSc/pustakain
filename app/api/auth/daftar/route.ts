import { cookies } from "next/headers";
import { daftarAnggota, sessionCookie } from "@/lib/server/auth";
import { assertSameOrigin, readJson, route } from "@/lib/server/http";

export async function POST(request: Request) {
  return route(async () => {
    assertSameOrigin(request);
    const body = await readJson(request);
    const { token, user } = await daftarAnggota(body);
    const cookie = sessionCookie(token, request);
    const jar = await cookies();
    jar.set(cookie.name, cookie.value, cookie.options);
    return { user };
  }, 201);
}
