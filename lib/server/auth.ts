import { z } from "zod";
import type { Role, SessionUser } from "@/lib/types";
import { query, withTransaction } from "./db";
import { AppError, mapDbError } from "./errors";
import { requestOrigin } from "./request";
import { parseInput } from "./validate";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "pustakain_session";
const MAX_AGE = 60 * 60 * 12;
const ROLES: Role[] = ["admin", "siswa"];
const DEV_SECRET = "pustakain-development-secret-jangan-dipakai-di-produksi-2026";

type Payload = { id: number; role: Role; sv: number; exp: number };

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (value && value.length >= 32) return value;
  // Dev secret tidak pernah dipakai di produksi, termasuk meski flag diset.
  if (process.env.NODE_ENV !== "production") return DEV_SECRET;
  console.error("AUTH_SECRET belum dikonfigurasi atau kurang dari 32 karakter.");
  throw new AppError(500, "INTERNAL_ERROR", "Terjadi kesalahan pada server.");
}

function mac(body: string): string {
  return createHmac("sha256", secret()).update(body).digest("base64url");
}

/** Hash scrypt dengan salt acak; total 88 karakter, muat varchar(100). */
export function hashPassword(password: string, salt = randomBytes(8).toString("hex")): string {
  return `scrypt$${salt}$${scryptSync(password, salt, 32).toString("hex")}`;
}

export function verifyPassword(password: string, encoded: string): boolean {
  const [algorithm, salt, digest] = encoded.split("$");
  if (algorithm !== "scrypt" || !salt || !digest || !/^[0-9a-f]{64}$/i.test(digest)) return false;
  const expected = Buffer.from(digest, "hex");
  const actual = scryptSync(password, salt, expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

// Hash dummy valid agar verifikasi scrypt tetap berjalan saat akun tidak ada,
// menyamakan waktu respons login dan mencegah enumerasi akun.
const DUMMY_PASSWORD_HASH = hashPassword("placeholder-timing", "00000000deadbeef");

export function issueSessionToken(user: SessionUser, sessionVersion = 0): string {
  const body = Buffer.from(
    JSON.stringify({ id: user.id, role: user.role, sv: sessionVersion, exp: Math.floor(Date.now() / 1000) + MAX_AGE }),
  ).toString("base64url");
  return `${body}.${mac(body)}`;
}

export function readSessionToken(token?: string | null): Payload | null {
  if (!token || token.length > 2048) return null;
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra) return null;
  const expected = mac(body);
  if (signature.length !== expected.length) return null;
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const value = JSON.parse(Buffer.from(body, "base64url").toString()) as Payload;
    if (!Number.isSafeInteger(value.id) || value.id <= 0) return null;
    if (!ROLES.includes(value.role)) return null;
    if (!Number.isSafeInteger(value.sv) || value.sv < 0) return null;
    if (!Number.isSafeInteger(value.exp) || value.exp <= Math.floor(Date.now() / 1000)) return null;
    return value;
  } catch {
    return null;
  }
}

type UserJoinRow = {
  id: number;
  username: string;
  password: string;
  role: Role;
  aktif: boolean;
  session_version: number;
  anggota_id: number | null;
  nis: string | null;
  nama: string | null;
  kelas: string | null;
  anggota_aktif: boolean | null;
};

function mapUser(row: UserJoinRow): SessionUser {
  return {
    id: Number(row.id),
    username: row.username,
    nama: row.nama || row.username,
    role: row.role,
    anggotaId: row.anggota_id ? Number(row.anggota_id) : null,
    nis: row.nis ?? null,
    kelas: row.kelas ?? null,
    anggotaAktif: row.anggota_aktif ?? null,
  };
}

const USER_SELECT = `
  select u.id, u.username, u.password, u.role, u.aktif, u.session_version,
         a.id as anggota_id, a.nis, a.nama, a.kelas, a.aktif as anggota_aktif
  from users u
  left join anggota a on a.user_id = u.id
`;

/** Verifikasi token lalu baca ulang akun beserta data anggota pada database. */
export async function sessionUserForToken(token?: string | null): Promise<SessionUser | null> {
  const payload = readSessionToken(token);
  if (!payload) return null;

  const result = await query<UserJoinRow>(`${USER_SELECT} where u.id = $1 and u.aktif = true limit 1`, [payload.id]);
  const row = result.rows[0];
  if (!row || row.role !== payload.role) return null;
  if (Number(row.session_version) !== payload.sv) return null;
  if (row.role === "siswa" && row.anggota_id && row.anggota_aktif === false) return null;
  return mapUser(row);
}

function tokenFromRequest(request: Request): string | undefined {
  return request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const { cookies } = await import("next/headers");
  const jar = await cookies();
  return sessionUserForToken(jar.get(SESSION_COOKIE)?.value);
}

export async function getSessionUserFromRequest(request: Request): Promise<SessionUser | null> {
  return sessionUserForToken(tokenFromRequest(request));
}

