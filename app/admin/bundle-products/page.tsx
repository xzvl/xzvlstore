"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { ResolvedBundle } from "@/lib/bundle-types";
import { BUNDLE_BLOCKED_REASON, blocksBundle, percentOff } from "@/lib/bundle-types";
import { reorderVisible } from "@/lib/reorder";
import { sizedImageUrl } from "@/lib/image-sizes";
import { ToggleRow } from "../products/_form";
import {
  ActionMenu,
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  PageHeader,
  SkeletonRows,
  StatusBadge,
  cx,
  useToast,
} from "@/components/admin/ui";

const peso = (n: number) => `₱${n.toLocaleString("en-PH", { maximumFractionDigits: 2 })}`;

const isBlocked = (b: ResolvedBundle) => b.components.some(blocksBundle);

const stockClass = (n: number) => (n === 0 ? "text-danger" : n <= 5 ? "text-warning" : "text-success");

function BundleThumb({ b, size }: { b: ResolvedBundle; size: number }) {
  const src = b.image || b.components[0]?.image || null;
  return (
    <div className="relative flex-shrink-0 overflow-hidden rounded-md border border-line/20 bg-deep" style={{ width: size, height: size }}>
      {src ? (
        <Image
          src={sizedImageUrl(src, "small") ?? src}
          alt=""
          fill
          sizes={`${size}px`}
          className="object-cover"
          onError={(e) => { if (e.currentTarget.src !== src) e.currentTarget.src = src; }}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <span className="material-symbols-outlined text-[18px] text-accent/40" aria-hidden>package_2</span>
        </div>
      )}
    </div>
  );
}

// ── Quick edit ────────────────────────────────────────────────────────────────
function QuickEditModal({
  bundle,
  onClose,
  onSaved,
}: {
  bundle: ResolvedBundle;
  onClose: () => void;
  onSaved: (b: ResolvedBundle) => void;
}) {
  const [name, setName] = useState(bundle.name);
  const [price, setPrice] = useState(String(bundle.price));
  const [active, setActive] = useState(bundle.status === "active");
  const blocked = isBlocked(bundle);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const priceNum = Number(price);
  const invalid = name.trim() === "" || price.trim() === "" || !Number.isFinite(priceNum) || priceNum < 0;
  const discount = bundle.regular_total - (Number.isFinite(priceNum) ? priceNum : 0);
  const dirty = name !== bundle.name || price !== String(bundle.price) || active !== (bundle.status === "active");

  const save = async () => {
    if (invalid) return;
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/admin/bundles/${bundle.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), price: priceNum, status: active && !blocked ? "active" : "inactive" }),
    });
    if (res.ok) { onSaved(await res.json()); return; }
    const body = await res.json().catch(() => ({}));
    setError(body.error ?? "Failed to save changes.");
    setSaving(false);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Quick edit"
      description={`${bundle.components.length} products · Regular ${peso(bundle.regular_total)}`}
      dirty={dirty}
      footer={
        <>
          <Button variant="outline" onClick={onClose} className="max-sm:w-full">Cancel</Button>
          <Button onClick={save} loading={saving} disabled={invalid} className="max-sm:w-full">{saving ? "Saving…" : "Save"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex gap-4">
          <BundleThumb b={bundle} size={96} />
          <div className="min-w-0 flex-1 space-y-3">
            <Input label="Bundle name" required value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            <Input
              label="Bundle price (₱)"
              required
              type="number"
              min={0}
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              helper={discount >= 0 ? `${peso(discount)} off the regular total` : `${peso(-discount)} above the regular total`}
            />
          </div>
        </div>

        <ToggleRow
          active={active && !blocked}
          onClick={() => setActive((v) => !v)}
          disabled={blocked}
          title="Enabled"
          subtitle={blocked ? BUNDLE_BLOCKED_REASON : "Show this bundle on the store"}
        />

        {error && <Alert tone="danger">{error}</Alert>}
      </div>
    </Modal>
  );
}

