"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Pencil, Search, Trash2, UserPlus, X } from "lucide-react";
import { formatNumber } from "@/lib/format";
import type { AnggotaRow, Pagination as PaginationData } from "@/lib/types";
import { Alert } from "./Alert";
import { AktifBadge } from "./Badges";
import EmptyState from "./EmptyState";
import ModalKonfirmasiHapus from "./ModalKonfirmasiHapus";
import Pagination from "./Pagination";

type AnggotaFormState = {
  nis: string;
  nama: string;
  kelas: string;
  username: string;
  password: string;
  aktif: boolean;
};

const EMPTY_FORM: AnggotaFormState = {
  nis: "",
  nama: "",
  kelas: "",
  username: "",
  password: "",
  aktif: true,
};

export default function AnggotaManager({
  initialItems,
  initialPagination,
}: {
  initialItems: AnggotaRow[];
  initialPagination: PaginationData;
}) {
  const router = useRouter();
  const [items, setItems] = useState<AnggotaRow[]>(initialItems);
  const [pagination, setPagination] = useState<PaginationData>(initialPagination);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("semua");
  const [form, setForm] = useState<AnggotaFormState>(EMPTY_FORM);
  const [editing, setEditing] = useState<AnggotaRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AnggotaRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<{ variant: "success" | "error"; message: string } | null>(null);

  async function load(page = pagination.page, nextQ = q, nextStatus = status) {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(pagination.limit || 12),
      status: nextStatus,
    });
    if (nextQ.trim()) params.set("q", nextQ.trim());
    const res = await fetch(`/api/anggota?${params.toString()}`);
    if (!res.ok) return;
    const data = await res.json();
    setItems(data.items || []);
    if (data.pagination) setPagination(data.pagination);
  }

  function startEdit(row: AnggotaRow) {
    setEditing(row);
    setForm({
      nis: row.nis,
      nama: row.nama,
      kelas: row.kelas ?? "",
      username: row.username ?? "",
      password: "",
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
      const payload: Record<string, unknown> = {
        nis: form.nis.trim(),
        nama: form.nama.trim(),
        kelas: form.kelas.trim() || null,
        aktif: form.aktif,
      };
      if (form.username.trim()) payload.username = form.username.trim();
      if (form.password) payload.password = form.password;

      const endpoint = editing ? `/api/anggota/${editing.id}` : "/api/anggota";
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
      if (!res.ok) throw new Error(body?.error?.message || "Gagal menyimpan data anggota.");

      setNotice({
        variant: "success",
        message: editing ? `Anggota "${body.item.nama}" berhasil diperbarui.` : `Anggota "${body.item.nama}" ditambahkan.`,
      });
      setEditing(null);
      setForm(EMPTY_FORM);
      await load(editing ? pagination.page : 1);
      router.refresh();
    } catch (caught) {
      setNotice({
        variant: "error",
        message: caught instanceof Error ? caught.message : "Gagal menyimpan anggota.",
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
      const res = await fetch(`/api/anggota/${deleteTarget.id}`, {
        method: "DELETE",
        headers: { Origin: window.location.origin },
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.message || "Gagal menghapus anggota.");

      setNotice({
        variant: "success",
        message: `Anggota "${deleteTarget.nama}" berhasil dihapus.`,
      });
      setDeleteTarget(null);
      await load(pagination.page);
      router.refresh();
    } catch (caught) {
      setDeleteTarget(null);
      setNotice({
        variant: "error",
        message: caught instanceof Error ? caught.message : "Gagal menghapus anggota.",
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
              <h2>Daftar Anggota ({formatNumber(pagination.total)})</h2>
              <p>Kelola data anggota dan sinkronisasi akun login siswa.</p>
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
                <label htmlFor="filter-anggota-q">Cari NIS / nama / kelas</label>
                <input
                  id="filter-anggota-q"
                  type="search"
                  className="input"
                  placeholder="contoh: 1001 atau Alya"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="filter-anggota-status">Status</label>
                <select
                  id="filter-anggota-status"
                  className="select"
                  value={status}
                  onChange={(e) => {
                    const next = e.target.value;
                    setStatus(next);
                    void load(1, q, next);
                  }}
                >
                  <option value="semua">Semua status</option>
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
              <EmptyState title="Belum ada anggota sesuai filter" description="Tambahkan anggota baru atau ubah kata kunci." />
            ) : (
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>NIS</th>
                      <th>Nama &amp; Kelas</th>
                      <th>Akun Login</th>
                      <th className="num">Pinjaman Aktif</th>
                      <th>Status</th>
                      <th className="num">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((row) => (
                      <tr key={row.id}>
                        <td className="mono">{row.nis}</td>
                        <td className="strong">
                          {row.nama}
                          <span className="sub">{row.kelas || "Kelas belum diisi"}</span>
                        </td>
                        <td className="mono">{row.username || "—"}</td>
                        <td className="num">{formatNumber(row.pinjaman_aktif)}</td>
                        <td>
                          <AktifBadge aktif={row.aktif} />
                        </td>
                        <td className="num">
                          <div className="table-actions">
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Ubah ${row.nama}`}
                              onClick={() => startEdit(row)}
                            >
                              <Pencil size={15} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="icon-btn link-danger"
                              aria-label={`Hapus ${row.nama}`}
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
              <h2>{editing ? `Ubah Anggota (${editing.nis})` : "Tambah Anggota Baru"}</h2>
              <p>Status aktif/nonaktif ikut disinkronkan dengan akun login siswa.</p>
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
                  <label htmlFor="ang-nis">NIS</label>
                  <input
                    id="ang-nis"
                    className="input"
                    value={form.nis}
                    onChange={(e) => setForm({ ...form, nis: e.target.value })}
                    placeholder="1005"
                    maxLength={15}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="ang-kelas">Kelas</label>
                  <input
                    id="ang-kelas"
                    className="input"
                    value={form.kelas}
                    onChange={(e) => setForm({ ...form, kelas: e.target.value })}
                    placeholder="XII RPL 1"
                    maxLength={20}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="ang-nama">Nama Lengkap</label>
                <input
                  id="ang-nama"
                  className="input"
                  value={form.nama}
                  onChange={(e) => setForm({ ...form, nama: e.target.value })}
                  placeholder="Nama siswa"
                  maxLength={50}
                  required
                />
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="ang-username">Username Login</label>
                  <input
                    id="ang-username"
                    className="input"
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    placeholder="opsional: siswa4"
                    maxLength={50}
                  />
                </div>
                <div className="field">
                  <label htmlFor="ang-password">
                    {editing ? "Kata Sandi Baru (opsional)" : "Kata Sandi Akun"}
                  </label>
                  <input
                    id="ang-password"
                    type="password"
                    className="input"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder={editing ? "Kosongkan jika tetap" : "Minimal 6 karakter"}
                    maxLength={200}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="ang-aktif">Status Keanggotaan</label>
                <select
                  id="ang-aktif"
                  className="select"
                  value={form.aktif ? "true" : "false"}
                  onChange={(e) => setForm({ ...form, aktif: e.target.value === "true" })}
                >
                  <option value="true">Aktif (boleh masuk &amp; meminjam)</option>
                  <option value="false">Nonaktif</option>
                </select>
              </div>

              <div className="form-actions" style={{ marginTop: 4 }}>
                {editing ? (
                  <button type="button" className="btn btn-secondary" onClick={cancelEdit} disabled={busy}>
                    Batal
                  </button>
                ) : null}
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : <UserPlus size={16} aria-hidden="true" />}
                  {busy ? "Menyimpan…" : editing ? "Simpan Perubahan" : "Tambah Anggota"}
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>

      <ModalKonfirmasiHapus
        open={Boolean(deleteTarget)}
        title="Hapus Anggota"
        targetLabel={deleteTarget ? `NIS ${deleteTarget.nis} — ${deleteTarget.nama}` : undefined}
        description="Anda yakin ingin menghapus anggota ini? Anggota yang masih memiliki riwayat transaksi akan ditolak oleh database."
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
