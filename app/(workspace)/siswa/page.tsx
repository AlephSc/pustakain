import type { Metadata } from "next";
import Link from "next/link";
import { BookCheck, BookOpen, BookPlus, RotateCcw, Search } from "lucide-react";
import { StatusTransaksiBadge } from "@/app/components/Badges";
import EmptyState from "@/app/components/EmptyState";
import PageHeader from "@/app/components/PageHeader";
import PilihanMenuCard from "@/app/components/PilihanMenuCard";
import SummaryCards from "@/app/components/SummaryCards";
import { formatDateShort, formatNumber } from "@/lib/format";
import { requireRole } from "@/lib/server/auth";
import { getStatistikSiswa, listTransaksi } from "@/lib/server/services/transaksi";

export const metadata: Metadata = { title: "Dashboard Siswa" };

export default async function SiswaDashboardPage() {
  const actor = await requireRole("siswa");
  const [stat, recent] = await Promise.all([
    getStatistikSiswa(actor),
    listTransaksi(actor, { page: 1, limit: 5 }),
  ]);

  return (
    <>
      <PageHeader
        title={`Halo, ${actor.nama}`}
        description="Pilih menu perpustakaan sesuai kebutuhan Anda: pinjam buku, kembalikan pinjaman aktif, atau cari koleksi berdasarkan kondisi tertentu."
        actions={
          <Link href="/siswa/peminjaman" className="btn btn-primary">
            <BookPlus size={16} aria-hidden="true" /> Pinjam Buku
          </Link>
        }
      />

      <SummaryCards
        items={[
          {
            label: "Sedang Dipinjam",
            value: formatNumber(stat.pinjamanAktif),
            note: "Buku yang perlu dikembalikan",
            icon: <BookOpen size={16} aria-hidden="true" />,
          },
          {
            label: "Sudah Dikembalikan",
            value: formatNumber(stat.sudahDikembalikan),
            note: "Riwayat pengembalian tuntas",
            icon: <BookCheck size={16} aria-hidden="true" />,
          },
          {
            label: "Total Transaksi Saya",
            value: formatNumber(stat.totalTransaksi),
            note: actor.nis ? `NIS ${actor.nis}` : "Akun siswa",
            icon: <RotateCcw size={16} aria-hidden="true" />,
          },
          {
            label: "Judul Buku Tersedia",
            value: formatNumber(stat.bukuTersedia),
            note: "Siap dipinjam saat ini",
            icon: <Search size={16} aria-hidden="true" />,
          },
        ]}
      />

      <div className="section-title">
        <h2>Pemilihan Menu</h2>
        <p>Pinjam buku, proses pengembalian, dan cari katalog.</p>
      </div>

      <PilihanMenuCard
        items={[
          {
            href: "/siswa/peminjaman",
            title: "Peminjaman Buku",
            description: "Pilih judul buku yang stoknya masih tersedia lalu catat transaksi peminjaman baru.",
            actionLabel: "Lakukan peminjaman",
            icon: <BookPlus size={19} />,
          },
          {
            href: "/siswa/pengembalian",
            title: "Pengembalian Buku",
            description: "Lihat daftar buku yang sedang Anda pinjam dan tandai selesai dikembalikan.",
            actionLabel: "Proses pengembalian",
            icon: <RotateCcw size={19} />,
          },
          {
            href: "/siswa/cari",
            title: "Pencarian Kondisi Tertentu",
            description: "Cari buku tersedia atau habis serta telusuri riwayat transaksi Anda.",
            actionLabel: "Buka pencarian",
            icon: <Search size={19} />,
          },
        ]}
      />

      <div className="section-title">
        <h2>Transaksi Terakhir</h2>
        <Link href="/siswa/pengembalian" className="link-action">
          Lihat semua pinjaman
        </Link>
      </div>

      <section className="panel">
        <div className="panel-body flush">
          {recent.items.length === 0 ? (
            <EmptyState
              title="Belum ada transaksi peminjaman"
              description="Mulai pinjam buku dari katalog perpustakaan."
              action={
                <Link href="/siswa/peminjaman" className="btn btn-primary">
                  <BookPlus size={15} /> Pinjam Buku Sekarang
                </Link>
              }
            />
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Buku</th>
                    <th>Tgl Pinjam</th>
                    <th>Target Kembali</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.items.map((item) => (
                    <tr key={item.id}>
                      <td className="mono">{item.kode_transaksi}</td>
                      <td className="strong">
                        {item.judul_buku}
                        <span className="sub">{item.kode_buku}</span>
                      </td>
                      <td>{formatDateShort(item.tanggal_pinjam)}</td>
                      <td>{formatDateShort(item.tanggal_target)}</td>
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
    </>
  );
}
