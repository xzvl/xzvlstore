"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { DbProduct, Taxonomy } from "@/lib/supabase";
import { reorderVisible } from "@/lib/reorder";
import { ToggleRow } from "./_form";
import { sizedImageUrl } from "@/lib/image-sizes";
import type { ListCounts } from "@/app/api/admin/products/list-counts/route";
import {
  ActionMenu,
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  Modal,
  PageHeader,
  PageToolbar,
  SearchInput,
  SkeletonRows,
  StatCard,
  StatusBadge,
  cx,
  inputClass,
  useToast,
} from "@/components/admin/ui";

type SortKey = "name" | "sku" | "stock" | "brand" | "favorites" | "waitlist";

const toSlug = (s: string) =>
  s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function ProductTitleLink({ p, className }: { p: DbProduct; className: string }) {
  if (!p.slug) return <p className={className}>{p.name}</p>;
  return (
    <a
      href={`/product/${p.slug}`}
      target="_blank"
      rel="noopener noreferrer"
      title="View on store"
      onClick={(e) => e.stopPropagation()}
      className={`${className} ui-focus block rounded-sm hover:text-primary hover:underline underline-offset-2 transition-colors`}
    >
      {p.name}
    </a>
  );
}

const peso = (n: number) => `₱${n.toLocaleString("en-PH", { maximumFractionDigits: 0 })}`;
const thumbOf = (p: DbProduct) => p.main_image ?? (p.image || null);
const stockClass = (n: number) => (n === 0 ? "text-danger" : n <= 5 ? "text-warning" : "text-success");

function Thumb({ p, size }: { p: DbProduct; size: number }) {
  const src = thumbOf(p);
  return (
    <div className="relative flex-shrink-0 overflow-hidden rounded-md border border-line/20 bg-deep" style={{ width: size, height: size }}>
      {src ? (
        <Image
          src={sizedImageUrl(src, "small") ?? src}
          alt=""
          fill
          sizes={`${size}px`}
          className="object-cover"
          onError={(e) => {
            if (e.currentTarget.src !== src) e.currentTarget.src = src;
          }}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <span className="material-symbols-outlined text-[18px] text-accent/40" aria-hidden>image</span>
        </div>
      )}
    </div>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cx(
        "ui-focus inline-flex h-10 items-center gap-1 rounded-md border px-3 text-[13px] font-medium transition-colors sm:h-9",
        active ? "border-primary bg-primary/10 text-primary" : "border-line/50 text-accent hover:border-accent/40 hover:text-fg"
      )}
    >
      {active && <span className="material-symbols-outlined text-[16px]" aria-hidden>check</span>}
      {children}
    </button>
  );
}

