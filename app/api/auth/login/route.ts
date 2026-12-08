import { cookies } from "next/headers";
import { z } from "zod";
import { sessionCookie, signIn } from "@/lib/server/auth";
import { assertSameOrigin, readJson, route } from "@/lib/server/http";
import { parseInput, ROLE_VALUES } from "@/lib/server/validate";

const schema = z.object({
  role: z.enum(ROLE_VALUES).optional(),
  username: z.string().trim().min(1, "Username wajib diisi.").max(50),
  password: z.string().min(1, "Kata sandi wajib diisi.").max(200),
});

export async function POST(request: Request) {
  return route(async () => {
    assertSameOrigin(request);
    const data = parseInput(schema, await readJson(request));
    const { token, user } = await signIn(data.username, data.password, data.role);
    const cookie = sessionCookie(token, request);
    const jar = await cookies();
    jar.set(cookie.name, cookie.value, cookie.options);
    return { user };
  });
}
