"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BookPlus, LoaderCircle, Pencil, Search, Trash2, X } from "lucide-react";
import { formatNumber } from "@/lib/format";
import type { BukuRow, Pagination as PaginationData } from "@/lib/types";
import { Alert } from "./Alert";
import { AktifBadge, StokBadge } from "./Badges";
import EmptyState from "./EmptyState";
import ModalKonfirmasiHapus from "./ModalKonfirmasiHapus";
import Pagination from "./Pagination";

type BukuFormState = {
  kode_buku: string;
  judul: string;
  penulis: string;
  penerbit: string;
  tahun: string;
  stok: string;
  aktif: boolean;
};

const EMPTY_FORM: BukuFormState = {
  kode_buku: "",
  judul: "",
  penulis: "",
  penerbit: "",
  tahun: "",
  stok: "1",
  aktif: true,
};

export default function BukuManager({
  initialItems,
  initialPagination,
}: {
  initialItems: BukuRow[];
  initialPagination: PaginationData;
}) {
  const router = useRouter();
  const [items, setItems] = useState<BukuRow[]>(initialItems);
  const [pagination, setPagination] = useState<PaginationData>(initialPagination);
  const [q, setQ] = useState("");
  const [kondisi, setKondisi] = useState("semua");
  const [form, setForm] = useState<BukuFormState>(EMPTY_FORM);
  const [editing, setEditing] = useState<BukuRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BukuRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<{ variant: "success" | "error"; message: string } | null>(null);

  async function load(page = pagination.page, nextQ = q, nextKondisi = kondisi) {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(pagination.limit || 12),
      kondisi: nextKondisi,
    });
    if (nextQ.trim()) params.set("q", nextQ.trim());
    const res = await fetch(`/api/buku?${params.toString()}`);
    if (!res.ok) return;
    const data = await res.json();
    setItems(data.items || []);
    if (data.pagination) setPagination(data.pagination);
  }

  function startEdit(row: BukuRow) {
    setEditing(row);
    setForm({
      kode_buku: row.kode_buku,
      judul: row.judul,
      penulis: row.penulis ?? "",
      penerbit: row.penerbit ?? "",
      tahun: row.tahun ? String(row.tahun) : "",
      stok: String(row.stok),
      aktif: row.aktif,
    });
    setNotice(null);
  }

  function cancelEdit() {
    setEditing(null);
    setForm(EMPTY_FORM);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const payload = {
        kode_buku: form.kode_buku.trim(),
        judul: form.judul.trim(),
        penulis: form.penulis.trim() || null,
        penerbit: form.penerbit.trim() || null,
        tahun: form.tahun.trim() ? Number(form.tahun.trim()) : null,
        stok: Number(form.stok),
        aktif: form.aktif,
      };
      const endpoint = editing ? `/api/buku/${editing.id}` : "/api/buku";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(endpoint, {
        method,
        headers: {
          "Content-Type": "application/json",
          Origin: window.location.origin,
        },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.message || "Gagal menyimpan data buku.");

      setNotice({
        variant: "success",
        message: editing ? `Buku "${body.item.judul}" berhasil diperbarui.` : `Buku "${body.item.judul}" ditambahkan.`,
      });
      setEditing(null);
      setForm(EMPTY_FORM);
      await load(editing ? pagination.page : 1);
      router.refresh();
    } catch (caught) {
      setNotice({
        variant: "error",
        message: caught instanceof Error ? caught.message : "Gagal menyimpan buku.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/buku/${deleteTarget.id}`, {
        method: "DELETE",
        headers: { Origin: window.location.origin },
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.message || "Gagal menghapus buku.");

      setNotice({
        variant: "success",
        message: `Buku "${deleteTarget.judul}" berhasil dihapus.`,
      });
      setDeleteTarget(null);
      await load(pagination.page);
      router.refresh();
    } catch (caught) {
      setDeleteTarget(null);
      setNotice({
        variant: "error",
        message: caught instanceof Error ? caught.message : "Gagal menghapus buku.",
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
              <h2>Daftar Data Buku ({formatNumber(pagination.total)})</h2>
              <p>Kelola katalog buku perpustakaan serta pantau stok tersedia.</p>
            </div>
          </div>

          <div className="panel-body" style={{ paddingBottom: 0 }}>
            <form
              className="filter-bar"
              onSubmit={(e) => {
                e.preventDefault();
                void load(1);
              }}
            >
              <div className="field">
                <label htmlFor="filter-buku-q">Cari judul / kode / penulis</label>
                <input
                  id="filter-buku-q"
                  type="search"
                  className="input"
                  placeholder="contoh: Laskar atau BK-001"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="filter-buku-kondisi">Kondisi</label>
                <select
                  id="filter-buku-kondisi"
                  className="select"
                  value={kondisi}
                  onChange={(e) => {
                    const next = e.target.value;
                    setKondisi(next);
                    void load(1, q, next);
                  }}
                >
                  <option value="semua">Semua buku</option>
                  <option value="tersedia">Stok tersedia (&gt; 0)</option>
                  <option value="habis">Stok habis (0)</option>
                  <option value="aktif">Aktif</option>
                  <option value="nonaktif">Nonaktif</option>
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
              <EmptyState title="Belum ada buku sesuai filter" description="Tambahkan buku baru atau ubah kata kunci pencarian." />
            ) : (
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>Kode</th>
                      <th>Judul &amp; Penulis</th>
                      <th>Stok</th>
                      <th>Status</th>
                      <th className="num">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((row) => (
                      <tr key={row.id}>
                        <td className="mono">{row.kode_buku}</td>
                        <td className="strong">
                          {row.judul}
                          <span className="sub">
                            {row.penulis || "—"}
                            {row.penerbit ? ` · ${row.penerbit}` : ""}
                            {row.tahun ? ` (${row.tahun})` : ""}
                          </span>
                        </td>
                        <td>
                          <StokBadge tersedia={row.tersedia} stok={row.stok} />
                        </td>
                        <td>
                          <AktifBadge aktif={row.aktif} />
                        </td>
                        <td className="num">
                          <div className="table-actions">
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Ubah ${row.judul}`}
                              onClick={() => startEdit(row)}
                            >
                              <Pencil size={15} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="icon-btn link-danger"
                              aria-label={`Hapus ${row.judul}`}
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
            <Pagination pagination={pagination} onPageChange={(nextPage) => void load(nextPage)} />
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>{editing ? `Ubah Buku (${editing.kode_buku})` : "Tambah Buku Baru"}</h2>
              <p>
                {editing
                  ? `Sedang dipinjam: ${editing.dipinjam_aktif} eksemplar. Stok minimal ${editing.dipinjam_aktif}.`
                  : "Nilai tersedia awal otomatis sama dengan stok."}
              </p>
            </div>
            {editing ? (
              <button type="button" className="icon-btn" onClick={cancelEdit} aria-label="Batal ubah">
                <X size={16} aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <div className="panel-body">
            <form onSubmit={submit} className="stack">
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="buku-kode">Kode Buku</label>
                  <input
                    id="buku-kode"
                    className="input"
                    value={form.kode_buku}
                    onChange={(e) => setForm({ ...form, kode_buku: e.target.value })}
                    placeholder="BK-009"
                    maxLength={20}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="buku-stok">Total Stok</label>
                  <input
                    id="buku-stok"
                    type="number"
                    min={editing ? editing.dipinjam_aktif : 0}
                    max={10000}
                    className="input"
                    value={form.stok}
                    onChange={(e) => setForm({ ...form, stok: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="buku-judul">Judul Buku</label>
                <input
                  id="buku-judul"
                  className="input"
                  value={form.judul}
                  onChange={(e) => setForm({ ...form, judul: e.target.value })}
                  placeholder="Judul lengkap buku"
                  maxLength={100}
                  required
                />
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="buku-penulis">Penulis</label>
                  <input
                    id="buku-penulis"
                    className="input"
                    value={form.penulis}
                    onChange={(e) => setForm({ ...form, penulis: e.target.value })}
                    placeholder="Opsional"
                    maxLength={50}
                  />
                </div>
                <div className="field">
                  <label htmlFor="buku-penerbit">Penerbit</label>
                  <input
                    id="buku-penerbit"
                    className="input"
                    value={form.penerbit}
                    onChange={(e) => setForm({ ...form, penerbit: e.target.value })}
                    placeholder="Opsional"
                    maxLength={50}
                  />
                </div>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="buku-tahun">Tahun Terbit</label>
                  <input
                    id="buku-tahun"
                    type="number"
                    min={1900}
                    max={2100}
                    className="input"
                    value={form.tahun}
                    onChange={(e) => setForm({ ...form, tahun: e.target.value })}
                    placeholder="2024"
                  />
                </div>
                <div className="field">
                  <label htmlFor="buku-aktif">Status Katalog</label>
                  <select
                    id="buku-aktif"
                    className="select"
                    value={form.aktif ? "true" : "false"}
                    onChange={(e) => setForm({ ...form, aktif: e.target.value === "true" })}
                  >
                    <option value="true">Aktif (tampil ke siswa)</option>
                    <option value="false">Nonaktif</option>
                  </select>
                </div>
              </div>

              <div className="form-actions" style={{ marginTop: 4 }}>
                {editing ? (
                  <button type="button" className="btn btn-secondary" onClick={cancelEdit} disabled={busy}>
                    Batal
                  </button>
                ) : null}
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : <BookPlus size={16} aria-hidden="true" />}
                  {busy ? "Menyimpan…" : editing ? "Simpan Perubahan" : "Tambah Buku"}
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>

      <ModalKonfirmasiHapus
        open={Boolean(deleteTarget)}
        title="Hapus Data Buku"
        targetLabel={deleteTarget ? `${deleteTarget.kode_buku} — ${deleteTarget.judul}` : undefined}
        description="Anda yakin ingin menghapus buku ini? Buku yang masih memiliki riwayat transaksi akan ditolak oleh database."
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
