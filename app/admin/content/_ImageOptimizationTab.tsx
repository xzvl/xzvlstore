"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Alert, Button, Card, CardHeader, Checkbox, EmptyState, ErrorState, Modal, SkeletonRows, cx } from "@/components/admin/ui";
import { sizedImageUrl } from "@/lib/image-sizes";

type ImageRow = {
  base: string;
  originalName: string | null;
  originalExt: string | null;
  originalUrl: string | null;
  sizeBytes: number;
  hasSmall: boolean;
  hasThumbnail: boolean;
  hasMedium: boolean;
  hasLarge: boolean;
  optimized: boolean;
};

type Filter = "all" | "unoptimized" | "optimized";

type OptimizeResult = { base: string; status: "optimized" | "skipped" | "error"; message?: string };

const SIZE_PIPS: { key: keyof Pick<ImageRow, "hasSmall" | "hasThumbnail" | "hasMedium" | "hasLarge">; label: string; name: string }[] = [
  { key: "hasSmall", label: "S", name: "Small" },
  { key: "hasThumbnail", label: "T", name: "Thumbnail" },
  { key: "hasMedium", label: "M", name: "Medium" },
  { key: "hasLarge", label: "L", name: "Large" },
];

const CONCURRENCY = 3;
const HIGHLIGHT_MS = 1400;

