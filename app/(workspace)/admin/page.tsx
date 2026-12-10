import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftRight, BookOpen, BookPlus, Search, Users } from "lucide-react";
import { StatusTransaksiBadge } from "@/app/components/Badges";
import EmptyState from "@/app/components/EmptyState";
import PageHeader from "@/app/components/PageHeader";
import PilihanMenuCard from "@/app/components/PilihanMenuCard";
import SummaryCards from "@/app/components/SummaryCards";
import { formatDateShort, formatDateTime, formatNumber } from "@/lib/format";
import { requireRole } from "@/lib/server/auth";
import { listLog } from "@/lib/server/services/log";
import { getStatistikAdmin, listTransaksi } from "@/lib/server/services/transaksi";

export const metadata: Metadata = { title: "Dashboard Admin" };

export default async function AdminDashboardPage() {
  const actor = await requireRole("admin");
  const [stat, recentTrx, logs] = await Promise.all([
    getStatistikAdmin(actor),
    listTransaksi(actor, { page: 1, limit: 6 }),
    listLog(actor, { page: 1, limit: 6 }),
  ]);

  return (
    <>
      <PageHeader
        title="Dashboard Admin Perpustakaan"
        description="Pilih modul kerja sesuai flowmap sistem: kelola data buku, transaksi sirkulasi, atau kelola anggota."
        actions={
          <Link href="/admin/cari" className="btn btn-secondary">
            <Search size={16} aria-hidden="true" /> Pencarian Kondisi
          </Link>
        }
      />

      <SummaryCards
        items={[
          {
            label: "Judul Buku Aktif",
            value: formatNumber(stat.totalJudulBuku),
            note: `${formatNumber(stat.totalTersediaBuku)} tersedia dari ${formatNumber(stat.totalStokBuku)} stok`,
            icon: <BookOpen size={16} aria-hidden="true" />,
          },
          {
            label: "Sedang Dipinjam",
            value: formatNumber(stat.pinjamanAktif),
            note: `${formatNumber(stat.sudahDikembalikan)} selesai dikembalikan`,
            icon: <ArrowLeftRight size={16} aria-hidden="true" />,
          },
          {
            label: "Anggota Aktif",
            value: formatNumber(stat.totalAnggotaAktif),
            note: "Terdaftar pada sistem",
            icon: <Users size={16} aria-hidden="true" />,
          },
          {
            label: "Stok Buku Habis",
            value: formatNumber(stat.bukuHabis),
            note: "Perlu pengadaan / tunggu kembali",
            icon: <BookPlus size={16} aria-hidden="true" />,
          },
        ]}
      />

      <div className="section-title">
        <h2>Pemilihan Menu</h2>
        <p>Kelola buku, transaksi sirkulasi, dan data anggota.</p>
      </div>

      <PilihanMenuCard
        items={[
          {
            href: "/admin/buku",
            title: "Kelola Data Buku",
            description: "Tambah, ubah, dan hapus katalog buku perpustakaan beserta kontrol stok.",
            actionLabel: "Buka CRUD data buku",
            icon: <BookOpen size={19} />,
          },
          {
            href: "/admin/transaksi",
            title: "Transaksi Sirkulasi",
            description: "Catat peminjaman, proses pengembalian, ubah, atau hapus transaksi.",
            actionLabel: "Buka CRUD transaksi",
            icon: <ArrowLeftRight size={19} />,
          },
          {
            href: "/admin/anggota",
            title: "Kelola Anggota",
            description: "Kelola data anggota siswa beserta akun login perpustakaan secara sinkron.",
            actionLabel: "Buka CRUD anggota",
            icon: <Users size={19} />,
          },
        ]}
      />

      <div className="split-grid" style={{ marginTop: 22 }}>
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Transaksi Terbaru</h2>
              <p>Ringkasan sirkulasi peminjaman dan pengembalian.</p>
            </div>
            <Link href="/admin/transaksi" className="link-action">
              Kelola transaksi
            </Link>
          </div>
          <div className="panel-body flush">
            {recentTrx.items.length === 0 ? (
              <EmptyState title="Belum ada transaksi" description="Tambahkan transaksi dari menu Transaksi Sirkulasi." />
            ) : (
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>Kode</th>
                      <th>Peminjam</th>
                      <th>Buku</th>
                      <th>Tgl Pinjam</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentTrx.items.map((item) => (
                      <tr key={item.id}>
                        <td className="mono">{item.kode_transaksi}</td>
                        <td>
                          {item.nama_anggota}
                          <span className="sub">NIS {item.nis}</span>
                        </td>
                        <td className="strong">{item.judul_buku}</td>
                        <td>{formatDateShort(item.tanggal_pinjam)}</td>
                        <td>
                          <StatusTransaksiBadge status={item.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Log Aktivitas Terbaru</h2>
              <p>Audit ringkas operasi katalog &amp; transaksi.</p>
            </div>
          </div>
          <div className="panel-body">
            {logs.items.length === 0 ? (
              <EmptyState title="Belum ada log aktivitas" description="Aktivitas admin dan siswa akan muncul di sini." />
            ) : (
              <ul className="feed">
                {logs.items.map((log) => (
                  <li key={log.id}>
                    <span className="feed-dot" aria-hidden="true" />
                    <div>
                      <strong>{log.aktivitas}</strong>
                      <span>
                        {log.username || "sistem"} · {formatDateTime(log.waktu)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
