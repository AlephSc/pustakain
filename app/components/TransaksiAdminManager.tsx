"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, LoaderCircle, Pencil, RotateCcw, Search, Trash2, X } from "lucide-react";
import { formatDateShort, formatNumber } from "@/lib/format";
import type { AnggotaRow, BukuRow, Pagination as PaginationData, StatusTransaksi, TransaksiRow } from "@/lib/types";
import { Alert } from "./Alert";
import { StatusTransaksiBadge } from "./Badges";
import EmptyState from "./EmptyState";
import ModalKonfirmasiHapus from "./ModalKonfirmasiHapus";
import Pagination from "./Pagination";

export default function TransaksiAdminManager({
  initialItems,
  initialPagination,
  initialBuku,
  initialAnggota,
}: {
  initialItems: TransaksiRow[];
  initialPagination: PaginationData;
  initialBuku: BukuRow[];
  initialAnggota: AnggotaRow[];
}) {
  const router = useRouter();
  const [items, setItems] = useState<TransaksiRow[]>(initialItems);
  const [pagination, setPagination] = useState<PaginationData>(initialPagination);
  const [books, setBooks] = useState<BukuRow[]>(initialBuku);
  const [members] = useState<AnggotaRow[]>(initialAnggota.filter((m) => m.aktif));

  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [anggotaId, setAnggotaId] = useState<number>(() => initialAnggota.find((m) => m.aktif)?.id ?? 0);
  const [bukuId, setBukuId] = useState<number>(() => initialBuku.find((b) => b.aktif && b.tersedia > 0)?.id ?? 0);
  const [tanggalTarget, setTanggalTarget] = useState("");
  const [catatan, setCatatan] = useState("");

  const [editing, setEditing] = useState<TransaksiRow | null>(null);
  const [editStatus, setEditStatus] = useState<StatusTransaksi>("dipinjam");
  const [editTarget, setEditTarget] = useState("");
  const [editCatatan, setEditCatatan] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<TransaksiRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [returningId, setReturningId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<{ variant: "success" | "error"; message: string } | null>(null);

  const availableBooks = books.filter((b) => b.aktif && b.tersedia > 0);

  async function refreshAll(page = pagination.page, nextQ = q, nextStatus = statusFilter) {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(pagination.limit || 12),
    });
    if (nextQ.trim()) params.set("q", nextQ.trim());
    if (nextStatus) params.set("status", nextStatus);

    const [trxRes, bukuRes] = await Promise.all([
      fetch(`/api/transaksi?${params.toString()}`),
      fetch("/api/buku?limit=100"),
    ]);
    if (trxRes.ok) {
      const d = await trxRes.json();
      setItems(d.items || []);
      if (d.pagination) setPagination(d.pagination);
    }
    if (bukuRes.ok) {
      const b = await bukuRes.json();
      const list: BukuRow[] = b.items || [];
      setBooks(list);
      if (!list.some((x) => x.id === bukuId && x.aktif && x.tersedia > 0)) {
        setBukuId(list.find((x) => x.aktif && x.tersedia > 0)?.id ?? 0);
      }
    }
  }

  function startEdit(row: TransaksiRow) {
    setEditing(row);
    setEditStatus(row.status);
    setEditTarget(row.tanggal_target ?? "");
    setEditCatatan(row.catatan ?? "");
    setNotice(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      if (editing) {
        const res = await fetch(`/api/transaksi/${editing.id}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Origin: window.location.origin,
          },
          body: JSON.stringify({
            status: editStatus,
            tanggal_target: editTarget || null,
            catatan: editCatatan.trim() || null,
          }),
        });
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error?.message || "Gagal memperbarui transaksi.");
        setNotice({ variant: "success", message: `Transaksi ${editing.kode_transaksi} diperbarui.` });
        setEditing(null);
      } else {
        const res = await fetch("/api/transaksi", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: window.location.origin,
          },
          body: JSON.stringify({
            anggota_id: anggotaId,
            buku_id: bukuId,
            tanggal_target: tanggalTarget || undefined,
            catatan: catatan.trim() || undefined,
          }),
        });
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error?.message || "Gagal membuat transaksi.");
        setNotice({ variant: "success", message: `Transaksi ${body.item.kode_transaksi} berhasil dicatat.` });
        setCatatan("");
      }
      await refreshAll(editing ? pagination.page : 1);
      router.refresh();
    } catch (caught) {
      setNotice({
        variant: "error",
        message: caught instanceof Error ? caught.message : "Operasi transaksi gagal.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function prosesKembali(row: TransaksiRow) {
    if (returningId !== null) return;
    setReturningId(row.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/transaksi/${row.id}/kembali`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: window.location.origin,
        },
        body: JSON.stringify({}),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.message || "Pengembalian gagal.");
      setNotice({ variant: "success", message: `Transaksi ${row.kode_transaksi} ditandai dikembalikan.` });
      await refreshAll(pagination.page);
      router.refresh();
    } catch (caught) {
      setNotice({
        variant: "error",
        message: caught instanceof Error ? caught.message : "Gagal memproses kembali.",
      });
    } finally {
      setReturningId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/transaksi/${deleteTarget.id}`, {
        method: "DELETE",
        headers: { Origin: window.location.origin },
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.message || "Gagal menghapus transaksi.");
      setNotice({ variant: "success", message: `Transaksi ${deleteTarget.kode_transaksi} dihapus.` });
      setDeleteTarget(null);
      await refreshAll(pagination.page);
      router.refresh();
    } catch (caught) {
      setDeleteTarget(null);
      setNotice({
        variant: "error",
        message: caught instanceof Error ? caught.message : "Gagal menghapus transaksi.",
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      {notice ? <Alert variant={notice.variant} message={notice.message} onDismiss={() => setNotice(null)} toast /> : null}

      <div className="split-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Daftar Transaksi Sirkulasi ({formatNumber(pagination.total)})</h2>
              <p>Kelola seluruh transaksi peminjaman dan pengembalian anggota.</p>
            </div>
          </div>

          <div className="panel-body" style={{ paddingBottom: 0 }}>
            <form
              className="filter-bar"
              onSubmit={(e) => {
                e.preventDefault();
                void refreshAll(1);
              }}
            >
              <div className="field">
                <label htmlFor="filter-trx-q">Cari kode / judul / anggota</label>
                <input
                  id="filter-trx-q"
                  type="search"
                  className="input"
                  placeholder="contoh: TRX-2026 atau Alya"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="filter-trx-status">Status</label>
                <select
                  id="filter-trx-status"
                  className="select"
                  value={statusFilter}
                  onChange={(e) => {
                    const next = e.target.value;
                    setStatusFilter(next);
                    void refreshAll(1, q, next);
                  }}
                >
                  <option value="">Semua status</option>
                  <option value="dipinjam">Sedang dipinjam</option>
                  <option value="dikembalikan">Sudah dikembalikan</option>
                </select>
              </div>
              <div className="filter-actions">
                <button type="submit" className="btn btn-secondary">
                  <Search size={15} aria-hidden="true" /> Filter
                </button>
              </div>
            </form>
          </div>

          <div className="panel-body flush">
            {items.length === 0 ? (
              <EmptyState title="Belum ada transaksi sesuai filter" description="Tambahkan transaksi baru atau ubah kata kunci pencarian." />
            ) : (
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>Kode</th>
                      <th>Anggota</th>
                      <th>Buku</th>
                      <th>Pinjam / Kembali</th>
                      <th>Status</th>
                      <th className="num">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((row) => (
                      <tr key={row.id}>
                        <td className="mono">{row.kode_transaksi}</td>
                        <td>
                          {row.nama_anggota}
                          <span className="sub">NIS {row.nis}</span>
                        </td>
                        <td className="strong">
                          {row.judul_buku}
                          <span className="sub">{row.kode_buku}</span>
                        </td>
                        <td>
                          {formatDateShort(row.tanggal_pinjam)}
                          <span className="sub">
                            {row.tanggal_kembali ? `Kembali: ${formatDateShort(row.tanggal_kembali)}` : `Target: ${formatDateShort(row.tanggal_target)}`}
                          </span>
                        </td>
                        <td>
                          <StatusTransaksiBadge status={row.status} />
                        </td>
                        <td className="num">
                          <div className="table-actions">
                            {row.status === "dipinjam" ? (
                              <button
                                type="button"
                                className="icon-btn"
                                title="Proses pengembalian"
                                aria-label={`Kembalikan ${row.kode_transaksi}`}
                                disabled={returningId !== null}
                                onClick={() => void prosesKembali(row)}
                              >
                                <RotateCcw size={15} aria-hidden="true" />
                              </button>
                            ) : null}
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Ubah ${row.kode_transaksi}`}
                              onClick={() => startEdit(row)}
                            >
                              <Pencil size={15} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="icon-btn link-danger"
                              aria-label={`Hapus ${row.kode_transaksi}`}
                              onClick={() => setDeleteTarget(row)}
                            >
                              <Trash2 size={15} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination pagination={pagination} onPageChange={(nextPage) => void refreshAll(nextPage)} />
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>{editing ? `Ubah ${editing.kode_transaksi}` : "Tambah Transaksi Peminjaman"}</h2>
              <p>
                {editing
                  ? `${editing.nama_anggota} — ${editing.judul_buku}`
                  : "Catat peminjaman buku untuk anggota aktif."}
              </p>
            </div>
            {editing ? (
              <button type="button" className="icon-btn" onClick={() => setEditing(null)} aria-label="Batal ubah">
                <X size={16} aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <div className="panel-body">
            <form onSubmit={submit} className="stack">
              {editing ? (
                <>
                  <div className="field">
                    <label htmlFor="edit-trx-status">Status Transaksi</label>
                    <select
                      id="edit-trx-status"
                      className="select"
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as StatusTransaksi)}
                    >
                      <option value="dipinjam">Dipinjam</option>
                      <option value="dikembalikan">Dikembalikan</option>
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="edit-trx-target">Tanggal Target Kembali</label>
                    <input
                      id="edit-trx-target"
                      type="date"
                      className="input"
                      value={editTarget}
                      onChange={(e) => setEditTarget(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="edit-trx-catatan">Catatan</label>
                    <textarea
                      id="edit-trx-catatan"
                      className="textarea"
                      maxLength={255}
                      value={editCatatan}
                      onChange={(e) => setEditCatatan(e.target.value)}
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="field">
                    <label htmlFor="trx-anggota">Anggota Peminjam</label>
                    <select
                      id="trx-anggota"
                      className="select"
                      value={anggotaId || ""}
                      onChange={(e) => setAnggotaId(Number(e.target.value))}
                      required
                    >
                      {members.length === 0 ? (
                        <option value="">Belum ada anggota aktif</option>
                      ) : (
                        members.map((m) => (
                          <option key={m.id} value={m.id}>
                            [{m.nis}] {m.nama} {m.kelas ? `(${m.kelas})` : ""}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div className="field">
                    <label htmlFor="trx-buku">Buku Dipinjam</label>
                    <select
                      id="trx-buku"
                      className="select"
                      value={bukuId || ""}
                      onChange={(e) => setBukuId(Number(e.target.value))}
                      required
                    >
                      {availableBooks.length === 0 ? (
                        <option value="">Tidak ada buku tersedia</option>
                      ) : (
                        availableBooks.map((b) => (
                          <option key={b.id} value={b.id}>
                            [{b.kode_buku}] {b.judul} (sisa {b.tersedia})
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div className="field">
                    <label htmlFor="trx-target">Target Kembali (opsional)</label>
                    <input
                      id="trx-target"
                      type="date"
                      className="input"
                      value={tanggalTarget}
                      onChange={(e) => setTanggalTarget(e.target.value)}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="trx-catatan">Catatan (opsional)</label>
                    <textarea
                      id="trx-catatan"
                      className="textarea"
                      maxLength={255}
                      value={catatan}
                      onChange={(e) => setCatatan(e.target.value)}
                      placeholder="Catatan singkat peminjaman"
                    />
                  </div>
                </>
              )}

              <div className="form-actions" style={{ marginTop: 4 }}>
                {editing ? (
                  <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)} disabled={busy}>
                    Batal
                  </button>
                ) : null}
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy || (!editing && (!anggotaId || !bukuId))}
                >
                  {busy ? (
                    <LoaderCircle size={16} className="spin" aria-hidden="true" />
                  ) : (
                    <ArrowLeftRight size={16} aria-hidden="true" />
                  )}
                  {busy ? "Menyimpan…" : editing ? "Simpan Perubahan" : "Simpan Transaksi"}
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>

      <ModalKonfirmasiHapus
        open={Boolean(deleteTarget)}
        title="Hapus Transaksi"
        targetLabel={deleteTarget ? `${deleteTarget.kode_transaksi} (${deleteTarget.judul_buku})` : undefined}
        description="Jika transaksi masih berstatus dipinjam, stok tersedia buku akan otomatis dikembalikan."
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
