import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { scryptSync, timingSafeEqual } from "node:crypto";

if (existsSync(".env") && typeof process.loadEnvFile === "function") process.loadEnvFile(".env");

const schema = await readFile(new URL("./schema.sql", import.meta.url), "utf8");
const seed = await readFile(new URL("./seed.sql", import.meta.url), "utf8");
const url = process.env.PUSTAKAIN_TEST_DATABASE_URL || process.env.DATABASE_URL;

let db;
let mode;
let close;

if (url) {
  const { Client } = await import("pg");
  const client = new Client({ connectionString: url });
  await client.connect();
  db = {
    query: (text, values = []) => client.query(text, [...values]),
    exec: (text) => client.query(text),
  };
  mode = "PostgreSQL";
  close = () => client.end();
} else {
  const { PGlite } = await import("@electric-sql/pglite");
  const client = new PGlite({
    initialMemory: 128 * 1024 * 1024,
    postgresqlconf: ["shared_buffers=2MB", "max_connections=4", "work_mem=1MB"],
  });
  db = {
    query: (text, values = []) => client.query(text, [...values]),
    exec: (text) => client.exec(text),
  };
  mode = "PGlite (in-memory)";
  close = () => client.close();
}

let checks = 0;
const ok = (label) => {
  checks += 1;
  console.log(`PASS ${label}`);
};

function verifyScrypt(password, encoded) {
  const [algorithm, salt, digest] = encoded.split("$");
  assert.equal(algorithm, "scrypt");
  assert.equal(encoded.length, 88);
  assert.equal(digest.length, 64);
  const actual = scryptSync(password, salt, 32);
  assert.ok(timingSafeEqual(actual, Buffer.from(digest, "hex")));
}

try {
  console.log(`Self-check database: ${mode}`);
  await db.exec("drop schema public cascade; create schema public;");
  assert.match(schema, /^--/, "schema.sql harus diawali komentar SQL");
  await db.exec(schema);
  await db.exec(seed);
  // Idempotensi: jalankan ulang keduanya.
  await db.exec(schema);
  await db.exec(seed);
  ok("schema.sql + seed.sql dapat dijalankan dua kali (idempoten)");

  const tables = await db.query(
    "select table_name from information_schema.tables where table_schema='public' order by table_name",
  );
  const names = tables.rows.map((row) => row.table_name);
  for (const table of ["users", "anggota", "buku", "transaksi", "log_aktivitas"]) {
    assert.ok(names.includes(table), `tabel ${table} tidak ada`);
  }
  ok("lima tabel utama tersedia (users, anggota, buku, transaksi, log_aktivitas)");

  const counts = await db.query(`
    select
      (select count(*)::int from users) as users,
      (select count(*)::int from anggota) as anggota,
      (select count(*)::int from buku) as buku,
      (select count(*)::int from transaksi) as transaksi,
      (select count(*)::int from log_aktivitas) as log_aktivitas
  `);
  assert.deepEqual(counts.rows[0], {
    users: 4,
    anggota: 3,
    buku: 8,
    transaksi: 3,
    log_aktivitas: 2,
  });
  ok("seed dua kali tidak menggandakan data (4 users, 3 anggota, 8 buku, 3 transaksi, 2 log)");

  const adminRow = await db.query("select password from users where username='admin'");
  verifyScrypt("Admin#2026", adminRow.rows[0].password);
  const siswaRow = await db.query("select password from users where username='siswa1'");
  verifyScrypt("Siswa#2026", siswaRow.rows[0].password);
  ok("hash kata sandi seed admin & siswa cocok dengan scrypt (88 karakter)");

  const konsisten = await db.query(`
    select b.kode_buku, b.stok, b.tersedia,
           count(t.id) filter (where t.status = 'dipinjam')::int as aktif
    from buku b
    left join transaksi t on t.buku_id = b.id
    group by b.id
    having b.tersedia <> b.stok - count(t.id) filter (where t.status = 'dipinjam')
  `);
  assert.equal(konsisten.rows.length, 0);
  ok("setiap buku memenuhi tersedia = stok - jumlah transaksi dipinjam");

  const habis = await db.query("select count(*)::int as n from buku where tersedia = 0");
  assert.ok(habis.rows[0].n >= 1);
  ok("tersedia minimal 1 buku dengan stok tersedia = 0 untuk uji pencarian kondisi habis");

  await assert.rejects(
    db.query("insert into users (username, password, role) values ('admin', 'scrypt$0000000000000000$00', 'admin')"),
    /users_username_key|unique|duplicate/i,
  );
  ok("username unik ditolak database");

  await assert.rejects(
    db.query("insert into anggota (nis, nama, kelas) values ('1001', 'Duplikat', 'XII')"),
    /anggota_nis_key|unique|duplicate/i,
  );
  ok("NIS anggota unik ditolak database");

  await assert.rejects(
    db.query("insert into buku (kode_buku, judul, stok, tersedia) values ('BK-001', 'Duplikat', 1, 1)"),
    /buku_kode_buku_key|unique|duplicate/i,
  );
  ok("kode_buku unik ditolak database");

  await assert.rejects(
    db.query("insert into buku (kode_buku, judul, stok, tersedia) values ('BK-ERR', 'Invalid', 2, 3)"),
    /buku_tersedia_lewat_stok|check|constraint/i,
  );
  ok("constraint tersedia <= stok menolak nilai tersedia melebihi stok");

  await assert.rejects(
    db.query("insert into users (username, password, role) values ('petugas', 'scrypt$00$00', 'operator')"),
    /check|constraint/i,
  );
  await assert.rejects(
    db.query(`
      insert into transaksi (kode_transaksi, anggota_id, buku_id, tanggal_pinjam, status)
      select 'TRX-ERR', a.id, b.id, current_date, 'hilang'
      from anggota a, buku b limit 1
    `),
    /check|constraint/i,
  );
  ok("role dan status di luar daftar yang diizinkan ditolak constraint");

  await assert.rejects(
    db.query("delete from anggota where nis = '1001'"),
    /foreign key|violates|restrict/i,
  );
  await assert.rejects(
    db.query("delete from buku where kode_buku = 'BK-001'"),
    /foreign key|violates|restrict/i,
  );
  ok("hapus anggota atau buku yang memiliki transaksi ditolak (restrict)");

  const indexes = await db.query(
    "select indexname from pg_indexes where schemaname = 'public'",
  );
  const idxNames = new Set(indexes.rows.map((r) => r.indexname));
  for (const name of ["idx_trx_status", "idx_trx_pinjam", "idx_trx_buku", "idx_trx_anggota", "idx_buku_judul"]) {
    assert.ok(idxNames.has(name), `index ${name} tidak ada`);
  }
  ok("seluruh index wajib tersedia (idx_trx_status, idx_trx_pinjam, idx_trx_buku, idx_trx_anggota, idx_buku_judul)");

  console.log(`\nSelf-check lulus: ${checks} pemeriksaan.`);
} finally {
  await close();
}