export default function AdminBundlesPage() {
  const toast = useToast();
  const [bundles, setBundles] = useState<ResolvedBundle[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ResolvedBundle | null>(null);
  const [quickEdit, setQuickEdit] = useState<ResolvedBundle | null>(null);
  // Drag-and-drop reorder. The ref is what the drag handlers read (always current);
  // the state only drives the visuals.
  const dragIdRef = useRef<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    fetch("/api/admin/bundles")
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error ?? "Failed to load bundles.");
        setBundles(data);
      })
      .catch((e) => setLoadError(e instanceof Error ? e.message : "Failed to load bundles."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const replace = (b: ResolvedBundle) => setBundles((prev) => prev.map((x) => (x.id === b.id ? b : x)));

  const handleDelete = async (b: ResolvedBundle) => {
    setDeleting(b.id);
    const res = await fetch(`/api/admin/bundles/${b.id}`, { method: "DELETE" });
    if (res.ok) {
      setBundles((prev) => prev.filter((x) => x.id !== b.id));
      toast.success(`Deleted "${b.name}"`);
    } else {
      toast.error("Couldn't delete the bundle.");
    }
    setDeleting(null);
    setConfirmDelete(null);
  };

  const toggleStatus = async (b: ResolvedBundle) => {
    const res = await fetch(`/api/admin/bundles/${b.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: b.status === "active" ? "inactive" : "active" }),
    });
    if (res.ok) replace(await res.json());
    else toast.error("Couldn't update the bundle.");
  };

  // ── Reorder (drag & drop) ────────────────────────────────────────────────────
  const canReorder = !savingOrder;

  const endDrag = () => {
    dragIdRef.current = null;
    setDragId(null);
    setOverId(null);
  };

  const reorder = async (fromId: string, toId: string) => {
    const result = reorderVisible(bundles, bundles, fromId, toId);
    if (!result) return;
    const previous = bundles;
    setBundles(result.next);
    setSavingOrder(true);
    try {
      const res = await fetch("/api/admin/bundles/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: result.changed }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setBundles(previous);
      toast.error("Couldn't save the new order. It was put back.");
    } finally {
      setSavingOrder(false);
    }
  };

  const dropTarget = (id: string) => {
    let indicator = "";
    if (dragId && overId === id && dragId !== id) {
      const from = bundles.findIndex((b) => b.id === dragId);
      const to = bundles.findIndex((b) => b.id === id);
      indicator = from < to ? "below" : "above";
    }
    return {
      onDragOver: (e: React.DragEvent) => {
        if (!dragIdRef.current || !canReorder) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setOverId((cur) => (cur === id ? cur : id));
      },
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        const fromId = dragIdRef.current;
        endDrag();
        if (fromId) reorder(fromId, id);
      },
      indicator,
      dragging: dragId === id,
    };
  };

  // A plain function (not a component) on purpose: remounting the handle mid-drag cancels the drag.
  const renderHandle = (b: ResolvedBundle) => (
    <span
      draggable={canReorder}
      onDragStart={(e) => {
        if (!canReorder) return;
        const row = e.currentTarget.closest("[data-bundle-row]");
        if (row) e.dataTransfer.setDragImage(row, 16, 16);
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", b.id);
        dragIdRef.current = b.id;
        // Defer the visual change: restyling the row inside dragstart can cancel the drag.
        setTimeout(() => setDragId(b.id), 0);
      }}
      onDragEnd={endDrag}
      title="Drag to reorder"
      aria-label={`Drag to reorder ${b.name}`}
      className={cx(
        "flex h-8 w-8 flex-shrink-0 select-none items-center justify-center transition-colors",
        canReorder ? "cursor-move text-accent/70 hover:text-primary" : "cursor-not-allowed text-accent/20"
      )}
    >
      <span className="material-symbols-outlined pointer-events-none text-[20px]" aria-hidden>drag_indicator</span>
    </span>
  );

  // Full class names written out so Tailwind picks them up.
  const indicatorClass = (indicator: string, tableRow = false) =>
    indicator === "above"
      ? tableRow ? "[&>td]:shadow-[inset_0_2px_0_0_rgb(var(--c-primary))]" : "shadow-[inset_0_2px_0_0_rgb(var(--c-primary))]"
      : indicator === "below"
      ? tableRow ? "[&>td]:shadow-[inset_0_-2px_0_0_rgb(var(--c-primary))]" : "shadow-[inset_0_-2px_0_0_rgb(var(--c-primary))]"
      : "";

  const badges = (b: ResolvedBundle) => (
    <>
      {b.status === "inactive" && <StatusBadge tone="neutral" icon="visibility_off">Inactive</StatusBadge>}
      {isBlocked(b) ? (
        <span title={BUNDLE_BLOCKED_REASON}>
          <StatusBadge tone="warning" icon="block">{b.components.some((c) => c.pre_order) ? "Has pre-order" : "Has sneak peek"}</StatusBadge>
        </span>
      ) : !b.available && (
        <span title="A product in this bundle is inactive or deleted">
          <StatusBadge tone="danger">Unavailable</StatusBadge>
        </span>
      )}
    </>
  );

  const priceCell = (b: ResolvedBundle) => (
    <div className="flex flex-col leading-tight">
      <span className="text-[14px] font-semibold tabular-nums text-primary">{peso(b.price)}</span>
      <span className="text-[12px] tabular-nums text-accent/70">
        <span className="line-through">{peso(b.regular_total)}</span>
        {b.discount > 0 && <span className="ml-1 text-success">−{percentOff(b)}%</span>}
      </span>
    </div>
  );

  const stockText = (n: number) => (
    <span className={cx("font-semibold tabular-nums", stockClass(n))}>{n === 0 ? "0 (out of stock)" : n}</span>
  );

  const actions = (b: ResolvedBundle) => {
    const enableBlocked = b.status !== "active" && isBlocked(b);
    return (
      <div className="flex items-center gap-1.5">
        <ActionMenu
          label={`More actions for ${b.name}`}
          items={[
            { label: "Edit", icon: "edit", href: `/admin/bundle-products/${b.id}` },
            { label: "Quick edit", icon: "bolt", onClick: () => setQuickEdit(b) },
            {
              label: enableBlocked ? "Enable (blocked)" : b.status === "active" ? "Disable" : "Enable",
              icon: b.status === "active" ? "visibility_off" : "visibility",
              onClick: () => toggleStatus(b),
              disabled: enableBlocked,
            },
            { label: "Delete", icon: "delete", destructive: true, disabled: deleting === b.id, onClick: () => setConfirmDelete(b) },
          ]}
        />
      </div>
    );
  };

  const thBase = "px-3 py-3 text-left text-[12px] font-medium whitespace-nowrap text-accent/70";

  return (
    <>
      <PageHeader
        title="Bundle products"
        description={loading ? undefined : `${bundles.length} ${bundles.length === 1 ? "bundle" : "bundles"}`}
        actions={<Button icon="add" href="/admin/bundle-products/new">Add bundle</Button>}
      />

      {loading ? (
        <SkeletonRows />
      ) : loadError ? (
        <ErrorState
          title="Couldn't load bundles"
          description={`${loadError} If the bundles table doesn't exist yet, run the "Bundle products" SQL from supabase/schema.sql.`}
          onRetry={load}
        />
      ) : bundles.length === 0 ? (
        <EmptyState
          icon="package_2"
          title="No bundles yet"
          description="Bundles group several products together at a discounted price."
          action={<Button icon="add" href="/admin/bundle-products/new">Add bundle</Button>}
        />
      ) : (
        <>
          {/* ── Mobile cards ── */}
          <div className="space-y-2 md:hidden">
            {bundles.map((b) => {
              const drop = dropTarget(b.id);
              return (
                <div
                  key={b.id}
                  data-bundle-row
                  onDragOver={drop.onDragOver}
                  onDrop={drop.onDrop}
                  className={cx(
                    "relative flex gap-2 rounded-lg border border-line/30 bg-panel p-3",
                    b.status === "inactive" && "opacity-70",
                    drop.dragging && "!opacity-30",
                    indicatorClass(drop.indicator)
                  )}
                >
                  <div className="-ml-1 flex items-center">{renderHandle(b)}</div>
                  <BundleThumb b={b} size={64} />
                  <div className="absolute right-1 top-1">{actions(b)}</div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="pr-9 text-[14px] font-semibold leading-tight text-fg [overflow-wrap:anywhere]">{b.name}</p>
                    <div className="flex flex-wrap items-center gap-1.5 empty:hidden">{badges(b)}</div>
                    <p className="text-[13px] text-accent/80">
                      {b.components.length} products
                      <span className="mx-1.5 text-line">|</span>
                      Stock: {stockText(b.stock)}
                    </p>
                    {priceCell(b)}
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── Tablet+ table ── */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[760px] border-collapse">
              <caption className="sr-only">Bundle products</caption>
              <thead>
                <tr className="border-b border-line/40">
                  <th scope="col" className={`${thBase} w-8 px-1`}><span className="sr-only">Reorder</span></th>
                  <th scope="col" className={thBase}><span className="sr-only">Image</span></th>
                  <th scope="col" className={thBase}>Name</th>
                  <th scope="col" className={thBase}>Products</th>
                  <th scope="col" className={thBase}>Stock</th>
                  <th scope="col" className={thBase}>Price</th>
                  <th scope="col" className={thBase}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {bundles.map((b) => {
                  const drop = dropTarget(b.id);
                  return (
                    <tr
                      key={b.id}
                      data-bundle-row
                      onDragOver={drop.onDragOver}
                      onDrop={drop.onDrop}
                      className={cx(
                        "border-b border-line/15 transition-colors hover:bg-panel",
                        b.status === "inactive" && "opacity-70",
                        drop.dragging && "!opacity-30",
                        indicatorClass(drop.indicator, true)
                      )}
                    >
                      <td className="w-8 py-3 pl-2 pr-0">{renderHandle(b)}</td>
                      <td className="px-3 py-3"><BundleThumb b={b} size={44} /></td>
                      <td className="px-3 py-3">
                        <p className="max-w-[240px] truncate text-[14px] font-semibold leading-tight text-fg" title={b.name}>{b.name}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 empty:hidden">{badges(b)}</div>
                      </td>
                      <td className="max-w-[320px] px-3 py-3 text-[13px] text-accent/80">
                        {b.components.map((c) => (
                          <p key={c.product_id} className={cx("truncate", !c.available && "text-danger")}>
                            {c.qty}× {c.name}
                            <span className={cx("ml-1", stockClass(c.stock))}>({c.stock})</span>
                            {!c.available && <span className="ml-1">(unavailable)</span>}
                          </p>
                        ))}
                      </td>
                      <td className="px-3 py-3 text-[14px]">{stockText(b.stock)}</td>
                      <td className="whitespace-nowrap px-3 py-3">{priceCell(b)}</td>
                      <td className="px-3 py-3">{actions(b)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {quickEdit && (
        <QuickEditModal
          key={quickEdit.id}
          bundle={quickEdit}
          onClose={() => setQuickEdit(null)}
          onSaved={(updated) => { replace(updated); setQuickEdit(null); toast.success("Bundle updated"); }}
        />
      )}

      <ConfirmDialog
        open={!!confirmDelete}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && handleDelete(confirmDelete)}
        title="Delete this bundle?"
        description={confirmDelete ? `"${confirmDelete.name}" will be permanently deleted. This can't be undone.` : undefined}
        confirmLabel="Delete"
        destructive
        loading={!!deleting}
      />
    </>
  );
}
