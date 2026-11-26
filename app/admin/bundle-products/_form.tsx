"use client";

import { useEffect, useRef, useState } from "react";
import { effectivePrice } from "@/lib/sale";
import { useRouter } from "next/navigation";
import Image from "next/image";
import type { DbProduct } from "@/lib/supabase";
import { BUNDLE_BLOCKED_REASON, blocksBundle, type BundleItemRef, type ResolvedBundle } from "@/lib/bundle-types";
import { sizedImageUrl } from "@/lib/image-sizes";
import { ImageUploader, ToggleRow } from "../products/_form";
import {
  Alert,
  Button,
  Card,
  CardHeader,
  IconButton,
  Input,
  PageHeader,
  SearchInput,
  StatCard,
  StatusBadge,
  StickyActionBar,
  cx,
  inputClass,
  useToast,
} from "@/components/admin/ui";
import { SkeletonRows } from "@/components/Skeleton";

const peso = (n: number) => `₱${n.toLocaleString("en-PH", { maximumFractionDigits: 2 })}`;
const unitPriceOf = (p: DbProduct) => effectivePrice(p);
const thumbOf = (p: DbProduct) => p.main_image ?? (p.image || null);
const isPickable = (p: DbProduct) => p.status === "active";

function ProductFlags({ p }: { p: DbProduct }) {
  if (!blocksBundle(p)) return null;
  return (
    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-warning">
      <StatusBadge tone="warning" icon="block">{p.pre_order ? "Pre-order" : "Sneak peek"}</StatusBadge>
      Disables the bundle
    </p>
  );
}

function Thumb({ src, alt, size }: { src: string | null; alt: string; size: number }) {
  return (
    <div className="relative flex-shrink-0 overflow-hidden rounded-md border border-line/20 bg-deep" style={{ width: size, height: size }}>
      {src ? (
        <Image
          src={sizedImageUrl(src, "small") ?? src}
          alt={alt}
          fill
          sizes={`${size}px`}
          className="object-cover"
          onError={(e) => { if (e.currentTarget.src !== src) e.currentTarget.src = src; }}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <span className="material-symbols-outlined text-[18px] text-accent/40" aria-hidden>image</span>
        </div>
      )}
    </div>
  );
}

type FieldErrors = Partial<Record<"name" | "price" | "limit" | "items", string>>;