// ── Quick edit ────────────────────────────────────────────────────────────────
function QuickEditModal({
  product,
  onClose,
  onSaved,
}: {
  product: DbProduct;
  onClose: () => void;
  onSaved: (p: DbProduct) => void;
}) {
  const initial = {
    name: product.name,
    stock: String(product.stock),
    price: String(product.price),
    salePrice: product.sale_price != null ? String(product.sale_price) : "",
    cost: String(product.cost),
    taxable: product.taxable,
    includeInTotals: product.include_in_totals ?? true,
    preOrder: product.pre_order,
    sneakPeek: product.sneak_peek,
    bundleOnly: product.bundle_only ?? false,
    newArrival: product.new_arrival,
  };
  const [name, setName] = useState(initial.name);
  const [stock, setStock] = useState(initial.stock);
  const [price, setPrice] = useState(initial.price);
  const [salePrice, setSalePrice] = useState(initial.salePrice);
  const [cost, setCost] = useState(initial.cost);
  const [taxable, setTaxable] = useState(initial.taxable);
  const [includeInTotals, setIncludeInTotals] = useState(initial.includeInTotals);
  const [preOrder, setPreOrder] = useState(initial.preOrder);
  const [sneakPeek, setSneakPeek] = useState(initial.sneakPeek);
  const [bundleOnly, setBundleOnly] = useState(initial.bundleOnly);
  const [newArrival, setNewArrival] = useState(initial.newArrival);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty =
    name !== initial.name || stock !== initial.stock || price !== initial.price || salePrice !== initial.salePrice ||
    cost !== initial.cost || taxable !== initial.taxable || includeInTotals !== initial.includeInTotals ||
    preOrder !== initial.preOrder || sneakPeek !== initial.sneakPeek || bundleOnly !== initial.bundleOnly ||
    newArrival !== initial.newArrival;

  const num = (s: string) => (s.trim() === "" ? 0 : Number(s));
  const effectivePrice = salePrice.trim() !== "" ? num(salePrice) : num(price);
  const unitProfit = effectivePrice - num(cost);

  const invalid =
    name.trim() === "" ||
    [stock, price, cost].some((v) => v.trim() === "" || !Number.isFinite(Number(v))) ||
    (salePrice.trim() !== "" && !Number.isFinite(Number(salePrice)));

  const save = async () => {
    if (invalid) return;
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/admin/products/${product.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        stock: num(stock),
        price: num(price),
        sale_price: salePrice.trim() === "" ? null : num(salePrice),
        cost: num(cost),
        taxable,
        include_in_totals: includeInTotals,
        pre_order: preOrder,
        sneak_peek: sneakPeek,
        bundle_only: bundleOnly,
        new_arrival: newArrival,
      }),
    });
    if (res.ok) {
      onSaved(await res.json());
      return;
    }
    const body = await res.json().catch(() => ({}));
    setError(body.error ?? "Failed to save changes.");
    setSaving(false);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Quick edit"
      description={product.sku ?? "No SKU"}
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
          <Thumb p={product} size={96} />
          <div className="min-w-0 flex-1 space-y-3">
            <Input label="Product name" required value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            <Input label="Stock" type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
          <Input label="Regular price (₱)" type="number" min={0} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
          <Input label="Sale price (₱)" type="number" min={0} step="0.01" value={salePrice} onChange={(e) => setSalePrice(e.target.value)} placeholder="No sale" />
          <Input label="Cost (₱)" type="number" min={0} step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} />
          <div>
            <p className="ui-label mb-1.5">Profit / unit</p>
            <p
              className={cx(
                "flex h-11 items-center rounded-md border px-3 text-[14px] font-semibold tabular-nums sm:h-9",
                num(cost) > 0 && unitProfit < 0 ? "border-danger/30 bg-danger/10 text-danger" : "border-line/30 bg-deep text-fg"
              )}
            >
              {num(cost) > 0 ? peso(unitProfit) : "—"}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <ToggleRow
            active={preOrder}
            onClick={() => setPreOrder((v) => !v)}
            title="Pre-order"
            subtitle={sneakPeek && !preOrder ? "Turn off Sneak Peek first to enable Pre-Order" : "Allow customers to place pre-orders for this product"}
            disabled={sneakPeek && !preOrder}
          />
          <ToggleRow
            active={sneakPeek}
            onClick={() => setSneakPeek((v) => !v)}
            title="Sneak peek"
            subtitle={preOrder && !sneakPeek ? "Turn off Pre-Order first to enable Sneak Peek" : "Show this product as a preview only. It can't be bought or added to the cart."}
            disabled={preOrder && !sneakPeek}
          />
          <ToggleRow active={newArrival} onClick={() => setNewArrival((v) => !v)} title="New arrival" subtitle="Feature this product as a new arrival" />
          <ToggleRow active={bundleOnly} onClick={() => setBundleOnly((v) => !v)} title="Bundle product only" subtitle="Can't be added to the cart on its own. Only available through a bundle." />
          <ToggleRow active={taxable} onClick={() => setTaxable((v) => !v)} title="Taxable" subtitle="Apply tax to this product's price" />
          <ToggleRow active={includeInTotals} onClick={() => setIncludeInTotals((v) => !v)} title="Include in totals" subtitle="Count this product in the Est. Total / Total Profit above" />
        </div>

        {error && <Alert tone="danger">{error}</Alert>}
      </div>
    </Modal>
  );
}

