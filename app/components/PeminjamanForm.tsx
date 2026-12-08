"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BookPlus, LoaderCircle, Search } from "lucide-react";
import { formatNumber } from "@/lib/format";
import type { BukuRow } from "@/lib/types";
import { Alert } from "./Alert";
import { StokBadge } from "./Badges";
import EmptyState from "./EmptyState";

export default function PeminjamanForm({ initialBuku }: { initialBuku: BukuRow[] }) {
  const router = useRouter();
  const [books, setBooks] = useState<BukuRow[]>(initialBuku);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number>(() => {
    const first = initialBuku.find((b) => b.tersedia > 0);
    return first ? first.id : 0;
  });
  const [tanggalTarget, setTanggalTarget] = useState("");
  const [catatan, setCatatan] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ variant: "success" | "error"; message: string } | null>(null);

  const filtered = books.filter((b) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      b.judul.toLowerCase().includes(term) ||
      b.kode_buku.toLowerCase().includes(term) ||
      (b.penulis ?? "").toLowerCase().includes(term)
    );
  });

  const availableBooks = books.filter((b) => b.tersedia > 0);

  async function refreshBuku() {
    const res = await fetch("/api/buku?limit=100");
    if (!res.ok) return;
    const data = await res.json();
    const items: BukuRow[] = data.items || [];
    setBooks(items);
    if (!items.some((b) => b.id === selectedId && b.tersedia > 0)) {
      const first = items.find((b) => b.tersedia > 0);
      setSelectedId(first ? first.id : 0);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !selectedId) return;
    setBusy(true);
    setNotice(null);
    try {
      const payload: Record<string, unknown> = {
        buku_id: selectedId,
        catatan: catatan.trim() || undefined,
      };
      if (tanggalTarget) payload.tanggal_target = tanggalTarget;

      const res = await fetch("/api/transaksi", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: window.location.origin,
        },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(body?.error?.message || "Peminjaman gagal diproses.");
      }

      setNotice({
        variant: "success",
        message: `Peminjaman berhasil dicatat (${body.item.kode_transaksi}) untuk buku "${body.item.judul_buku}".`,
      });
      setCatatan("");
      await refreshBuku();
      router.refresh();
    } catch (caught) {
      setNotice({
        variant: "error",
        message: caught instanceof Error ? caught.message : "Peminjaman gagal.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {notice ? <Alert variant={notice.variant} message={notice.message} onDismiss={() => setNotice(null)} toast /> : null}

      <div className="split-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Katalog Buku Perpustakaan</h2>
              <p>Pilih buku yang masih tersedia untuk dipinjam langsung.</p>
            </div>
            <div className="field" style={{ minWidth: 220 }}>
              <label htmlFor="cari-buku-pinjam" className="sr-only">
                Cari buku
              </label>
              <div style={{ position: "relative" }}>
                <Search
                  size={15}
                  aria-hidden="true"
                  style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--muted)" }}
                />
                <input
                  id="cari-buku-pinjam"
                  type="search"
                  className="input"
                  style={{ paddingLeft: 34 }}
                  placeholder="Cari judul / kode / penulis…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
          </div>
          <div className="panel-body flush">
            {filtered.length === 0 ? (
              <EmptyState title="Buku tidak ditemukan" description="Coba kata kunci lain atau kosongkan pencarian." />
            ) : (
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>Kode</th>
                      <th>Judul &amp; Penulis</th>
                      <th>Ketersediaan</th>
                      <th className="num">Pilih</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((book) => (
                      <tr key={book.id}>
                        <td className="mono">{book.kode_buku}</td>
                        <td className="strong">
                          {book.judul}
                          <span className="sub">
                            {book.penulis || "Penulis tidak dicatat"}
                            {book.tahun ? ` · ${book.tahun}` : ""}
                          </span>
                        </td>
                        <td>
                          <StokBadge tersedia={book.tersedia} stok={book.stok} />
                        </td>
                        <td className="num">
                          <button
                            type="button"
                            className={`btn btn-sm ${selectedId === book.id ? "btn-primary" : "btn-secondary"}`}
                            disabled={book.tersedia <= 0}
                            onClick={() => setSelectedId(book.id)}
                          >
                            {book.tersedia <= 0 ? "Stok Habis" : selectedId === book.id ? "Dipilih" : "Pilih"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Formulir Peminjaman</h2>
              <p>Mengurangi stok tersedia secara otomatis dalam transaksi database.</p>
            </div>
          </div>
          <div className="panel-body">
            <form onSubmit={submit} className="stack">
              <div className="field">
                <label htmlFor="buku-id">Buku yang dipinjam</label>
                <select
                  id="buku-id"
                  className="select"
                  value={selectedId || ""}
                  onChange={(e) => setSelectedId(Number(e.target.value))}
                  required
                >
                  {availableBooks.length === 0 ? (
                    <option value="">Semua stok buku sedang habis</option>
                  ) : (
                    availableBooks.map((b) => (
                      <option key={b.id} value={b.id}>
                        [{b.kode_buku}] {b.judul} (sisa {formatNumber(b.tersedia)})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="field">
                <label htmlFor="tanggal-target">Target kembali (opsional)</label>
                <input
                  id="tanggal-target"
                  type="date"
                  className="input"
                  value={tanggalTarget}
                  onChange={(e) => setTanggalTarget(e.target.value)}
                />
                <span className="hint">Kosongkan untuk standar 7 hari dari hari ini.</span>
              </div>

              <div className="field">
                <label htmlFor="catatan">Catatan peminjaman (opsional)</label>
                <textarea
                  id="catatan"
                  className="textarea"
                  placeholder="contoh: Referensi tugas mata pelajaran"
                  maxLength={255}
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={busy || !selectedId}>
                {busy ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : <BookPlus size={16} aria-hidden="true" />}
                {busy ? "Memproses…" : "Konfirmasi Peminjaman"}
              </button>
            </form>
          </div>
        </section>
      </div>
    </>
  );
}
