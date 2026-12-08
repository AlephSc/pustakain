"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="id">
      <body>
        <main className="login-main" style={{ minHeight: "100vh" }}>
          <div className="panel" style={{ maxWidth: 460, width: "100%" }}>
            <div className="panel-body empty">
              <h1 style={{ fontSize: 18, marginBottom: 8 }}>Terjadi gangguan tak terduga</h1>
              <p style={{ marginBottom: 16 }}>Muat ulang halaman atau coba beberapa saat lagi.</p>
              <button type="button" className="btn btn-primary" onClick={() => reset()}>
                Muat ulang
              </button>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