function AdminProductsPageInner() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const toast = useToast();

  const q = searchParams.get("q") ?? "";
  const visibility = searchParams.get("visibility") ?? "active";
  const categoryFilter = searchParams.get("category") ?? "all";
  const brandFilter = searchParams.get("brand") ?? "all";
  const preorderFilter = searchParams.get("preorder") === "1";
  const sneakPeekFilter = searchParams.get("sneakpeek") === "1";
  const taxableFilter = searchParams.get("taxable") === "1";

  const setParam = (key: string, value: string, def: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === def) params.delete(key);
    else params.set(key, value);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const [products, setProducts] = useState<DbProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [brands, setBrands] = useState<Taxonomy[]>([]);
  const [categories, setCategories] = useState<Taxonomy[]>([]);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<DbProduct | null>(null);
  const [duplicating, setDuplicating] = useState<string | null>(null);
  // Drag-and-drop reorder. The ref is what the drag handlers read (always current);
  // the state only drives the visuals.
  const dragIdRef = useRef<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);
  const [quickEdit, setQuickEdit] = useState<DbProduct | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" } | null>(null);
  const [listCounts, setListCounts] = useState<ListCounts>({});
  const favCount = (p: DbProduct) => listCounts[p.id]?.favorites ?? 0;
  const waitCount = (p: DbProduct) => listCounts[p.id]?.waitlist ?? 0;

  const fetch$ = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [res, countsRes] = await Promise.all([
        fetch("/api/admin/products"),
        fetch("/api/admin/products/list-counts").catch(() => null),
      ]);
      if (res.ok) setProducts(await res.json());
      else setLoadError(true);
      if (countsRes?.ok) setListCounts(await countsRes.json());
    } catch {
      setLoadError(true);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetch$();
    fetch("/api/admin/taxonomy")
      .then((r) => r.json())
      .then((data: Taxonomy[]) => {
        setBrands(data.filter((t) => t.type === "brand"));
        setCategories(data.filter((t) => t.type === "category"));
      })
      .catch(() => {});
  }, []);

  const brandMap = Object.fromEntries(brands.map((b) => [b.id, b.name]));

  // ── Derived list ────────────────────────────────────────────────────────────
  const isFiltered = q.trim() !== "" || visibility !== "all" || categoryFilter !== "all" || brandFilter !== "all" || preorderFilter || sneakPeekFilter || taxableFilter || sort !== null;

  const displayed = (() => {
    let list = [...products];
    if (q.trim()) {
      const query = q.trim().toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(query) || (p.sku ?? "").toLowerCase().includes(query));
    }
    if (visibility === "active") list = list.filter((p) => p.status === "active");
    else if (visibility === "inactive") list = list.filter((p) => p.status === "inactive");
    if (categoryFilter !== "all") list = list.filter((p) => p.category_ids?.includes(categoryFilter));
    if (brandFilter !== "all") list = list.filter((p) => p.brand_id === brandFilter);
    if (preorderFilter) list = list.filter((p) => p.pre_order);
    if (sneakPeekFilter) list = list.filter((p) => p.sneak_peek);
    if (taxableFilter) list = list.filter((p) => p.taxable);
    if (sort) {
      list.sort((a, b) => {
        let va: string | number;
        let vb: string | number;
        switch (sort.key) {
          case "name": va = a.name.toLowerCase(); vb = b.name.toLowerCase(); break;
          case "sku": va = (a.sku ?? "").toLowerCase(); vb = (b.sku ?? "").toLowerCase(); break;
          case "stock": va = a.stock; vb = b.stock; break;
          case "favorites": va = favCount(a); vb = favCount(b); break;
          case "waitlist": va = waitCount(a); vb = waitCount(b); break;
          case "brand":
            va = (brandMap[a.brand_id ?? ""] ?? "").toLowerCase();
            vb = (brandMap[b.brand_id ?? ""] ?? "").toLowerCase();
            break;
          default: va = 0; vb = 0;
        }
        if (va < vb) return sort.dir === "asc" ? -1 : 1;
        if (va > vb) return sort.dir === "asc" ? 1 : -1;
        return 0;
      });
    }
    return list;
  })();

  // Inventory value / profit for the products currently listed (respects filters & search).
  // Profit only counts products that have a cost recorded — the table shows "—" for the rest.
  // A product with "Include in Totals" off is left out of both sums entirely.
  const totals = displayed.reduce(
    (acc, p) => {
      if (p.include_in_totals === false) { acc.excluded += 1; return acc; }
      const unit = p.sale_price ?? p.price;
      const qty = Math.max(0, p.stock);
      acc.value += unit * qty;
      if (p.cost > 0) acc.profit += (unit - p.cost) * qty;
      else acc.noCost += 1;
      return acc;
    },
    { value: 0, profit: 0, noCost: 0, excluded: 0 }
  );

  const handleDelete = async (p: DbProduct) => {
    setDeleting(p.id);
    const res = await fetch(`/api/admin/products/${p.id}`, { method: "DELETE" });
    if (res.ok) {
      setProducts((prev) => prev.filter((x) => x.id !== p.id));
      toast.success(`Deleted "${p.name}"`);
    } else {
      toast.error("Couldn't delete the product.");
    }
    setDeleting(null);
    setConfirmDelete(null);
  };

  const handleDuplicate = async (p: DbProduct) => {
    setDuplicating(p.id);
    const name = `${p.name} (Copy)`;
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        slug: toSlug(name),
        description: p.description,
        sku: p.sku,
        price: p.price,
        sale_price: p.sale_price,
        cost: p.cost,
        stock: p.stock,
        brand_id: p.brand_id,
        category_ids: p.category_ids,
        tag_ids: p.tag_ids,
        status: p.status,
        pre_order: p.pre_order,
        pre_order_note: p.pre_order_note,
        sneak_peek: p.sneak_peek,
        sneak_peek_note: p.sneak_peek_note,
        bundle_only: p.bundle_only,
        taxable: p.taxable,
        include_in_totals: p.include_in_totals,
        main_image: p.main_image,
        gallery_images: p.gallery_images,
        social_image: p.social_image,
      }),
    });
    if (res.ok) {
      await fetch$();
      toast.success(`Duplicated "${p.name}"`);
    } else {
      toast.error("Couldn't duplicate the product.");
    }
    setDuplicating(null);
  };

  const toggleStatus = async (p: DbProduct) => {
    const newStatus = p.status === "active" ? "inactive" : "active";
    const res = await fetch(`/api/admin/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    if (res.ok) {
      const updated = await res.json();
      setProducts((prev) => prev.map((x) => (x.id === p.id ? updated : x)));
    } else {
      toast.error("Couldn't update the product.");
    }
  };

  const toggleIncludeInTotals = async (p: DbProduct) => {
    const next = p.include_in_totals === false;
    const res = await fetch(`/api/admin/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ include_in_totals: next }),
    });
    if (res.ok) {
      const updated = await res.json();
      setProducts((prev) => prev.map((x) => (x.id === p.id ? updated : x)));
    } else {
      toast.error("Couldn't update the product.");
    }
  };

  // ── Reorder (drag & drop) ────────────────────────────────────────────────────
  // Works under any filter or search: the visible products are re-arranged
  // among the positions they already occupy in the full list, so products the
  // filter hides keep their place. Only a column sort disables it, because
  // then the on-screen order isn't the store order.
  const canReorder = sort === null && !savingOrder;

  const endDrag = () => {
    dragIdRef.current = null;
    setDragId(null);
    setOverId(null);
  };

  const reorderProducts = async (fromId: string, toId: string) => {
    const result = reorderVisible(products, displayed, fromId, toId);
    if (!result) return;
    const { next, changed } = result;

    const previous = products;
    setProducts(next);
    setSavingOrder(true);
    try {
      const res = await fetch("/api/admin/products/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: changed }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setProducts(previous);
      toast.error("Couldn't save the new order. It was put back.");
    } finally {
      setSavingOrder(false);
    }
  };

  // Row-level drop target props (shared by the mobile cards and the table rows).
  const dropTarget = (id: string) => {
    let indicator = "";
    if (dragId && overId === id && dragId !== id) {
      const from = displayed.findIndex((p) => p.id === dragId);
      const to = displayed.findIndex((p) => p.id === id);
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
        if (fromId) reorderProducts(fromId, id);
      },
      indicator,
      dragging: dragId === id,
    };
  };

  // The move handle. A plain function (not a component) on purpose: a component
  // defined in here would be re-created on every render, and remounting the
  // element mid-drag cancels the drag.
  const renderHandle = (p: DbProduct) => (
    <span
      draggable={canReorder}
      onDragStart={(e) => {
        if (!canReorder) return;
        const row = e.currentTarget.closest("[data-product-row]");
        if (row) e.dataTransfer.setDragImage(row, 16, 16);
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", p.id);
        dragIdRef.current = p.id;
        // Defer the visual change: restyling the row inside dragstart can cancel the drag.
        setTimeout(() => setDragId(p.id), 0);
      }}
      onDragEnd={endDrag}
      title={sort !== null ? "Clear the column sort to reorder" : "Drag to reorder"}
      aria-label={sort !== null ? "Reordering is off while a column sort is applied" : `Drag to reorder ${p.name}`}
      className={cx(
        "flex h-8 w-8 flex-shrink-0 select-none items-center justify-center transition-colors",
        canReorder ? "cursor-move text-accent/70 hover:text-primary" : "cursor-not-allowed text-accent/20"
      )}
    >
      <span className="material-symbols-outlined pointer-events-none text-[20px]" aria-hidden>drag_indicator</span>
    </span>
  );

  // ── Helpers ─────────────────────────────────────────────────────────────────
  const profit = (p: DbProduct) => (p.sale_price ?? p.price) - p.cost;

  const thBase = "px-3 py-3 text-left text-[12px] font-medium whitespace-nowrap text-accent/70";

  const toggleSort = (key: SortKey) =>
    setSort((prev) =>
      prev?.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" }
    );

  // Plain function (not a component) so it isn't remounted on every render.
  const sortTh = (label: string, sortKey: SortKey) => {
    const active = sort?.key === sortKey;
    return (
      <th scope="col" aria-sort={active ? (sort?.dir === "desc" ? "descending" : "ascending") : "none"} className={thBase}>
        <button
          type="button"
          onClick={() => toggleSort(sortKey)}
          className="ui-focus -mx-1 inline-flex items-center gap-1 rounded px-1 py-1 hover:text-fg"
        >
          {label}
          <span className={cx("material-symbols-outlined text-[16px]", active ? "text-primary" : "opacity-40")} aria-hidden>
            {active ? (sort?.dir === "desc" ? "arrow_downward" : "arrow_upward") : "unfold_more"}
          </span>
          <span className="sr-only">{active ? `, sorted ${sort?.dir === "desc" ? "descending" : "ascending"}` : ", click to sort"}</span>
        </button>
      </th>
    );
  };

  const badges = (p: DbProduct) => (
    <>
      {p.pre_order && <StatusBadge tone="warning" icon="schedule">Pre-order</StatusBadge>}
      {p.sneak_peek && <StatusBadge tone="info" icon="visibility">Sneak peek</StatusBadge>}
      {p.status === "inactive" && <StatusBadge tone="neutral" icon="visibility_off">Inactive</StatusBadge>}
      {p.include_in_totals === false && (
        <span title="Excluded from Est. Total / Total Profit">
          <StatusBadge tone="neutral" icon="calculate">Excl. totals</StatusBadge>
        </span>
      )}
    </>
  );

  // Desktop table keeps the quick-edit button; on mobile/tablet cards it moves into the menu.
  const rowActions = (p: DbProduct, inMenuQuick = false) => (
    <div className="flex items-center gap-1.5">
      {!inMenuQuick && <IconButton icon="bolt" label={`Quick edit ${p.name}`} variant="outline" onClick={() => setQuickEdit(p)} />}
      <ActionMenu
        label={`More actions for ${p.name}`}
        items={[
          { label: "Edit", icon: "edit", href: `/admin/products/${p.id}` },
          ...(inMenuQuick ? [{ label: "Quick edit", icon: "bolt", onClick: () => setQuickEdit(p) }] : []),
          { label: duplicating === p.id ? "Duplicating…" : "Duplicate", icon: "content_copy", disabled: duplicating === p.id, onClick: () => handleDuplicate(p) },
          { label: p.status === "active" ? "Disable" : "Enable", icon: p.status === "active" ? "visibility_off" : "visibility", onClick: () => toggleStatus(p) },
          {
            label: p.include_in_totals === false ? "Include in totals" : "Exclude from totals",
            icon: "calculate",
            onClick: () => toggleIncludeInTotals(p),
          },
          { label: "Delete", icon: "delete", destructive: true, disabled: deleting === p.id, onClick: () => setConfirmDelete(p) },
        ]}
      />
    </div>
  );

  const indicatorClass = (indicator: string, tableRow: boolean) =>
    indicator === "above"
      ? tableRow ? "[&>td]:shadow-[inset_0_2px_0_0_rgb(var(--c-primary))]" : "shadow-[inset_0_2px_0_0_rgb(var(--c-primary))]"
      : indicator === "below"
      ? tableRow ? "[&>td]:shadow-[inset_0_-2px_0_0_rgb(var(--c-primary))]" : "shadow-[inset_0_-2px_0_0_rgb(var(--c-primary))]"
      : "";

  const stockText = (n: number) => (
    <span className={cx("font-semibold tabular-nums", stockClass(n))}>{n === 0 ? "0 (out of stock)" : n}</span>
  );

  const filterSelect = cx(inputClass, "w-auto min-w-[9rem] pr-8 sm:w-auto");

  return (
    <>
      <PageHeader
        title="Products"
        actions={<Button icon="add" href="/admin/products/new">Add product</Button>}
      />

      {/* Totals */}
      <div className="mb-4 grid max-w-xl grid-cols-2 gap-3">
        <div
          title={`Retail value of stock on hand across the ${displayed.length} listed product${displayed.length === 1 ? "" : "s"}${
            totals.excluded > 0 ? ` (${totals.excluded} excluded via "Include in totals")` : ""
          }`}
        >
          <StatCard label="Est. total" icon="inventory_2" value={peso(totals.value)} className="h-full !p-3" />
        </div>
        <div
          title={
            [
              totals.noCost > 0
                ? `${totals.noCost} listed product${totals.noCost === 1 ? " has" : "s have"} no cost recorded and ${totals.noCost === 1 ? "is" : "are"} excluded`
                : "Profit on stock on hand across the listed products",
              totals.excluded > 0 ? `${totals.excluded} excluded via "Include in totals"` : "",
            ].filter(Boolean).join("; ")
          }
        >
          <StatCard
            label={totals.noCost > 0 ? "Total profit*" : "Total profit"}
            icon="trending_up"
            tone={totals.profit >= 0 ? "success" : "danger"}
            value={peso(totals.profit)}
            hint={totals.noCost > 0 ? `*Excludes ${totals.noCost} without a cost` : undefined}
            className="h-full !p-3"
          />
        </div>
      </div>

      {/* Search + filters */}
      <PageToolbar
        trailing={
          <span className="text-[13px] text-accent/70" aria-live="polite">
            {displayed.length} of {products.length} products
          </span>
        }
      >
        <SearchInput
          value={q}
          onChange={(v) => setParam("q", v, "")}
          placeholder="Search by name or SKU…"
          label="Search products"
          className="w-full sm:max-w-xs sm:flex-1"
        />
        <select
          aria-label="Visibility"
          value={visibility}
          onChange={(e) => setParam("visibility", e.target.value, "active")}
          className={filterSelect}
        >
          <option value="all">All products</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <select
          aria-label="Category"
          value={categoryFilter}
          onChange={(e) => setParam("category", e.target.value, "all")}
          className={filterSelect}
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select
          aria-label="Brand"
          value={brandFilter}
          onChange={(e) => setParam("brand", e.target.value, "all")}
          className={filterSelect}
        >
          <option value="all">All brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
        <FilterChip active={preorderFilter} onClick={() => setParam("preorder", preorderFilter ? "" : "1", "")}>Pre-order</FilterChip>
        <FilterChip active={sneakPeekFilter} onClick={() => setParam("sneakpeek", sneakPeekFilter ? "" : "1", "")}>Sneak peek</FilterChip>
        <FilterChip active={taxableFilter} onClick={() => setParam("taxable", taxableFilter ? "" : "1", "")}>Taxable</FilterChip>
        {isFiltered && (
          <Button
            variant="ghost"
            size="sm"
            icon="close"
            onClick={() => {
              setSort(null);
              router.replace(pathname, { scroll: false });
            }}
          >
            Clear filters
          </Button>
        )}
      </PageToolbar>

      {/* Product list */}
      {loading ? (
        <SkeletonRows />
      ) : loadError ? (
        <ErrorState title="Couldn't load products" description="Check your connection and try again." onRetry={fetch$} />
      ) : displayed.length === 0 ? (
        isFiltered ? (
          <EmptyState
            icon="search_off"
            title="No products match"
            description="Try a different search or clear the filters."
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setSort(null);
                  router.replace(pathname, { scroll: false });
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon="inventory_2"
            title="No products yet"
            description="Add your first product to start selling."
            action={<Button icon="add" href="/admin/products/new">Add product</Button>}
          />
        )
      ) : (
        <>
          {/* ── Mobile cards (hidden on md+) ── */}
          <div className="space-y-2 md:hidden">
            {displayed.map((p) => {
              const drop = dropTarget(p.id);
              return (
                <div
                  key={p.id}
                  data-product-row
                  onDragOver={drop.onDragOver}
                  onDrop={drop.onDrop}
                  className={cx(
                    "relative flex gap-2 rounded-lg border border-line/30 bg-panel p-3",
                    p.status === "inactive" && "opacity-70",
                    drop.dragging && "!opacity-30",
                    indicatorClass(drop.indicator, false)
                  )}
                >
                  <div className="-ml-1 flex items-center">{renderHandle(p)}</div>
                  <Thumb p={p} size={64} />

                  <div className="absolute right-1 top-1">{rowActions(p, true)}</div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <ProductTitleLink p={p} className="pr-9 text-[14px] font-semibold leading-tight text-fg [overflow-wrap:anywhere]" />
                    <div className="flex flex-wrap items-center gap-1.5 empty:hidden">{badges(p)}</div>

                    <p className="flex flex-wrap items-center gap-x-3 text-[13px] text-accent/80">
                      <span>Stock: {stockText(p.stock)}</span>
                      <span title="Favorites">
                        <span className="material-symbols-outlined mr-0.5 align-[-3px] text-[14px]" aria-hidden>favorite</span>
                        <span className="sr-only">Favorites: </span>
                        <span className={favCount(p) ? "font-semibold text-fg" : ""}>{favCount(p)}</span>
                      </span>
                      <span title="Waitlist">
                        <span className="material-symbols-outlined mr-0.5 align-[-3px] text-[14px]" aria-hidden>notifications</span>
                        <span className="sr-only">Waitlist: </span>
                        <span className={waitCount(p) ? "font-semibold text-fg" : ""}>{waitCount(p)}</span>
                      </span>
                    </p>

                    <p className="flex flex-wrap gap-x-3 text-[13px] text-accent/80">
                      <span>
                        Price:{" "}
                        <span className="font-semibold text-fg">₱{(p.sale_price ?? p.price).toLocaleString()}</span>
                        {p.sale_price && <span className="ml-1 text-accent/60 line-through">₱{p.price.toLocaleString()}</span>}
                      </span>
                      <span>Cost: <span className="text-fg">{p.cost > 0 ? `₱${p.cost.toLocaleString()}` : "—"}</span></span>
                      <span>
                        Profit:{" "}
                        <span className={cx("font-semibold", profit(p) >= 0 ? "text-success" : "text-danger")}>
                          {p.cost > 0 ? `₱${profit(p).toLocaleString()}` : "—"}
                        </span>
                      </span>
                    </p>

                  </div>
                </div>
              );
            })}
          </div>

          {/* ── Tablet+ table (hidden below md) ── */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[1040px] border-collapse">
              <caption className="sr-only">Products</caption>
              <thead>
                <tr className="border-b border-line/40">
                  <th scope="col" className={`${thBase} w-8 px-1`}><span className="sr-only">Reorder</span></th>
                  <th scope="col" className={thBase}><span className="sr-only">Image</span></th>
                  {sortTh("Name", "name")}
                  {sortTh("SKU", "sku")}
                  {sortTh("Stock", "stock")}
                  <th scope="col" className={thBase}>Price</th>
                  <th scope="col" className={thBase}>Cost</th>
                  <th scope="col" className={thBase}>Profit</th>
                  {sortTh("Brand", "brand")}
                  {sortTh("Favorites", "favorites")}
                  {sortTh("Waitlist", "waitlist")}
                  <th scope="col" className={thBase}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {displayed.map((p) => {
                  const drop = dropTarget(p.id);
                  return (
                    <tr
                      key={p.id}
                      data-product-row
                      onDragOver={drop.onDragOver}
                      onDrop={drop.onDrop}
                      className={cx(
                        "border-b border-line/15 transition-colors hover:bg-panel",
                        p.status === "inactive" && "opacity-70",
                        drop.dragging && "!opacity-30",
                        indicatorClass(drop.indicator, true)
                      )}
                    >
                      <td className="w-8 py-3 pl-2 pr-0">{renderHandle(p)}</td>
                      <td className="px-3 py-3"><Thumb p={p} size={44} /></td>
                      <td className="px-3 py-3">
                        <ProductTitleLink p={p} className="max-w-[200px] truncate text-[14px] font-semibold leading-tight text-fg" />
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 empty:hidden">{badges(p)}</div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-[13px] text-accent/80">{p.sku ?? <span className="text-accent/50">—</span>}</td>
                      <td className="px-3 py-3 text-[14px]">{stockText(p.stock)}</td>
                      <td className="whitespace-nowrap px-3 py-3">
                        {p.sale_price ? (
                          <div className="flex flex-col leading-tight">
                            <span className="text-[14px] font-semibold tabular-nums text-primary">₱{p.sale_price.toLocaleString()}</span>
                            <span className="text-[12px] tabular-nums text-accent/70 line-through">₱{p.price.toLocaleString()}</span>
                          </div>
                        ) : (
                          <span className="text-[14px] tabular-nums text-fg">₱{p.price.toLocaleString()}</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-[14px] tabular-nums text-accent/80">{p.cost > 0 ? `₱${p.cost.toLocaleString()}` : <span className="text-accent/50">—</span>}</td>
                      <td className="whitespace-nowrap px-3 py-3">
                        {p.cost > 0 ? (
                          <span className={cx("text-[14px] font-semibold tabular-nums", profit(p) >= 0 ? "text-success" : "text-danger")}>₱{profit(p).toLocaleString()}</span>
                        ) : (
                          <span className="text-[14px] text-accent/50">—</span>
                        )}
                      </td>
                      <td className="max-w-[140px] truncate px-3 py-3 text-[13px] text-accent/80">{p.brand_id && brandMap[p.brand_id] ? brandMap[p.brand_id] : <span className="text-accent/50">—</span>}</td>
                      <td className={cx("px-3 py-3 text-[14px] tabular-nums", favCount(p) ? "font-semibold text-fg" : "text-accent/50")}>{favCount(p)}</td>
                      <td className={cx("px-3 py-3 text-[14px] tabular-nums", waitCount(p) ? "font-semibold text-fg" : "text-accent/50")}>{waitCount(p)}</td>
                      <td className="px-3 py-3">{rowActions(p)}</td>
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
          product={quickEdit}
          onClose={() => setQuickEdit(null)}
          onSaved={(updated) => {
            setProducts((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
            setQuickEdit(null);
            toast.success("Product updated");
          }}
        />
      )}

      <ConfirmDialog
        open={!!confirmDelete}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && handleDelete(confirmDelete)}
        title="Delete this product?"
        description={confirmDelete ? `"${confirmDelete.name}" will be permanently deleted. This can't be undone.` : undefined}
        confirmLabel="Delete"
        destructive
        loading={!!deleting}
      />
    </>
  );
}

export default function AdminProductsPage() {
  return (
    <Suspense fallback={<SkeletonRows />}>
      <AdminProductsPageInner />
    </Suspense>
  );
}
