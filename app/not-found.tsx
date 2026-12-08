import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";

export default function NotFound() {
  return (
    <main className="login-main" style={{ minHeight: "100vh" }}>
      <div className="panel" style={{ maxWidth: 460, width: "100%" }}>
        <div className="panel-body empty">
          <div className="empty-icon">
            <BookOpen size={20} />
          </div>
          <h1 style={{ fontSize: 18, marginBottom: 6 }}>Halaman tidak ditemukan</h1>
          <p style={{ marginBottom: 18 }}>
            Alamat yang Anda buka tidak tersedia di sistem perpustakaan Pustakain.
          </p>
          <Link href="/" className="btn btn-primary">
            <ArrowLeft size={16} /> Kembali ke beranda
          </Link>
        </div>
      </div>
    </main>
  );
}
