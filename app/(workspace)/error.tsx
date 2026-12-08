"use client";

export default function WorkspaceError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="panel">
      <div className="panel-body empty">
        <h2 style={{ fontSize: 17, marginBottom: 6 }}>Gagal memuat halaman</h2>
        <p style={{ marginBottom: 14 }}>Terjadi kesalahan saat mengambil data dari server.</p>
        <button type="button" className="btn btn-primary" onClick={() => reset()}>
          Coba lagi
        </button>
      </div>
    </div>
  );
}
