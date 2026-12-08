import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import AnggotaManager from "@/app/components/AnggotaManager";
import PageHeader from "@/app/components/PageHeader";
import { requireRole } from "@/lib/server/auth";
import { listAnggota } from "@/lib/server/services/anggota";

export const metadata: Metadata = { title: "Kelola Anggota" };

export default async function AdminAnggotaPage() {
  const actor = await requireRole("admin");
  const { items, pagination } = await listAnggota(actor, { page: 1, limit: 12 });

  return (
    <>
      <PageHeader
        title="Kelola Anggota"
        description="Kelola data anggota perpustakaan serta sinkronisasi akun masuk siswa."
        actions={
          <Link href="/admin" className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden="true" /> Kembali ke Dashboard
          </Link>
        }
      />
      <AnggotaManager initialItems={items} initialPagination={pagination} />
    </>
  );
}
