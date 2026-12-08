import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PageHeader from "@/app/components/PageHeader";
import TransaksiAdminManager from "@/app/components/TransaksiAdminManager";
import { requireRole } from "@/lib/server/auth";
import { listAnggota } from "@/lib/server/services/anggota";
import { listBuku } from "@/lib/server/services/buku";
import { listTransaksi } from "@/lib/server/services/transaksi";

export const metadata: Metadata = { title: "Transaksi Sirkulasi" };

export default async function AdminTransaksiPage() {
  const actor = await requireRole("admin");
  const [trx, buku, anggota] = await Promise.all([
    listTransaksi(actor, { page: 1, limit: 12 }),
    listBuku(actor, { page: 1, limit: 100 }),
    listAnggota(actor, { page: 1, limit: 100 }),
  ]);

  return (
    <>
      <PageHeader
        title="Transaksi Sirkulasi"
        description="Catat peminjaman, proses pengembalian buku, ubah catatan/target kembali, atau hapus transaksi."
        actions={
          <Link href="/admin" className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden="true" /> Kembali ke Dashboard
          </Link>
        }
      />
      <TransaksiAdminManager
        initialItems={trx.items}
        initialPagination={trx.pagination}
        initialBuku={buku.items}
        initialAnggota={anggota.items}
      />
    </>
  );
}