export default function BundleForm({ bundleId }: { bundleId?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [products, setProducts] = useState<DbProduct[]>([]);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [image, setImage] = useState("");
  const [active, setActive] = useState(true);
  const [maxPurchaseEnabled, setMaxPurchaseEnabled] = useState(false);
  const [maxPurchaseLimit, setMaxPurchaseLimit] = useState("");
  const [items, setItems] = useState<BundleItemRef[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(!!bundleId);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const alertRef = useRef<HTMLDivElement>(null);

  const snapshot = JSON.stringify({ name, price, image, active, maxPurchaseEnabled, maxPurchaseLimit, items });
  const initialRef = useRef<string>(JSON.stringify({ name: "", price: "", image: "", active: true, maxPurchaseEnabled: false, maxPurchaseLimit: "", items: [] }));

  useEffect(() => {
    fetch("/api/admin/products")
      .then((r) => r.json())
      .then((data) => setProducts(Array.isArray(data) ? data : []))
      .catch(() => {});

    if (bundleId) {
      fetch(`/api/admin/bundles/${bundleId}`)
        .then((r) => r.json())
        .then((b: ResolvedBundle) => {
          const v = {
            name: b.name,
            price: String(b.price),
            image: b.image ?? "",
            active: b.status === "active",
            maxPurchaseEnabled: b.max_purchase_enabled ?? false,
            maxPurchaseLimit: b.max_purchase_limit ? String(b.max_purchase_limit) : "",
            items: b.items ?? [],
          };
          initialRef.current = JSON.stringify(v);
          setName(v.name);
          setPrice(v.price);
          setImage(v.image);
          setActive(v.active);
          setMaxPurchaseEnabled(v.maxPurchaseEnabled);
          setMaxPurchaseLimit(v.maxPurchaseLimit);
          setItems(v.items);
          setLoading(false);
        })
        .catch(() => {
          setLoadError("Couldn't load this bundle.");
          setLoading(false);
        });
    }
  }, [bundleId]);

  const dirty = !saved && snapshot !== initialRef.current;

  const productById = new Map(products.map((p) => [p.id, p]));

  const lines = items.map((it) => {
    const p = productById.get(it.product_id);
    return { ...it, product: p, unit: p ? unitPriceOf(p) : 0 };
  });
  const blocked = lines.some((l) => l.product && blocksBundle(l.product));
  const regularTotal = lines.reduce((s, l) => s + l.unit * l.qty, 0);
  const bundlePrice = price.trim() === "" ? 0 : Number(price);
  const discount = regularTotal - bundlePrice;
  const bundleStock = lines.length
    ? Math.max(0, Math.min(...lines.map((l) => Math.floor((l.product?.stock ?? 0) / l.qty))))
    : 0;

  const query = search.trim().toLowerCase();
  const results = query
    ? products
        .filter(isPickable)
        .filter((p) => !items.some((it) => it.product_id === p.id))
        .filter((p) => p.name.toLowerCase().includes(query) || (p.sku ?? "").toLowerCase().includes(query))
        .slice(0, 8)
    : [];

  const addProduct = (id: string) => {
    setItems((prev) => [...prev, { product_id: id, qty: 1 }]);
    setSearch("");
  };
  const setQty = (id: string, qty: number) =>
    setItems((prev) => prev.map((it) => (it.product_id === id ? { ...it, qty: Math.max(1, qty) } : it)));
  const removeItem = (id: string) => setItems((prev) => prev.filter((it) => it.product_id !== id));

  const fail = (message: string, fields: FieldErrors = {}) => {
    setError(message);
    setFieldErrors(fields);
    requestAnimationFrame(() => alertRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }));
  };

  const save = async () => {
    if (!name.trim()) { fail("Bundle name is required.", { name: "Enter a bundle name." }); return; }
    if (items.length === 0) { fail("Add at least one product to the bundle.", { items: "Add at least one product to the bundle." }); return; }
    if (price.trim() === "" || !Number.isFinite(bundlePrice) || bundlePrice < 0) {
      fail("Enter a valid bundle price.", { price: "Enter a valid price." });
      return;
    }
    const limit = Math.floor(Number(maxPurchaseLimit));
    if (maxPurchaseEnabled && !(limit >= 1)) {
      fail("Enter a maximum purchase limit of at least 1.", { limit: "Enter a limit of at least 1." });
      return;
    }
    setSaving(true);
    setError("");
    setFieldErrors({});
    try {
      const res = await fetch(bundleId ? `/api/admin/bundles/${bundleId}` : "/api/admin/bundles", {
        method: bundleId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          price: bundlePrice,
          image: image || null,
          status: active && !blocked ? "active" : "inactive",
          max_purchase_enabled: maxPurchaseEnabled,
          max_purchase_limit: maxPurchaseEnabled ? limit : null,
          items,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Failed to save.");
      }
      setSaved(true);
      toast.success(bundleId ? "Bundle saved" : "Bundle created");
      router.push("/admin/bundle-products");
    } catch (err) {
      fail(err instanceof Error ? err.message : "Something went wrong.");
      setSaving(false);
    }
  };

  if (loading) {
    return <SkeletonRows />;
  }

  if (loadError) {
    return (
      <>
        <PageHeader title="Edit bundle" back={{ href: "/admin/bundle-products", label: "Back to bundles" }} />
        <Alert tone="danger">{loadError}</Alert>
      </>
    );
  }

  const stockTone = bundleStock === 0 ? "danger" : bundleStock <= 5 ? "warning" : "success";

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title={bundleId ? "Edit bundle" : "Add bundle"}
        back={{ href: "/admin/bundle-products", label: "Back to bundles" }}
      />

      <div className="space-y-5">
        {error && (
          <div ref={alertRef}>
            <Alert tone="danger" title="Couldn't save the bundle">{error}</Alert>
          </div>
        )}

        {/* ── Details ── */}
        <Card>
          <CardHeader title="Details" />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-[180px_1fr]">
            <div className="max-w-[180px]">
              <ImageUploader value={image} onChange={setImage} label="Main image" aspectClass="aspect-square" />
            </div>
            <div className="min-w-0 space-y-4">
              <Input
                label="Bundle name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Starter Battle Set"
                autoFocus={!bundleId}
                error={fieldErrors.name}
              />
              <Input
                label="Bundle price (₱)"
                required
                type="number"
                min={0}
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0.00"
                error={fieldErrors.price}
              />
              <ToggleRow
                active={active && !blocked}
                onClick={() => setActive((v) => !v)}
                disabled={blocked}
                title="Enabled"
                subtitle={blocked ? BUNDLE_BLOCKED_REASON : "Show this bundle on the store"}
              />
              <ToggleRow
                active={maxPurchaseEnabled}
                onClick={() => setMaxPurchaseEnabled((v) => !v)}
                title="Maximum purchase limit"
                subtitle="Cap how many of this bundle a single customer can buy"
              />
              {maxPurchaseEnabled && (
                <Input
                  label="Maximum purchase limit (per customer)"
                  required
                  type="number"
                  min="1"
                  value={maxPurchaseLimit}
                  onChange={(e) => setMaxPurchaseLimit(e.target.value)}
                  placeholder="e.g. 2"
                  error={fieldErrors.limit}
                />
              )}
            </div>
          </div>
        </Card>

        {/* ── Products ── */}
        <Card className="space-y-4">
          <CardHeader title="Products in this bundle" className="!mb-0" />

          {/* Search to add */}
          <div className="relative">
            <SearchInput
              value={search}
              onChange={setSearch}
              label="Add a product"
              placeholder="Search a product by name or SKU to add…"
            />
            {query && (
              <div className="absolute left-0 right-0 z-20 mt-1 max-h-72 overflow-y-auto rounded-md border border-line/50 bg-canvas shadow-xl">
                {results.length === 0 ? (
                  <p className="px-4 py-3 text-[13px] text-accent/70">
                    No matching products. Inactive products can&apos;t be bundled.
                  </p>
                ) : (
                  results.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => addProduct(p.id)}
                      className="ui-focus flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-panel"
                    >
                      <Thumb src={thumbOf(p)} alt="" size={36} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] text-fg">{p.name}</p>
                        <p className="text-[12px] text-accent/70">{p.sku ?? "No SKU"} · Stock {p.stock}</p>
                        <ProductFlags p={p} />
                      </div>
                      <span className="text-[13px] tabular-nums text-fg">{peso(unitPriceOf(p))}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {fieldErrors.items && (
            <p role="alert" className="flex items-center gap-1 text-[12px] text-danger">
              <span className="material-symbols-outlined text-[14px]" aria-hidden>error</span>
              {fieldErrors.items}
            </p>
          )}

          {/* Items */}
          {lines.length === 0 ? (
            <p className="rounded-md border border-dashed border-line/40 py-6 text-center text-[14px] text-accent/70">
              No products added yet. Search above to add one.
            </p>
          ) : (
            <ul className="divide-y divide-line/20 rounded-md border border-line/30">
              {lines.map((l) => {
                const p = l.product;
                const short = (p?.stock ?? 0) < l.qty;
                return (
                  <li key={l.product_id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-3">
                    <Thumb src={p ? thumbOf(p) : null} alt="" size={44} />
                    <div className="min-w-0 flex-1 basis-40">
                      <p className="truncate text-[14px] text-fg">{p?.name ?? "Deleted product"}</p>
                      <p className="text-[12px] text-accent/70">
                        {p?.sku ?? "No SKU"} · {peso(l.unit)} each · Stock{" "}
                        <span className={short ? "font-semibold text-danger" : ""}>
                          {p?.stock ?? 0}{short && " (not enough)"}
                        </span>
                      </p>
                      {p && <ProductFlags p={p} />}
                      {(!p || p.status !== "active") && (
                        <p className="mt-0.5 flex items-center gap-1 text-[12px] text-danger">
                          <span className="material-symbols-outlined text-[14px]" aria-hidden>error</span>
                          {p ? "Inactive. This bundle won't show on the store." : "This product no longer exists. Remove it."}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="sr-only" htmlFor={`qty-${l.product_id}`}>Quantity of {p?.name ?? "product"} in bundle</label>
                      <input
                        id={`qty-${l.product_id}`}
                        type="number"
                        min={1}
                        value={l.qty}
                        onChange={(e) => setQty(l.product_id, Math.floor(Number(e.target.value) || 1))}
                        className={cx(inputClass, "w-16 px-2 text-center")}
                        title="Quantity in bundle"
                      />
                      <span className="w-20 text-right text-[14px] tabular-nums text-fg">{peso(l.unit * l.qty)}</span>
                      <IconButton icon="close" label={`Remove ${p?.name ?? "product"}`} onClick={() => removeItem(l.product_id)} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Summary */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Regular total" value={peso(regularTotal)} className="shadow-none" />
            <StatCard label="Bundle price" value={peso(bundlePrice || 0)} className="shadow-none" />
            <StatCard
              label="Price off"
              tone={discount >= 0 ? "success" : "danger"}
              className="shadow-none"
              value={
                discount >= 0
                  ? `${peso(discount)}${regularTotal > 0 ? ` (${Math.round((discount / regularTotal) * 100)}%)` : ""}`
                  : `+${peso(-discount)}`
              }
            />
            <StatCard label="Bundle stock" tone={stockTone} value={String(bundleStock)} className="shadow-none" />
          </div>
          {discount < 0 && (
            <Alert tone="warning">The bundle price is higher than buying the products separately.</Alert>
          )}
          <p className="ui-helper">
            Bundle stock follows the lowest stock among the products above. When ordered, each product is saved on the order at its normal price and the price off is applied as a discount.
          </p>
        </Card>
      </div>

      <StickyActionBar dirty={dirty}>
        <Button variant="outline" href="/admin/bundle-products">Cancel</Button>
        <Button icon="save" loading={saving} onClick={save}>
          {saving ? "Saving…" : "Save bundle"}
        </Button>
      </StickyActionBar>
    </div>
  );
}
