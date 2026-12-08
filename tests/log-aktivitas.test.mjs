import { ambilUser, assert, buatDatabase, check, summary } from "./helpers.mjs";
import { createBuku } from "../lib/server/services/buku.ts";
import { listLog } from "../lib/server/services/log.ts";
import { getStatistikAdmin, getStatistikSiswa } from "../lib/server/services/transaksi.ts";

const env = await buatDatabase();
console.log(`Suite log-aktivitas (${env.mode})`);

try {
  const admin = await ambilUser(env.db, "admin");
  const siswa1 = await ambilUser(env.db, "siswa1");

  await check("mutasi katalog mencatat entri baru ke log_aktivitas", async () => {
    const before = await listLog(admin, { limit: 10 });
    await createBuku(admin, { kode_buku: "BK-LOG", judul: "Buku Log Aktivitas", stok: 3 });
    const after = await listLog(admin, { limit: 10 });
    assert.equal(after.pagination.total, before.pagination.total + 1);
    assert.match(after.items[0].aktivitas, /BK-LOG/);
  });

  await check("statistik admin dan siswa menghitung angka agregasi akurat", async () => {
    const statAdmin = await getStatistikAdmin(admin);
    assert.ok(statAdmin.totalJudulBuku >= 9);
    assert.ok(statAdmin.totalAnggotaAktif >= 3);

    const statSiswa = await getStatistikSiswa(siswa1);
    assert.equal(statSiswa.pinjamanAktif, 1);
    assert.equal(statSiswa.sudahDikembalikan, 1);
  });

  summary("log-aktivitas.test.mjs");
} finally {
  await env.close();
}
