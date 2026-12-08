"use client";

import { LoaderCircle } from "lucide-react";

export default function ModalKonfirmasiHapus({
  open,
  title,
  targetLabel,
  description,
  confirmLabel = "Ya, Hapus",
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  targetLabel?: string;
  description: string;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;

  return (
    <div className="overlay" role="presentation" onClick={() => !busy && onCancel()}>
      <div
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="modal-hapus-title"
        aria-describedby="modal-hapus-desc"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="modal-hapus-title">{title}</h2>
        <p id="modal-hapus-desc">
          {description}{" "}
          {targetLabel ? <span className="target">{targetLabel}</span> : null}
        </p>
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
            Batal
          </button>
          <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy}>
            {busy ? <LoaderCircle size={15} className="spin" aria-hidden="true" /> : null}
            {busy ? "Menghapus…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
