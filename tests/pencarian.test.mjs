import { ambilUser, assert, buatDatabase, check, summary } from "./helpers.mjs";
import { cariKondisiTertentu } from "../lib/server/services/cari.ts";

const env = await buatDatabase();
console.log(`Suite pencarian (${env.mode})`);

try {
  const admin = await ambilUser(env.db, "admin");
  const siswa1 = await ambilUser(env.db, "siswa1");

  await check("pencarian kondisi tertentu menemukan buku habis stok (tersedia = 0)", async () => {
    const habis = await cariKondisiTertentu(siswa1, { tipe: "buku", status: "habis", limit: 12 });
    assert.ok(habis.items.length >= 1);
    assert.ok(habis.items.every((b) => b.tersedia === 0));
  });

  await check("pencarian buku tersedia dengan kata kunci judul atau kode bekerja dengan limit", async () => {
    const res = await cariKondisiTertentu(siswa1, { tipe: "buku", q: "Laskar", status: "tersedia", limit: 5 });
    assert.equal(res.items.length, 1);
    assert.equal(res.items[0].kode_buku, "BK-001");
    assert.equal(res.pagination.limit, 5);
  });

  await check("admin dapat mencari anggota berdasarkan NIS/nama/kelas", async () => {
    const res = await cariKondisiTertentu(admin, { tipe: "anggota", q: "RPL", status: "aktif", limit: 10 });
    assert.ok(res.items.length >= 2);
  });

  await check("pencarian transaksi berdasarkan status dipinjam terisolasi untuk siswa1", async () => {
    const resSiswa = await cariKondisiTertentu(siswa1, { tipe: "transaksi", status: "dipinjam", limit: 10 });
    assert.ok(resSiswa.items.every((t) => t.nis === "1001" && t.status === "dipinjam"));

    const resAdmin = await cariKondisiTertentu(admin, { tipe: "transaksi", status: "dipinjam", limit: 10 });
    assert.ok(resAdmin.items.length >= 2);
  });

  summary("pencarian.test.mjs");
} finally {
  await env.close();
}
