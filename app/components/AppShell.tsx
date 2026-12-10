import Link from "next/link";
import { BookMarked } from "lucide-react";
import { formatDate } from "@/lib/format";
import type { SessionUser } from "@/lib/types";
import LogoutButton from "./LogoutButton";
import SidebarNav from "./SidebarNav";

export default function AppShell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  const home = user.role === "admin" ? "/admin" : "/siswa";
  const initial = user.nama.slice(0, 1).toUpperCase();
  const sub = user.role === "siswa" && user.nis ? `NIS ${user.nis}${user.kelas ? ` · ${user.kelas}` : ""}` : "Admin Perpustakaan";

  return (
    <div className="app-shell">
      <aside className="rail">
        <Link href={home} className="brand">
          <span className="brand-mark" aria-hidden="true">
            <BookMarked size={20} />
          </span>
          <span className="brand-text">
            <strong>Pustakain</strong>
            <small>Perpustakaan Digital</small>
          </span>
        </Link>

        <div>
          <p className="rail-label">Menu</p>
          <SidebarNav role={user.role} />
        </div>

        <div className="rail-footer">
          <div className="user-chip">
            <span className="avatar" aria-hidden="true">
              {initial}
            </span>
            <div className="user-meta">
              <strong>{user.nama}</strong>
              <span>{sub}</span>
            </div>
          </div>
          <LogoutButton />
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-context">
            <span className="live-dot" aria-hidden="true" />
            <span>Sirkulasi perpustakaan sekolah</span>
          </div>
          <div className="topbar-right">
            <span className={`role-chip ${user.role}`}>{user.role === "admin" ? "Admin" : "Siswa"}</span>
            <span className="date-chip">{formatDate(new Date())}</span>
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
