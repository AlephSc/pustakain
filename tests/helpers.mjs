import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { createPgliteDatabase } from "../lib/server/db/pglite.ts";
import { createPgDatabase } from "../lib/server/db/pg.ts";
import { setDatabaseForTests } from "../lib/server/db/index.ts";

if (existsSync(".env") && typeof process.loadEnvFile === "function") process.loadEnvFile(".env");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const schemaSql = await readFile(path.join(root, "db/schema.sql"), "utf8");
const seedSql = await readFile(path.join(root, "db/seed.sql"), "utf8");

export async function buatDatabase() {
  const url = process.env.PUSTAKAIN_TEST_DATABASE_URL || process.env.DATABASE_URL;
  let db;
  let mode;

  if (url) {
    db = createPgDatabase(url);
    mode = "PostgreSQL";
    await db.exec("drop schema public cascade; create schema public;");
  } else {
    const client = new PGlite({
      initialMemory: 128 * 1024 * 1024,
      postgresqlconf: ["shared_buffers=2MB", "max_connections=4", "work_mem=1MB"],
    });
    db = createPgliteDatabase(client);
    mode = "PGlite";
  }

  await db.exec(schemaSql);
  await db.exec(seedSql);
  setDatabaseForTests(db);

  return {
    db,
    mode,
    async reset() {
      await db.exec("drop schema public cascade; create schema public;");
      await db.exec(schemaSql);
      await db.exec(seedSql);
    },
    async close() {
      setDatabaseForTests(null);
      await db.close();
    },
  };
}

let passed = 0;

export async function check(name, fn) {
  await fn();
  passed += 1;
  console.log(`PASS ${name}`);
}

export async function rejects(name, fn, pattern) {
  await assert.rejects(fn, pattern);
  passed += 1;
  console.log(`PASS ${name}`);
}

export function summary(suite) {
  console.log(`\n${suite}: ${passed} pemeriksaan lulus.`);
}

export async function ambilUser(db, username) {
  const res = await db.query(
    `select u.id, u.username, u.role, a.id as anggota_id, a.nis, a.nama, a.kelas, a.aktif as anggota_aktif
     from users u
     left join anggota a on a.user_id = u.id
     where u.username = $1 limit 1`,
    [username],
  );
  const row = res.rows[0];
  if (!row) throw new Error(`User ${username} tidak ada`);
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

export async function ambilBukuByKode(db, kode) {
  const res = await db.query("select * from buku where kode_buku = $1 limit 1", [kode]);
  return res.rows[0];
}

export { assert };