export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new AppError(401, "SESSION_REQUIRED", "Silakan masuk untuk melanjutkan.");
  if (!roles.includes(user.role)) {
    throw new AppError(403, "FORBIDDEN", "Peran Anda tidak diizinkan membuka bagian ini.");
  }
  return user;
}

export function assertActorRole(actor: SessionUser | null | undefined, ...roles: Role[]): SessionUser {
  if (!actor) throw new AppError(401, "SESSION_REQUIRED", "Silakan masuk untuk melanjutkan.");
  if (!roles.includes(actor.role)) {
    throw new AppError(403, "FORBIDDEN", "Peran Anda tidak diizinkan melakukan tindakan ini.");
  }
  return actor;
}

export type SignInResult = { token: string; user: SessionUser };

export async function signIn(username: string, password: string, expectedRole?: Role): Promise<SignInResult> {
  const trimmed = username.trim();
  const result = await query<UserJoinRow>(
    `${USER_SELECT} where lower(u.username) = lower($1) limit 1`,
    [trimmed],
  );
  const row = result.rows[0];
  // Selalu jalankan scrypt agar waktu respons tidak membocorkan keberadaan akun.
  const passwordOk = verifyPassword(password, row?.password ?? DUMMY_PASSWORD_HASH);
  if (!row || !row.aktif || !passwordOk) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Username atau kata sandi salah.");
  }
  if (expectedRole && row.role !== expectedRole) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Username atau kata sandi tidak sesuai peran.");
  }
  if (row.role === "siswa" && row.anggota_id && row.anggota_aktif === false) {
    throw new AppError(403, "NONAKTIF", "Status keanggotaan Anda sedang nonaktif. Hubungi admin perpustakaan.");
  }
  const user = mapUser(row);
  return { token: issueSessionToken(user, Number(row.session_version)), user };
}

const daftarSchema = z.object({
  nis: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9-]{3,15}$/, "NIS harus 3–15 karakter (angka atau huruf)."),
  nama: z.string().trim().min(2, "Nama minimal 2 karakter.").max(50, "Nama maksimal 50 karakter."),
  kelas: z.string().trim().min(1, "Kelas wajib diisi.").max(20, "Kelas maksimal 20 karakter."),
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]{3,50}$/, "Username minimal 3 karakter (huruf, angka, titik, atau _)."),
  password: z.string().min(6, "Kata sandi minimal 6 karakter.").max(200, "Kata sandi maksimal 200 karakter."),
});

/** Pendaftaran anggota siswa baru sesuai flowmap "Daftar anggota" lalu otomatis login. */
export async function daftarAnggota(input: unknown): Promise<SignInResult> {
  const data = parseInput(daftarSchema, input);
  const passwordHash = hashPassword(data.password);

  try {
    return await withTransaction(async (tx) => {
      const userRes = await tx.query<{ id: number }>(
        `insert into users (username, password, role, aktif)
         values ($1, $2, 'siswa', true)
         returning id`,
        [data.username.toLowerCase(), passwordHash],
      );
      const userId = Number(userRes.rows[0].id);

      const anggotaRes = await tx.query<{ id: number }>(
        `insert into anggota (nis, nama, kelas, user_id, aktif)
         values ($1, $2, $3, $4, true)
         returning id`,
        [data.nis, data.nama, data.kelas, userId],
      );
      const anggotaId = Number(anggotaRes.rows[0].id);

      await tx.query("insert into log_aktivitas (user_id, aktivitas) values ($1, $2)", [
        userId,
        `Daftar anggota baru NIS ${data.nis} (${data.username.toLowerCase()})`.slice(0, 100),
      ]);

      const user: SessionUser = {
        id: userId,
        username: data.username.toLowerCase(),
        nama: data.nama,
        role: "siswa",
        anggotaId,
        nis: data.nis,
        kelas: data.kelas,
        anggotaAktif: true,
      };
      return { token: issueSessionToken(user, 0), user };
    });
  } catch (error) {
    const mapped = mapDbError(error);
    if (mapped) throw mapped;
    throw error;
  }
}

/** Naikkan versi sesi agar semua token lama milik user tidak berlaku lagi. */
export async function revokeSessions(userId: number): Promise<void> {
  await query("update users set session_version = session_version + 1 where id = $1", [userId]);
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

function cookieSecure(request?: Request): boolean {
  if (process.env.NODE_ENV !== "production") return false;
  if (!request) return true;
  return !LOCAL_HOSTS.has(new URL(requestOrigin(request)).hostname);
}

export function sessionCookie(token: string, request?: Request) {
  return {
    name: SESSION_COOKIE,
    value: token,
    options: {
      httpOnly: true,
      secure: cookieSecure(request),
      sameSite: "lax" as const,
      path: "/",
      maxAge: MAX_AGE,
    },
  };
}

export function clearSessionCookie(request?: Request) {
  return {
    name: SESSION_COOKIE,
    value: "",
    options: {
      httpOnly: true,
      secure: cookieSecure(request),
      sameSite: "lax" as const,
      path: "/",
      maxAge: 0,
    },
  };
}

export function dashboardFor(role: Role): string {
  return role === "admin" ? "/admin" : "/siswa";
}