function formatBytes(n: number) {
  if (!n) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function toWebpOriginal(url: string) {
  return url.replace(/\.[a-z0-9]+$/i, ".webp");
}

export default function ImageOptimizationTab() {
  const [rows, setRows] = useState<ImageRow[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [filter, setFilter] = useState<Filter>("unoptimized");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showPopup, setShowPopup] = useState(false);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [processing, setProcessing] = useState<Set<string>>(new Set());
  const [justDone, setJustDone] = useState<Set<string>>(new Set());
  const [rowErrors, setRowErrors] = useState<Map<string, string>>(new Map());
  const [summary, setSummary] = useState<{ optimized: number; skipped: number; error: number; errors: string[] } | null>(null);

  function load() {
    setLoadError(false);
    fetch("/api/admin/image-optimizer", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((json) => setRows(json.rows))
      .catch(() => setLoadError(true));
  }

  useEffect(load, []);

  const filteredRows = useMemo(() => {
    if (!rows) return [];
    if (filter === "unoptimized") return rows.filter((r) => !r.optimized);
    if (filter === "optimized") return rows.filter((r) => r.optimized);
    return rows;
  }, [rows, filter]);

  const allFilteredSelected = filteredRows.length > 0 && filteredRows.every((r) => selected.has(r.base));

  function toggleSelectAll() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        for (const r of filteredRows) next.delete(r.base);
      } else {
        for (const r of filteredRows) next.add(r.base);
      }
      return next;
    });
  }

  function toggleRow(base: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(base)) next.delete(base);
      else next.add(base);
      return next;
    });
  }

  function applyOptimizedPatch(base: string) {
    setRows((prev) =>
      prev
        ? prev.map((r) =>
            r.base === base
              ? {
                  ...r,
                  originalExt: "webp",
                  originalUrl: !r.originalUrl || r.originalExt === "webp" ? r.originalUrl : toWebpOriginal(r.originalUrl),
                  hasSmall: true,
                  hasThumbnail: true,
                  hasMedium: true,
                  hasLarge: true,
                  optimized: true,
                }
              : r
          )
        : prev
    );
  }

  async function runOptimize(deleteOriginals: boolean) {
    setShowPopup(false);
    const bases = Array.from(selected);
    if (bases.length === 0) return;

    setRunning(true);
    setSummary(null);
    setRowErrors(new Map());
    setProgress({ done: 0, total: bases.length });

    const results: OptimizeResult[] = [];
    let doneCount = 0;
    let index = 0;

    async function worker() {
      while (index < bases.length) {
        const base = bases[index++];
        setProcessing((prev) => new Set(prev).add(base));
        let result: OptimizeResult;
        try {
          const res = await fetch("/api/admin/image-optimizer", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ bases: [base], deleteOriginals }),
          });
          const json = await res.json();
          if (!res.ok) throw new Error(json.error || "Failed.");
          result = (json.results as OptimizeResult[])[0] ?? { base, status: "error", message: "No result returned." };
        } catch (err) {
          result = { base, status: "error", message: err instanceof Error ? err.message : "Failed." };
        }
        results.push(result);
        if (result.status === "error") {
          setRowErrors((prev) => new Map(prev).set(base, result.message ?? "Failed."));
        } else {
          applyOptimizedPatch(base);
        }
        setProcessing((prev) => {
          const next = new Set(prev);
          next.delete(base);
          return next;
        });
        setJustDone((prev) => new Set(prev).add(base));
        setTimeout(() => {
          setJustDone((prev) => {
            const next = new Set(prev);
            next.delete(base);
            return next;
          });
        }, HIGHLIGHT_MS);
        doneCount++;
        setProgress({ done: doneCount, total: bases.length });
      }
    }

    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, bases.length) }, worker));

    setSummary({
      optimized: results.filter((r) => r.status === "optimized").length,
      skipped: results.filter((r) => r.status === "skipped").length,
      error: results.filter((r) => r.status === "error").length,
      errors: results.filter((r) => r.status === "error").map((r) => `${r.base}: ${r.message ?? "failed"}`),
    });
    setSelected(new Set());
    setRunning(false);
    setProgress(null);
    load();
  }

  if (loadError) {
    return <ErrorState title="Failed to load images from storage." onRetry={load} />;
  }

  if (!rows) {
    return <SkeletonRows />;
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Image optimization"
          description={'Backfills WebP and 4 size variants (small, thumbnail, medium, large) for images uploaded before the optimization pipeline existed. "Optimized" means the original is WebP and all 4 sizes exist.'}
        />
        <div className="space-y-4">
          <div role="group" aria-label="Filter images" className="flex flex-wrap gap-2">
            {(["all", "unoptimized", "optimized"] as Filter[]).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={cx(
                  "ui-focus h-10 rounded-md border px-3 text-[13px] font-medium capitalize transition-colors sm:h-8",
                  filter === f
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-line/60 text-accent/80 hover:border-accent/50 hover:text-fg"
                )}
              >
                {f}
              </button>
            ))}
          </div>

          {running && progress && (
            <div className="space-y-1.5" role="status">
              <div className="flex items-center justify-between text-[13px] text-accent/80">
                <span>Optimizing {progress.done} / {progress.total}…</span>
                <span>{Math.round((progress.done / progress.total) * 100)}%</span>
              </div>
              <div
                className="h-1.5 w-full overflow-hidden rounded-full bg-fg/[0.08]"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={progress.total}
                aria-valuenow={progress.done}
                aria-label="Optimization progress"
              >
                <div
                  className="h-full bg-primary transition-all duration-300 ease-out"
                  style={{ width: `${(progress.done / progress.total) * 100}%` }}
                />
              </div>
            </div>
          )}

          {summary && (
            <Alert tone={summary.error > 0 ? "warning" : "success"}>
              <p>
                {summary.optimized} optimized · {summary.skipped} skipped
                {summary.error > 0 && <> · {summary.error} failed</>}
              </p>
              {summary.errors.map((e, i) => (
                <p key={i} className="mt-1 break-all text-[12px] text-danger">{e}</p>
              ))}
            </Alert>
          )}

          <div className="flex flex-col gap-3 border-b border-line/30 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <Checkbox
              label={`Select all (${filteredRows.length})`}
              checked={allFilteredSelected}
              onChange={toggleSelectAll}
              disabled={running}
            />
            <Button disabled={selected.size === 0} loading={running} onClick={() => setShowPopup(true)} className="max-sm:w-full">
              {running && progress ? `Optimizing ${progress.done}/${progress.total}…` : `Optimize selected (${selected.size})`}
            </Button>
          </div>

          {filteredRows.length === 0 ? (
            <EmptyState icon="photo_library" title="No images match this filter" />
          ) : (
            <ul className="max-h-[520px] space-y-1.5 overflow-y-auto">
              {filteredRows.map((row) => {
                const isProcessing = processing.has(row.base);
                const isJustDone = justDone.has(row.base);
                const rowError = rowErrors.get(row.base);
                return (
                  <li
                    key={row.base}
                    className={`relative flex flex-wrap items-center gap-x-3 gap-y-2 overflow-hidden rounded-md border px-3 py-2 transition-colors duration-700 ${
                      isJustDone
                        ? "border-success/50 bg-success/5"
                        : rowError
                        ? "border-danger/40 bg-danger/5"
                        : "border-line/25 bg-deep"
                    }`}
                  >
                    {isProcessing && <div className="absolute left-0 right-0 top-0 h-0.5 animate-pulse bg-primary" />}
                    <input
                      type="checkbox"
                      checked={selected.has(row.base)}
                      onChange={() => toggleRow(row.base)}
                      disabled={running}
                      aria-label={`Select ${row.base}`}
                      className="ui-focus h-4 w-4 flex-shrink-0 accent-[rgb(var(--c-primary))]"
                    />
                    <div className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded-md border border-line/20 bg-deep">
                      {row.originalUrl ? (
                        <Image
                          src={sizedImageUrl(row.originalUrl, "thumbnail") ?? row.originalUrl}
                          alt=""
                          fill
                          sizes="40px"
                          className="object-cover"
                          onError={(e) => {
                            if (e.currentTarget.src !== row.originalUrl) e.currentTarget.src = row.originalUrl!;
                          }}
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <span className="material-symbols-outlined text-[16px] text-accent/40" aria-hidden>broken_image</span>
                        </div>
                      )}
                      {isProcessing && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                          <span className="material-symbols-outlined animate-spin text-[16px] text-primary" aria-hidden>progress_activity</span>
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 basis-40">
                      <p className="truncate text-[13px] text-fg">{row.base}</p>
                      <p className="text-[12px] text-accent/70">
                        {rowError ? <span className="text-danger">{rowError}</span> : formatBytes(row.sizeBytes)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`flex-shrink-0 rounded border px-1.5 py-0.5 font-mono text-[12px] uppercase tracking-wide transition-colors duration-700 ${
                          row.originalExt === "webp"
                            ? `border-success/40 text-success ${isJustDone ? "bg-success/20" : ""}`
                            : "border-line/40 text-accent/70"
                        }`}
                      >
                        {row.originalExt ?? "none"}
                      </span>
                      <div className="flex items-center gap-1" role="group" aria-label="Size variants">
                        {SIZE_PIPS.map((p) => (
                          <span
                            key={p.key}
                            title={`${p.name}: ${row[p.key] ? "available" : "missing"}`}
                            className={`flex h-6 w-6 items-center justify-center rounded border font-mono text-[12px] transition-colors duration-700 ${
                              row[p.key]
                                ? `border-success/40 text-success ${isJustDone ? "bg-success/20" : ""}`
                                : "border-line/30 text-accent/50 line-through"
                            }`}
                          >
                            <span aria-hidden>{p.label}</span>
                            <span className="sr-only">{`${p.name}: ${row[p.key] ? "available" : "missing"}`}</span>
                          </span>
                        ))}
                      </div>
                      <span className="flex w-6 flex-shrink-0 items-center justify-center">
                        {isProcessing ? (
                          <span className="material-symbols-outlined animate-spin text-[18px] text-primary" role="img" aria-label="Optimizing">progress_activity</span>
                        ) : rowError ? (
                          <span className="material-symbols-outlined text-[18px] text-danger" role="img" aria-label="Failed">error</span>
                        ) : row.optimized ? (
                          <span
                            className={`material-symbols-outlined text-[18px] text-success transition-transform duration-500 ${isJustDone ? "scale-125" : ""}`}
                            role="img"
                            aria-label="Optimized"
                          >
                            check_circle
                          </span>
                        ) : (
                          <span className="material-symbols-outlined text-[18px] text-accent/40" role="img" aria-label="Not optimized">radio_button_unchecked</span>
                        )}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Card>

      <Modal
        open={showPopup}
        onClose={() => setShowPopup(false)}
        variant="dialog"
        size="sm"
        title="Before optimizing"
        description="Delete the original jpg/png/other-format files once their WebP replacement is ready?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowPopup(false)}>Cancel</Button>
            <Button variant="outline" onClick={() => runOptimize(false)}>Keep originals</Button>
            <Button variant="destructive" onClick={() => runOptimize(true)}>Delete originals</Button>
          </>
        }
      >
        <p className="ui-helper text-[14px]">Keeping them uses more storage but is safer; deleting frees up space immediately.</p>
      </Modal>
    </div>
  );
}
