import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BookMarked } from "lucide-react";
import { dashboardFor, getSessionUser } from "@/lib/server/auth";
import LoginForm, { type DemoAccount } from "./LoginForm";

export const metadata: Metadata = { title: "Masuk" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect(dashboardFor(user.role));

  const showDemo = process.env.NODE_ENV !== "production" || process.env.PUSTAKAIN_SHOW_DEMO === "1";
  const demoAccounts: DemoAccount[] = showDemo
    ? [
        { role: "siswa", label: "Siswa 1", username: "siswa1", password: process.env.PUSTAKAIN_DEMO_SISWA_PASSWORD || "Siswa#2026" },
        { role: "admin", label: "Admin", username: "admin", password: process.env.PUSTAKAIN_DEMO_ADMIN_PASSWORD || "Admin#2026" },
      ]
    : [];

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

          <h1>Kelola buku dan peminjaman dengan rapi.</h1>
          <p className="lead">
            Sistem perpustakaan sekolah dua peran yang mengikuti flowmap usulan: pendaftaran anggota, sirkulasi
            peminjaman &amp; pengembalian buku, hingga pencarian kondisi tertentu.
          </p>

          <ul className="login-roles">
            <li>
              <span className="num">01</span>
              <div>
                <b>Siswa / Anggota</b>
                Daftar anggota baru, pinjam buku yang tersedia, proses pengembalian, dan cari katalog buku.
              </div>
            </li>
            <li>
              <span className="num">02</span>
              <div>
                <b>Admin Perpustakaan</b>
                Kelola data buku, transaksi sirkulasi, data anggota, dan pencarian kondisi tertentu.
              </div>
            </li>
          </ul>
        </div>
        <div className="login-foot">UKK RPL Paket 4 · Mode offline localhost &amp; PostgreSQL</div>
      </aside>

      <main className="login-main">
        <LoginForm showDemo={showDemo} demoAccounts={demoAccounts} />
      </main>
    </div>
  );
}
