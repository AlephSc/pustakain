"use client";

import { useState, type FormEvent } from "react";
import { LoaderCircle, RotateCcw, Search } from "lucide-react";
import { formatDateShort, formatNumber } from "@/lib/format";
import type { AnggotaRow, BukuRow, Pagination as PaginationData, Role, TransaksiRow } from "@/lib/types";
import { Alert } from "./Alert";
import { AktifBadge, StatusTransaksiBadge, StokBadge } from "./Badges";
import EmptyState from "./EmptyState";
import Pagination from "./Pagination";

type SearchResult =
  | { tipe: "buku"; items: BukuRow[]; pagination: PaginationData }
  | { tipe: "anggota"; items: AnggotaRow[]; pagination: PaginationData }
  | { tipe: "transaksi"; items: TransaksiRow[]; pagination: PaginationData };

export default function PencarianPanel({
  role,
  initialResult,
}: {
  role: Role;
  initialResult: SearchResult;
}) {
  const [tipe, setTipe] = useState<"buku" | "anggota" | "transaksi">(initialResult.tipe);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [dari, setDari] = useState("");
  const [sampai, setSampai] = useState("");
  const [result, setResult] = useState<SearchResult>(initialResult);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function runSearch(
    nextPage = 1,
    override?: { tipe?: "buku" | "anggota" | "transaksi"; q?: string; status?: string; dari?: string; sampai?: string },
  ) {
    const activeTipe = override?.tipe ?? tipe;
    const activeQ = override?.q ?? q;
    const activeStatus = override?.status ?? status;
    const activeDari = override?.dari ?? dari;
    const activeSampai = override?.sampai ?? sampai;

    setBusy(true);
    setError("");
    try {
      const params = new URLSearchParams({
        tipe: activeTipe,
        page: String(nextPage),
        limit: "12",
      });
      if (activeQ.trim()) params.set("q", activeQ.trim());
      if (activeStatus) params.set("status", activeStatus);
      if (activeTipe === "transaksi" && activeDari) params.set("dari", activeDari);
      if (activeTipe === "transaksi" && activeSampai) params.set("sampai", activeSampai);

      const res = await fetch(`/api/cari?${params.toString()}`);
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(body?.error?.message || "Pencarian gagal dijalankan.");
      }
      setResult(body as SearchResult);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Pencarian gagal.");
    } finally {
      setBusy(false);
    }
  }

  function gantiTipe(nextTipe: "buku" | "anggota" | "transaksi") {
    setTipe(nextTipe);
    setStatus("");
    setDari("");
    setSampai("");
    void runSearch(1, { tipe: nextTipe, status: "", dari: "", sampai: "" });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runSearch(1);
  }

  function reset() {
    setQ("");
    setStatus("");
    setDari("");
    setSampai("");
    void runSearch(1, { q: "", status: "", dari: "", sampai: "" });
  }

  const tabs: Array<{ key: "buku" | "anggota" | "transaksi"; label: string }> =
    role === "admin"
      ? [
          { key: "buku", label: "Cari Data Buku" },
          { key: "transaksi", label: "Cari Transaksi" },
          { key: "anggota", label: "Cari Anggota" },
        ]
      : [
          { key: "buku", label: "Cari Data Buku" },
          { key: "transaksi", label: "Cari Transaksi Saya" },
        ];

  return (
    <>
      {error ? <Alert variant="error" message={error} onDismiss={() => setError("")} /> : null}

      <div className="preset-row" role="tablist" aria-label="Kategori pencarian">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            className="preset"
            aria-selected={tipe === tab.key}
            aria-pressed={tipe === tab.key}
            onClick={() => gantiTipe(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <form className="filter-bar" onSubmit={submit}>
        <div className="field">
          <label htmlFor="cari-q">
            {tipe === "buku"
              ? "Kata kunci buku (judul, kode, penulis)"
              : tipe === "anggota"
                ? "Kata kunci anggota (NIS, nama, kelas)"
                : "Kata kunci transaksi (kode, judul, nama/NIS)"}
          </label>
          <input
            id="cari-q"
            type="search"
            className="input"
            placeholder="Ketik kata kunci pencarian…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            maxLength={100}
          />
        </div>

        <div className="field">
          <label htmlFor="cari-status">Kondisi / Status</label>
          <select
            id="cari-status"
            className="select"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">Semua kondisi</option>
            {tipe === "buku" ? (
              <>
                <option value="tersedia">Tersedia (stok &gt; 0)</option>
                <option value="habis">Stok habis (0)</option>
                {role === "admin" ? <option value="aktif">Buku aktif</option> : null}
                {role === "admin" ? <option value="nonaktif">Buku nonaktif</option> : null}
              </>
            ) : tipe === "anggota" ? (
              <>
                <option value="aktif">Anggota aktif</option>
                <option value="nonaktif">Anggota nonaktif</option>
              </>
            ) : (
              <>
                <option value="dipinjam">Sedang dipinjam</option>
                <option value="dikembalikan">Sudah dikembalikan</option>
              </>
            )}
          </select>
        </div>

        {tipe === "transaksi" ? (
          <>
            <div className="field">
              <label htmlFor="cari-dari">Pinjam dari</label>
              <input
                id="cari-dari"
                type="date"
                className="input"
                value={dari}
                onChange={(e) => setDari(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="cari-sampai">Pinjam sampai</label>
              <input
                id="cari-sampai"
                type="date"
                className="input"
                value={sampai}
                onChange={(e) => setSampai(e.target.value)}
              />
            </div>
          </>
        ) : null}

        <div className="filter-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? <LoaderCircle size={15} className="spin" aria-hidden="true" /> : <Search size={15} aria-hidden="true" />}
            Cari
          </button>
          <button type="button" className="btn btn-secondary" onClick={reset} disabled={busy}>
            <RotateCcw size={15} aria-hidden="true" /> Reset
          </button>
        </div>
      </form>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>
              Hasil Pencarian ({formatNumber(result.pagination.total)} data)
            </h2>
            <p>Menampilkan maksimal {result.pagination.limit} data per halaman.</p>
          </div>
        </div>
        <div className="panel-body flush">
          {result.items.length === 0 ? (
            <EmptyState
              title="Tidak ada data yang cocok"
              description="Ubah kata kunci atau filter kondisi untuk mencoba pencarian lain."
            />
          ) : result.tipe === "buku" ? (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Judul</th>
                    <th>Penulis / Penerbit</th>
                    <th className="num">Tahun</th>
                    <th>Kondisi Stok</th>
                  </tr>
                </thead>
                <tbody>
                  {result.items.map((item) => (
                    <tr key={item.id}>
                      <td className="mono">{item.kode_buku}</td>
                      <td className="strong">{item.judul}</td>
                      <td>
                        {item.penulis || "—"}
                        <span className="sub">{item.penerbit || "—"}</span>
                      </td>
                      <td className="num">{item.tahun ?? "—"}</td>
                      <td>
                        <StokBadge tersedia={item.tersedia} stok={item.stok} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : result.tipe === "anggota" ? (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>NIS</th>
                    <th>Nama</th>
                    <th>Kelas</th>
                    <th>Username</th>
                    <th className="num">Pinjaman Aktif</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {result.items.map((item) => (
                    <tr key={item.id}>
                      <td className="mono">{item.nis}</td>
                      <td className="strong">{item.nama}</td>
                      <td>{item.kelas || "—"}</td>
                      <td className="mono">{item.username || "—"}</td>
                      <td className="num">{formatNumber(item.pinjaman_aktif)}</td>
                      <td>
                        <AktifBadge aktif={item.aktif} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Buku</th>
                    <th>Anggota</th>
                    <th>Tgl Pinjam</th>
                    <th>Tgl Kembali</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {result.items.map((item) => (
                    <tr key={item.id}>
                      <td className="mono">{item.kode_transaksi}</td>
                      <td className="strong">
                        {item.judul_buku}
                        <span className="sub">{item.kode_buku}</span>
                      </td>
                      <td>
                        {item.nama_anggota}
                        <span className="sub">NIS {item.nis}</span>
                      </td>
                      <td>{formatDateShort(item.tanggal_pinjam)}</td>
                      <td>{formatDateShort(item.tanggal_kembali)}</td>
                      <td>
                        <StatusTransaksiBadge status={item.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <Pagination pagination={result.pagination} onPageChange={(nextPage) => void runSearch(nextPage)} />
        </div>
      </section>
    </>
  );
}
