import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import BukuManager from "@/app/components/BukuManager";
import PageHeader from "@/app/components/PageHeader";
import { requireRole } from "@/lib/server/auth";
import { listBuku } from "@/lib/server/services/buku";

export const metadata: Metadata = { title: "Kelola Data Buku" };

export default async function AdminBukuPage() {
  const actor = await requireRole("admin");
  const { items, pagination } = await listBuku(actor, { page: 1, limit: 12 });

  return (
    <>
      <PageHeader
        title="Kelola Data Buku"
        description="Tambah, ubah, dan hapus data buku perpustakaan dengan penyesuaian otomatis jumlah tersedia."
        actions={
          <Link href="/admin" className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden="true" /> Kembali ke Dashboard
          </Link>
        }
      />
      <BukuManager initialItems={items} initialPagination={pagination} />
    </>
  );
}
