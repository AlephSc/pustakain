import { ambilBukuByKode, ambilUser, assert, buatDatabase, check, rejects, summary } from "./helpers.mjs";
import { createBuku } from "../lib/server/services/buku.ts";
import { deleteTransaksi, kembalikanBuku, pinjamBuku, updateTransaksi } from "../lib/server/services/transaksi.ts";

const env = await buatDatabase();
console.log(`Suite transaksi-concurrency (${env.mode})`);

try {
  const admin = await ambilUser(env.db, "admin");
  const siswa1 = await ambilUser(env.db, "siswa1");
  const siswa2 = await ambilUser(env.db, "siswa2");

  await check("peminjaman mengurangi tersedia dan pengembalian menambah tersedia kembali", async () => {
    const bukuSebelum = await ambilBukuByKode(env.db, "BK-003");
    const awalTersedia = Number(bukuSebelum.tersedia);

    const trx = await pinjamBuku(siswa1, { buku_id: Number(bukuSebelum.id), catatan: "Uji pinjam" });
    assert.equal(trx.status, "dipinjam");

    const bukuSaatPinjam = await ambilBukuByKode(env.db, "BK-003");
    assert.equal(Number(bukuSaatPinjam.tersedia), awalTersedia - 1);

    const kembali = await kembalikanBuku(siswa1, trx.id);
    assert.equal(kembali.status, "dikembalikan");
    assert.ok(kembali.tanggal_kembali);

    const bukuSesudah = await ambilBukuByKode(env.db, "BK-003");
    assert.equal(Number(bukuSesudah.tersedia), awalTersedia);

    await rejects("pengembalian ganda pada transaksi sama ditolak 409", () => kembalikanBuku(siswa1, trx.id), {
      status: 409,
      code: "SUDAH_DIKEMBALIKAN",
    });
  });

  await check("buku dengan stok tersedia = 0 ditolak saat dipinjam", async () => {
    const bukuHabis = await ambilBukuByKode(env.db, "BK-008");
    await rejects("pinjam buku habis ditolak 409 STOK_HABIS", () => pinjamBuku(siswa1, { buku_id: Number(bukuHabis.id) }), {
      status: 409,
      code: "STOK_HABIS",
    });
  });

  await check("permintaan peminjaman paralel pada buku stok 1 hanya meloloskan 1 peminjam", async () => {
    const bukuStok1 = await createBuku(admin, {
      kode_buku: "BK-RACE",
      judul: "Buku Uji Konkurensi",
      stok: 1,
    });

    const results = await Promise.allSettled([
      pinjamBuku(siswa1, { buku_id: bukuStok1.id }),
      pinjamBuku(siswa2, { buku_id: bukuStok1.id }),
    ]);

    const sukses = results.filter((r) => r.status === "fulfilled");
    const gagal = results.filter((r) => r.status === "rejected");
    assert.equal(sukses.length, 1);
    assert.equal(gagal.length, 1);

    const finalBuku = await ambilBukuByKode(env.db, "BK-RACE");
    assert.equal(Number(finalBuku.tersedia), 0);
  });

  await check("admin dapat mengubah status dan menghapus transaksi dipinjam dengan mengembalikan stok", async () => {
    const buku = await createBuku(admin, { kode_buku: "BK-DEL", judul: "Buku Uji Hapus Trx", stok: 2 });
    const trx = await pinjamBuku(admin, { anggota_id: siswa1.anggotaId, buku_id: buku.id });
    const afterPinjam = await ambilBukuByKode(env.db, "BK-DEL");
    assert.equal(Number(afterPinjam.tersedia), 1);

    const updated = await updateTransaksi(admin, trx.id, { catatan: "Diperpanjang" });
    assert.equal(updated.catatan, "Diperpanjang");

    await deleteTransaksi(admin, trx.id);
    const afterDelete = await ambilBukuByKode(env.db, "BK-DEL");
    assert.equal(Number(afterDelete.tersedia), 2);
  });

  summary("transaksi-concurrency.test.mjs");
} finally {
  await env.close();
}
