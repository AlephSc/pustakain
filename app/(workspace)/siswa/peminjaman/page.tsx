import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PageHeader from "@/app/components/PageHeader";
import PeminjamanForm from "@/app/components/PeminjamanForm";
import { requireRole } from "@/lib/server/auth";
import { listBuku } from "@/lib/server/services/buku";

export const metadata: Metadata = { title: "Peminjaman Buku" };

export default async function SiswaPeminjamanPage() {
  const actor = await requireRole("siswa");
  const { items } = await listBuku(actor, { page: 1, limit: 100 });

  return (
    <>
      <PageHeader
        title="Peminjaman Buku"
        description="Pilih buku dari katalog yang tersedia lalu konfirmasi peminjaman atas nama akun anggota Anda."
        actions={
          <Link href="/siswa" className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden="true" /> Kembali ke Dashboard
          </Link>
        }
      />
      <PeminjamanForm initialBuku={items} />
    </>
  );
}
