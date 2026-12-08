import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BookMarked } from "lucide-react";
import { dashboardFor, getSessionUser } from "@/lib/server/auth";
import DaftarForm from "./DaftarForm";

export const metadata: Metadata = { title: "Daftar Anggota" };
export const dynamic = "force-dynamic";

export default async function DaftarPage() {
  const user = await getSessionUser();
  if (user) redirect(dashboardFor(user.role));

  return (
    <div className="login-shell">
      <aside className="login-aside">
        <div>
          <div className="login-brand">
            <span className="brand-mark" aria-hidden="true">
              <BookMarked size={22} />
            </span>
            <span>
              <strong>Pustakain</strong>
              <span>Perpustakaan Sekolah Digital</span>
            </span>
          </div>

          <h1>Bergabung menjadi anggota perpustakaan.</h1>
          <p className="lead">
            Sesuai alur flowmap sistem, siswa yang belum terdaftar sebagai anggota membuat akun anggota terlebih
            dahulu sebelum meminjam dan mengembalikan buku.
          </p>
        </div>
        <div className="login-foot">Pendaftaran anggota otomatis menghubungkan NIS ke akun login siswa.</div>
      </aside>

      <main className="login-main">
        <DaftarForm />
      </main>
    </div>
  );
}
