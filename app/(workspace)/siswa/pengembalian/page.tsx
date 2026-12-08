import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PageHeader from "@/app/components/PageHeader";
import PengembalianManager from "@/app/components/PengembalianManager";
import { requireRole } from "@/lib/server/auth";
import { listTransaksi } from "@/lib/server/services/transaksi";

export const metadata: Metadata = { title: "Pengembalian Buku" };

export default async function SiswaPengembalianPage() {
  const actor = await requireRole("siswa");
  const { items } = await listTransaksi(actor, { page: 1, limit: 100 });

  return (
    <>
      <PageHeader
        title="Pengembalian Buku"
        description="Proses pengembalian buku yang sedang Anda pinjam agar stok tersedia bertambah kembali."
        actions={
          <Link href="/siswa" className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden="true" /> Kembali ke Dashboard
          </Link>
        }
      />
      <PengembalianManager initialItems={items} />
    </>
  );
}
