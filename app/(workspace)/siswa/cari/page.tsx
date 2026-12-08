import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PageHeader from "@/app/components/PageHeader";
import PencarianPanel from "@/app/components/PencarianPanel";
import { requireRole } from "@/lib/server/auth";
import { cariKondisiTertentu } from "@/lib/server/services/cari";

export const metadata: Metadata = { title: "Pencarian Buku" };

export default async function SiswaCariPage() {
  const actor = await requireRole("siswa");
  const initialResult = await cariKondisiTertentu(actor, { tipe: "buku", page: 1, limit: 12 });

  return (
    <>
      <PageHeader
        title="Pencarian Kondisi Tertentu"
        description="Cari koleksi buku berdasarkan kondisi ketersediaan (tersedia atau habis) serta transaksi Anda."
        actions={
          <Link href="/siswa" className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden="true" /> Kembali ke Dashboard
          </Link>
        }
      />
      <PencarianPanel role="siswa" initialResult={initialResult} />
    </>
  );
}
