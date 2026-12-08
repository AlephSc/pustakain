import type { StatusTransaksi } from "@/lib/types";

export function StatusTransaksiBadge({ status }: { status: StatusTransaksi }) {
  const isDipinjam = status === "dipinjam";
  return (
    <span className={`badge ${isDipinjam ? "warn" : "ok"}`}>
      <span className="dot" aria-hidden="true" />
      {isDipinjam ? "Dipinjam" : "Dikembalikan"}
    </span>
  );
}

export function StokBadge({ tersedia, stok }: { tersedia: number; stok: number }) {
  if (tersedia <= 0) {
    return (
      <span className="badge danger">
        <span className="dot" aria-hidden="true" />
        Habis (0 / {stok})
      </span>
    );
  }
  return (
    <span className="badge ok">
      <span className="dot" aria-hidden="true" />
      Tersedia ({tersedia} / {stok})
    </span>
  );
}

export function AktifBadge({ aktif }: { aktif: boolean }) {
  return (
    <span className={`badge ${aktif ? "ok" : "danger"}`}>
      <span className="dot" aria-hidden="true" />
      {aktif ? "Aktif" : "Nonaktif"}
    </span>
  );
}
