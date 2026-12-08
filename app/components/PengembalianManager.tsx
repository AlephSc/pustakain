"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, RotateCcw } from "lucide-react";
import { formatDateShort } from "@/lib/format";
import type { TransaksiRow } from "@/lib/types";
import { Alert } from "./Alert";
import { StatusTransaksiBadge } from "./Badges";
import EmptyState from "./EmptyState";

export default function PengembalianManager({ initialItems }: { initialItems: TransaksiRow[] }) {
  const router = useRouter();
  const [items, setItems] = useState<TransaksiRow[]>(initialItems);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ variant: "success" | "error"; message: string } | null>(null);

  const aktif = items.filter((item) => item.status === "dipinjam");
  const riwayat = items.filter((item) => item.status === "dikembalikan");

  async function refresh() {
    const res = await fetch("/api/transaksi?limit=100");
    if (!res.ok) return;
    const data = await res.json();
    setItems(data.items || []);
  }

  async function kembalikan(item: TransaksiRow) {
    if (busyId !== null) return;
    setBusyId(item.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/transaksi/${item.id}/kembali`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: window.location.origin,
        },
        body: JSON.stringify({}),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(body?.error?.message || "Gagal memproses pengembalian.");
      }
      setNotice({
        variant: "success",
        message: `Buku "${item.judul_buku}" (${item.kode_transaksi}) berhasil dikembalikan.`,
      });
      await refresh();
      router.refresh();
    } catch (caught) {
      setNotice({
        variant: "error",
        message: caught instanceof Error ? caught.message : "Pengembalian gagal.",
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      {notice ? <Alert variant={notice.variant} message={notice.message} onDismiss={() => setNotice(null)} toast /> : null}

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Pinjaman Aktif ({aktif.length})</h2>
            <p>Buku yang sedang dipinjam dan siap dikembalikan.</p>
          </div>
        </div>
        <div className="panel-body flush">
          {aktif.length === 0 ? (
            <EmptyState
              title="Tidak ada buku yang sedang dipinjam"
              description="Semua pinjaman Anda telah dikembalikan."
            />
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Kode Transaksi</th>
                    <th>Buku</th>
                    <th>Tgl Pinjam</th>
                    <th>Target Kembali</th>
                    <th>Status</th>
                    <th className="num">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {aktif.map((item) => (
                    <tr key={item.id}>
                      <td className="mono">{item.kode_transaksi}</td>
                      <td className="strong">
                        {item.judul_buku}
                        <span className="sub">{item.kode_buku}</span>
                      </td>
                      <td>{formatDateShort(item.tanggal_pinjam)}</td>
                      <td>{formatDateShort(item.tanggal_target)}</td>
                      <td>
                        <StatusTransaksiBadge status={item.status} />
                      </td>
                      <td className="num">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={busyId !== null}
                          onClick={() => kembalikan(item)}
                        >
                          {busyId === item.id ? (
                            <LoaderCircle size={15} className="spin" aria-hidden="true" />
                          ) : (
                            <RotateCcw size={15} aria-hidden="true" />
                          )}
                          {busyId === item.id ? "Memproses…" : "Kembalikan Buku"}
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
            <h2>Riwayat Pengembalian ({riwayat.length})</h2>
            <p>Daftar transaksi yang sudah tuntas dikembalikan.</p>
          </div>
        </div>
        <div className="panel-body flush">
          {riwayat.length === 0 ? (
            <EmptyState
              title="Belum ada riwayat pengembalian"
              description="Transaksi yang sudah dikembalikan akan tercatat di sini."
            />
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Kode Transaksi</th>
                    <th>Buku</th>
                    <th>Tgl Pinjam</th>
                    <th>Tgl Kembali</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {riwayat.map((item) => (
                    <tr key={item.id}>
                      <td className="mono">{item.kode_transaksi}</td>
                      <td className="strong">
                        {item.judul_buku}
                        <span className="sub">{item.kode_buku}</span>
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
        </div>
      </section>
    </>
  );
}
