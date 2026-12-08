"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Pagination as PaginationData } from "@/lib/types";

export default function Pagination({
  pagination,
  onPageChange,
}: {
  pagination: PaginationData;
  onPageChange: (page: number) => void;
}) {
  if (pagination.total <= 0) return null;

  return (
    <div className="pagination">
      <span>
        Halaman {pagination.page} dari {pagination.totalPages} · {pagination.total} data
      </span>
      <div style={{ display: "flex", gap: 6 }}>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={pagination.page <= 1}
          onClick={() => onPageChange(pagination.page - 1)}
        >
          <ChevronLeft size={15} aria-hidden="true" /> Sebelumnya
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={pagination.page >= pagination.totalPages}
          onClick={() => onPageChange(pagination.page + 1)}
        >
          Berikutnya <ChevronRight size={15} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
