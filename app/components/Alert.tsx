"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export function Alert({
  variant = "info",
  message,
  onDismiss,
  toast,
}: {
  variant?: "info" | "success" | "error" | "warn";
  message: string;
  onDismiss?: () => void;
  toast?: boolean;
}) {
  const Icon = variant === "error" ? AlertCircle : variant === "success" ? CheckCircle2 : Info;
  const content = (
    <div
      className={`notice ${variant}${toast ? " toast" : ""}`}
      role={variant === "error" ? "alert" : "status"}
    >
      <Icon size={16} aria-hidden="true" />
      <span style={{ flex: 1 }}>{message}</span>
      {onDismiss ? (
        <button
          type="button"
          className="toast-dismiss"
          onClick={onDismiss}
          aria-label="Tutup pemberitahuan"
        >
          <X size={15} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );

  return toast ? <div className="toast-shell">{content}</div> : content;
}
