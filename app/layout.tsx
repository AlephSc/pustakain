import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Pustakain — Perpustakaan Sekolah Digital", template: "%s — Pustakain" },
  description: "Aplikasi Perpustakaan Sekolah Digital untuk peminjaman, pengembalian, dan pendataan buku.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#101114",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
