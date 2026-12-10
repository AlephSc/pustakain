import { cookies } from "next/headers";
import { daftarAnggota, sessionCookie } from "@/lib/server/auth";
import { assertSameOrigin, readJson, route } from "@/lib/server/http";
import { assertRateLimit, clearAttempts, clientIp, rateLimitKey, recordAttempt } from "@/lib/server/rate-limit";

export async function POST(request: Request) {
  return route(async () => {
    assertSameOrigin(request);
    const body = await readJson(request);
    // Hitung hanya kegagalan; pendaftaran sukses mereset agar banyak siswa di
    // satu NAT sekolah tidak saling memblokir.
    const key = rateLimitKey(request, "daftar");
    assertRateLimit(key);
    const { token, user } = await daftarAnggota(body).catch((error: unknown) => {
      // Catat percobaan gagal di server tanpa pernah menulis kata sandi.
      recordAttempt(key);
      console.warn(`Pendaftaran gagal dari ${clientIp(request)}`);
      throw error;
    });
    clearAttempts(key);
    const cookie = sessionCookie(token, request);
    const jar = await cookies();
    jar.set(cookie.name, cookie.value, cookie.options);
    return { user };
  }, 201);
}
