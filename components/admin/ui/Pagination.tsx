"use client";

import { useEffect, useMemo, useState } from "react";
import { cx } from "./cx";

/** Client-side pagination over an already-filtered list. Resets to page 1 when `resetKey` changes. */
export function usePagination<T>(items: T[], pageSize = 20, resetKey?: unknown) {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  useEffect(() => setPage(1), [resetKey]);
  const current = Math.min(page, pageCount);
  const pageItems = useMemo(() => items.slice((current - 1) * pageSize, current * pageSize), [items, current, pageSize]);
  return { page: current, setPage, pageCount, pageItems, total: items.length, pageSize };
}

export function Pagination({
  page,
  pageCount,
  total,
  pageSize,
  onChange,
  className,
}: {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  onChange: (page: number) => void;
  className?: string;
}) {
  if (total <= pageSize) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const btn =
    "ui-focus inline-flex h-11 sm:h-8 min-w-11 sm:min-w-8 items-center justify-center rounded-md border border-line/50 px-2 text-[13px] text-fg transition-colors hover:bg-fg/[0.05] disabled:pointer-events-none disabled:opacity-40";
  return (
    <nav aria-label="Pagination" className={cx("mt-4 flex flex-col items-center gap-3 sm:flex-row sm:justify-between", className)}>
      <p className="ui-helper tabular-nums">
        {from}–{to} of {total}
      </p>
      <div className="flex items-center gap-1.5">
        <button type="button" className={btn} onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <span className="material-symbols-outlined text-[18px]" aria-hidden>chevron_left</span>
        </button>
        <span className="px-2 text-[13px] tabular-nums text-accent/80" aria-current="page">
          Page {page} of {pageCount}
        </span>
        <button type="button" className={btn} onClick={() => onChange(page + 1)} disabled={page >= pageCount} aria-label="Next page">
          <span className="material-symbols-outlined text-[18px]" aria-hidden>chevron_right</span>
        </button>
      </div>
    </nav>
  );
}
