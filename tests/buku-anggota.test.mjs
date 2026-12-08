import { ambilBukuByKode, ambilUser, assert, buatDatabase, check, rejects, summary } from "./helpers.mjs";
import { createAnggota, deleteAnggota, listAnggota, updateAnggota } from "../lib/server/services/anggota.ts";
import { createBuku, deleteBuku, listBuku, updateBuku } from "../lib/server/services/buku.ts";
import { signIn } from "../lib/server/auth.ts";

const env = await buatDatabase();
console.log(`Suite buku-anggota (${env.mode})`);

try {
  const admin = await ambilUser(env.db, "admin");

  await check("admin dapat CRUD buku dan menjaga nilai tersedia <= stok", async () => {
    const created = await createBuku(admin, {
      kode_buku: "BK-901",
      judul: "Rekayasa Perangkat Lunak",
      penulis: "Rosa A.S.",
      penerbit: "Informatika",
      tahun: 2024,
      stok: 5,
    });
    assert.equal(created.kode_buku, "BK-901");
    assert.equal(created.tersedia, 5);

    const updated = await updateBuku(admin, created.id, { judul: "Rekayasa Perangkat Lunak Edisi 2", stok: 7 });
    assert.equal(updated.stok, 7);
    assert.equal(updated.tersedia, 7);

    const listed = await listBuku(admin, { q: "BK-901" });
    assert.equal(listed.items.length, 1);

    const del = await deleteBuku(admin, created.id);
    assert.equal(del.deleted, true);
  });

  await check("admin ditolak menurunkan stok buku di bawah jumlah dipinjam aktif", async () => {
    const bk1 = await ambilBukuByKode(env.db, "BK-001"); // 1 sedang dipinjam pada seed
    await rejects("stok < dipinjam ditolak 409", () => updateBuku(admin, bk1.id, { stok: 0 }), {
      status: 409,
      code: "STOK_KURANG",
    });
  });

  await rejects("admin ditolak menghapus buku yang punya transaksi", async () => {
    const bk1 = await ambilBukuByKode(env.db, "BK-001");
    await deleteBuku(admin, bk1.id);
  }, { status: 409, code: "MASIH_DIPAKAI" });

  await check("admin dapat CRUD anggota dan menonaktifkan login akun siswa", async () => {
    const created = await createAnggota(admin, {
      nis: "2001",
      nama: "Eko Prasetyo",
      kelas: "XI RPL 1",
      username: "eko.prasetyo",
      password: "Password#1",
      aktif: true,
    });
    assert.equal(created.nis, "2001");
    assert.equal(created.username, "eko.prasetyo");

    await updateAnggota(admin, created.id, { aktif: false });
    await rejects("anggota nonaktif ditolak login 403", () => signIn("eko.prasetyo", "Password#1", "siswa"), {
      status: 403,
      code: "NONAKTIF",
    });

    const listRes = await listAnggota(admin, { q: "2001", status: "nonaktif" });
    assert.equal(listRes.items.length, 1);

    const del = await deleteAnggota(admin, created.id);
    assert.equal(del.deleted, true);
  });

  await rejects("admin ditolak menghapus anggota yang punya transaksi", () => deleteAnggota(admin, 1), {
    status: 409,
    code: "MASIH_DIPAKAI",
  });

  summary("buku-anggota.test.mjs");
} finally {
  await env.close();
}
