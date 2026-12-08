import { assert, buatDatabase, check, rejects, summary } from "./helpers.mjs";
import {
  daftarAnggota,
  hashPassword,
  readSessionToken,
  sessionUserForToken,
  signIn,
  verifyPassword,
} from "../lib/server/auth.ts";

const env = await buatDatabase();
console.log(`Suite auth-daftar (${env.mode})`);

try {
  await check("admin dapat login dengan kredensial seed", async () => {
    const res = await signIn("admin", "Admin#2026", "admin");
    assert.equal(res.user.role, "admin");
    assert.equal(readSessionToken(res.token)?.id, res.user.id);
    const verified = await sessionUserForToken(res.token);
    assert.equal(verified?.username, "admin");
  });

  await check("siswa1 dapat login dan memiliki anggotaId terhubung", async () => {
    const res = await signIn("siswa1", "Siswa#2026", "siswa");
    assert.equal(res.user.role, "siswa");
    assert.equal(res.user.nis, "1001");
    assert.ok(res.user.anggotaId);
  });

  await rejects("password salah ditolak 401", () => signIn("admin", "Salah#999"), {
    status: 401,
    code: "INVALID_CREDENTIALS",
  });

  await rejects("login lintas peran ditolak 401", () => signIn("siswa1", "Siswa#2026", "admin"), {
    status: 401,
    code: "INVALID_CREDENTIALS",
  });

  await check("siswa baru dapat mendaftar lewat /daftar dan langsung mendapat token sesi", async () => {
    const reg = await daftarAnggota({
      nis: "1099",
      nama: "Dina Melati",
      kelas: "XII RPL 3",
      username: "dina.melati",
      password: "Password#1",
    });
    assert.equal(reg.user.role, "siswa");
    assert.equal(reg.user.nis, "1099");
    assert.ok(reg.user.anggotaId);
    const fromToken = await sessionUserForToken(reg.token);
    assert.equal(fromToken?.username, "dina.melati");

    const relogin = await signIn("dina.melati", "Password#1", "siswa");
    assert.equal(relogin.user.nis, "1099");
  });

  await rejects(
    "pendaftaran NIS duplikat ditolak 409",
    () =>
      daftarAnggota({
        nis: "1001",
        nama: "Duplikat NIS",
        kelas: "X",
        username: "unikuser",
        password: "Password#1",
      }),
    { status: 409, code: "DUPLIKAT" },
  );

  await check("hash scrypt menghasilkan panjang 88 karakter dan terverifikasi", async () => {
    const hash = hashPassword("Rahasia#2026");
    assert.equal(hash.length, 88);
    assert.ok(verifyPassword("Rahasia#2026", hash));
    assert.ok(!verifyPassword("BukanRahasia", hash));
  });

  summary("auth-daftar.test.mjs");
} finally {
  await env.close();
}
