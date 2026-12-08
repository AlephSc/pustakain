import { ambilUser, assert, buatDatabase, check, rejects, summary } from "./helpers.mjs";
import { createAnggota, deleteAnggota, listAnggota, updateAnggota } from "../lib/server/services/anggota.ts";
import { createBuku, deleteBuku, updateBuku } from "../lib/server/services/buku.ts";
import { listLog } from "../lib/server/services/log.ts";
import { deleteTransaksi, kembalikanBuku, listTransaksi, pinjamBuku, updateTransaksi } from "../lib/server/services/transaksi.ts";
import { cariKondisiTertentu } from "../lib/server/services/cari.ts";

const env = await buatDatabase();
console.log(`Suite rbac (${env.mode})`);

try {
  const admin = await ambilUser(env.db, "admin");
  const siswa1 = await ambilUser(env.db, "siswa1");
  const siswa2 = await ambilUser(env.db, "siswa2");

  await rejects("siswa ditolak menambah buku", () => createBuku(siswa1, { kode_buku: "BK-999", judul: "Ilegal", stok: 1 }), {
    status: 403,
    code: "FORBIDDEN",
  });
  await rejects("siswa ditolak mengubah buku", () => updateBuku(siswa1, 1, { judul: "Ilegal" }), {
    status: 403,
    code: "FORBIDDEN",
  });
  await rejects("siswa ditolak menghapus buku", () => deleteBuku(siswa1, 1), {
    status: 403,
    code: "FORBIDDEN",
  });

  await rejects("siswa ditolak membaca daftar anggota", () => listAnggota(siswa1, {}), {
    status: 403,
    code: "FORBIDDEN",
  });
  await rejects(
    "siswa ditolak menambah/ubah/hapus anggota",
    async () => {
      await createAnggota(siswa1, { nis: "9999", nama: "Test" });
    },
    { status: 403, code: "FORBIDDEN" },
  );
  await rejects("siswa ditolak update anggota", () => updateAnggota(siswa1, 1, { nama: "Hack" }), {
    status: 403,
    code: "FORBIDDEN",
  });
  await rejects("siswa ditolak hapus anggota", () => deleteAnggota(siswa1, 1), {
    status: 403,
    code: "FORBIDDEN",
  });

  await rejects("siswa ditolak mencari tabel anggota", () => cariKondisiTertentu(siswa1, { tipe: "anggota" }), {
    status: 403,
    code: "FORBIDDEN",
  });
  await rejects("siswa ditolak membaca log aktivitas admin", () => listLog(siswa1, {}), {
    status: 403,
    code: "FORBIDDEN",
  });

  await check("siswa1 hanya melihat transaksi miliknya dan tidak boleh mengembalikan pinjaman siswa2", async () => {
    const trxSiswa2 = await listTransaksi(siswa2, { status: "dipinjam" });
    assert.ok(trxSiswa2.items.length >= 1);
    const idMilikSiswa2 = trxSiswa2.items[0].id;

    await rejects(
      "siswa1 ditolak mengembalikan transaksi milik siswa2",
      () => kembalikanBuku(siswa1, idMilikSiswa2),
      { status: 403, code: "FORBIDDEN" },
    );
  });

  await rejects(
    "siswa ditolak meminjam atas nama anggota lain",
    () => pinjamBuku(siswa1, { anggota_id: siswa2.anggotaId, buku_id: 3 }),
    { status: 403, code: "FORBIDDEN" },
  );

  await rejects("siswa ditolak mengubah/menghapus transaksi langsung", () => updateTransaksi(siswa1, 1, { catatan: "x" }), {
    status: 403,
    code: "FORBIDDEN",
  });
  await rejects("siswa ditolak menghapus transaksi", () => deleteTransaksi(siswa1, 1), {
    status: 403,
    code: "FORBIDDEN",
  });

  await check("admin memiliki akses penuh membaca seluruh transaksi", async () => {
    const all = await listTransaksi(admin, {});
    assert.ok(all.pagination.total >= 3);
  });

  summary("rbac.test.mjs");
} finally {
  await env.close();
}
