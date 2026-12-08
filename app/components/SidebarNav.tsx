"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  BookOpen,
  BookPlus,
  LayoutDashboard,
  RotateCcw,
  Search,
  Users,
} from "lucide-react";
import type { Role } from "@/lib/types";

type NavItem = {
  href: string;
  label: string;
  icon: "dashboard" | "buku" | "transaksi" | "anggota" | "cari" | "pinjam" | "kembali";
  exact?: boolean;
};

const NAV: Record<Role, NavItem[]> = {
  admin: [
    { href: "/admin", label: "Dashboard & Menu", icon: "dashboard", exact: true },
    { href: "/admin/buku", label: "Kelola Data Buku", icon: "buku" },
    { href: "/admin/transaksi", label: "Transaksi Sirkulasi", icon: "transaksi" },
    { href: "/admin/anggota", label: "Kelola Anggota", icon: "anggota" },
    { href: "/admin/cari", label: "Pencarian Kondisi", icon: "cari" },
  ],
  siswa: [
    { href: "/siswa", label: "Dashboard & Menu", icon: "dashboard", exact: true },
    { href: "/siswa/peminjaman", label: "Peminjaman Buku", icon: "pinjam" },
    { href: "/siswa/pengembalian", label: "Pengembalian Buku", icon: "kembali" },
    { href: "/siswa/cari", label: "Pencarian Buku", icon: "cari" },
  ],
};

function renderIcon(icon: NavItem["icon"]) {
  switch (icon) {
    case "dashboard":
      return <LayoutDashboard size={17} aria-hidden="true" />;
    case "buku":
      return <BookOpen size={17} aria-hidden="true" />;
    case "transaksi":
      return <ArrowLeftRight size={17} aria-hidden="true" />;
    case "anggota":
      return <Users size={17} aria-hidden="true" />;
    case "cari":
      return <Search size={17} aria-hidden="true" />;
    case "pinjam":
      return <BookPlus size={17} aria-hidden="true" />;
    case "kembali":
      return <RotateCcw size={17} aria-hidden="true" />;
  }
}

export default function SidebarNav({ role }: { role: Role }) {
  const pathname = usePathname();
  return (
    <nav className="rail-nav" aria-label={`Menu ${role}`}>
      {NAV[role].map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className="nav-link"
            aria-current={active ? "page" : undefined}
          >
            {renderIcon(item.icon)}
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
