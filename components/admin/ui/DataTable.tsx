"use client";

import { useMemo, useState } from "react";
import { cx } from "./cx";
import { Skeleton } from "@/components/Skeleton";
import { EmptyState, ErrorState } from "./EmptyState";

export type Column<T> = {
  key: string;
  header: string;
  /** Cell content. */
  cell: (row: T) => React.ReactNode;
  /** Enables click-to-sort; return a comparable value. */
  sortValue?: (row: T) => string | number;
  align?: "left" | "right" | "center";
  /** Hide this column in the table below the given breakpoint. */
  hideBelow?: "md" | "lg";
  className?: string;
  /** In the mobile card: show as the card title (first line) instead of a label/value row. */
  primary?: boolean;
  /** In the mobile card: omit this column entirely. */
  hideOnCard?: boolean;
};

/**
 * Responsive data table: a real <table> from `md` up, a stacked card list on
 * phones (the `primary` column is the card title, other columns become
 * label/value rows, `rowActions` sit top-right). Handles loading skeletons,
 * empty and error states, optional sorting and row selection.
 */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  loading = false,
  error,
  onRetry,
  empty,
  rowActions,
  onRowClick,
  selectable = false,
  selected,
  onSelectedChange,
  caption,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  empty?: { icon?: string; title: string; description?: string; action?: React.ReactNode };
  rowActions?: (row: T) => React.ReactNode;
  onRowClick?: (row: T) => void;
  selectable?: boolean;
  selected?: Set<string>;
  onSelectedChange?: (next: Set<string>) => void;
  caption?: string;
}) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);

  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sort?.key);
    if (!col?.sortValue || !sort) return rows;
    const v = col.sortValue;
    return [...rows].sort((a, b) => {
      const x = v(a), y = v(b);
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
    });
  }, [rows, columns, sort]);

  if (error) return <ErrorState description={error} onRetry={onRetry} />;
  if (loading) {
    return (
      <div role="status" aria-label="Loading" className="space-y-2">
        {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-12" />)}
      </div>
    );
  }
  if (rows.length === 0) return <EmptyState {...(empty ?? { title: "Nothing here yet" })} />;

  const keys = sorted.map(rowKey);
  const allSelected = selectable && keys.length > 0 && keys.every((k) => selected?.has(k));
  const toggleAll = () => onSelectedChange?.(allSelected ? new Set() : new Set(keys));
  const toggleOne = (k: string) => {
    const next = new Set(selected);
    if (next.has(k)) next.delete(k); else next.add(k);
    onSelectedChange?.(next);
  };

  const hide = (c: Column<T>) => (c.hideBelow === "lg" ? "hidden lg:table-cell" : c.hideBelow === "md" ? "hidden md:table-cell" : "");
  const alignCls = (a?: string) => (a === "right" ? "text-right" : a === "center" ? "text-center" : "text-left");
  const primaryCol = columns.find((c) => c.primary) ?? columns[0];

  return (
    <>
      {/* Phones: cards */}
      <ul className="space-y-2 md:hidden">
        {sorted.map((row) => {
          const k = rowKey(row);
          return (
            <li
              key={k}
              className={cx(
                "rounded-lg border border-line/30 bg-panel p-3.5",
                selected?.has(k) && "border-primary/50 bg-primary/[0.05]",
                onRowClick && "cursor-pointer active:bg-fg/[0.04]"
              )}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
            >
              <div className="flex items-start gap-3">
                {selectable && (
                  <input
                    type="checkbox"
                    checked={!!selected?.has(k)}
                    onChange={() => toggleOne(k)}
                    onClick={(e) => e.stopPropagation()}
                    aria-label="Select row"
                    className="ui-focus mt-1 h-5 w-5 accent-[rgb(var(--c-primary))]"
                  />
                )}
                <div className="min-w-0 flex-1 text-[14px] font-medium text-fg">{primaryCol.cell(row)}</div>
                {rowActions && <div onClick={(e) => e.stopPropagation()}>{rowActions(row)}</div>}
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
                {columns.filter((c) => c !== primaryCol && !c.hideOnCard).map((c) => (
                  <div key={c.key} className="min-w-0">
                    <dt className="text-[12px] text-accent/60">{c.header}</dt>
                    <dd className="truncate text-[13px] text-fg">{c.cell(row)}</dd>
                  </div>
                ))}
              </dl>
            </li>
          );
        })}
      </ul>

      {/* Tablet+: table */}
      <div className="hidden overflow-x-auto rounded-lg border border-line/30 bg-panel md:block">
        <table className="w-full text-[14px]">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="border-b border-line/30 bg-fg/[0.03]">
              {selectable && (
                <th scope="col" className="w-10 px-3 py-2.5">
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all rows" className="ui-focus h-4 w-4 accent-[rgb(var(--c-primary))]" />
                </th>
              )}
              {columns.map((c) => {
                const active = sort?.key === c.key;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={active ? (sort!.dir === 1 ? "ascending" : "descending") : undefined}
                    className={cx("px-3 py-2.5 text-[12px] font-semibold uppercase tracking-wide text-accent/70", alignCls(c.align), hide(c), c.className)}
                  >
                    {c.sortValue ? (
                      <button
                        type="button"
                        onClick={() => setSort(active && sort!.dir === -1 ? null : { key: c.key, dir: active ? -1 : 1 })}
                        className="ui-focus inline-flex items-center gap-1 rounded uppercase tracking-wide hover:text-fg"
                      >
                        {c.header}
                        <span className="material-symbols-outlined text-[14px]" aria-hidden>
                          {active ? (sort!.dir === 1 ? "arrow_upward" : "arrow_downward") : "unfold_more"}
                        </span>
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
              {rowActions && <th scope="col" className="w-12 px-3 py-2.5"><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-line/20">
            {sorted.map((row) => {
              const k = rowKey(row);
              return (
                <tr
                  key={k}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cx("transition-colors hover:bg-fg/[0.03]", selected?.has(k) && "bg-primary/[0.05]", onRowClick && "cursor-pointer")}
                >
                  {selectable && (
                    <td className="px-3 py-2.5">
                      <input type="checkbox" checked={!!selected?.has(k)} onChange={() => toggleOne(k)} onClick={(e) => e.stopPropagation()} aria-label="Select row" className="ui-focus h-4 w-4 accent-[rgb(var(--c-primary))]" />
                    </td>
                  )}
                  {columns.map((c) => (
                    <td key={c.key} className={cx("px-3 py-2.5 text-fg", alignCls(c.align), hide(c), c.className)}>{c.cell(row)}</td>
                  ))}
                  {rowActions && <td className="px-3 py-1.5 text-right" onClick={(e) => e.stopPropagation()}>{rowActions(row)}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Toolbar that appears while rows are selected. */
export function BulkActionBar({ count, onClear, children }: { count: number; onClear: () => void; children: React.ReactNode }) {
  if (count === 0) return null;
  return (
    <div role="region" aria-label="Bulk actions" className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary/[0.06] px-3 py-2">
      <span className="text-[14px] font-medium text-fg tabular-nums">{count} selected</span>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
      <button type="button" onClick={onClear} className="ui-focus ml-auto rounded px-2 text-[13px] text-accent/70 hover:text-fg">Clear</button>
    </div>
  );
}
