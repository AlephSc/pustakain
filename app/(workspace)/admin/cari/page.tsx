import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PageHeader from "@/app/components/PageHeader";
import PencarianPanel from "@/app/components/PencarianPanel";
import { requireRole } from "@/lib/server/auth";
import { cariKondisiTertentu } from "@/lib/server/services/cari";

export const metadata: Metadata = { title: "Pencarian Kondisi Tertentu" };

export default async function AdminCariPage() {
  const actor = await requireRole("admin");
  const initialResult = await cariKondisiTertentu(actor, { tipe: "buku", page: 1, limit: 12 });

  return (
    <>
      <PageHeader
        title="Pencarian Kondisi Tertentu"
        description="Telusuri data buku (tersedia/habis), transaksi (dipinjam/dikembalikan & tanggal), atau anggota (NIS/nama/kelas)."
        actions={
          <Link href="/admin" className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden="true" /> Kembali ke Dashboard
          </Link>
        }
      />
      <PencarianPanel role="admin" initialResult={initialResult} />
    </>
  );
}
