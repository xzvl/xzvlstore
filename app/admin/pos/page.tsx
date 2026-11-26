"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { activeSalePrice, effectivePrice } from "@/lib/sale";
import Image from "next/image";
import type { DbProduct, Taxonomy } from "@/lib/supabase";
import type { SiteContent } from "@/lib/site-content";
import { DEFAULT_CATEGORY_ICON } from "@/lib/site-content";
import { sizedImageUrl } from "@/lib/image-sizes";
import {
  Alert, Button, ConfirmDialog, EmptyState, ErrorState, FormField, IconButton, Modal, PageHeader,
  SearchInput, SkeletonRows, cx, inputClass, useToast,
} from "@/components/admin/ui";

type CartLine = { product: DbProduct; qty: number };
type CategoryNavOption = Taxonomy & { icon: string };

const peso = (n: number) => `₱${n.toLocaleString("en-PH", { maximumFractionDigits: 2 })}`;
const unitPrice = (p: DbProduct) => effectivePrice(p);
const thumbOf = (p: DbProduct) => p.main_image ?? (p.image || null);

const NAV_BTN =
  "ui-focus flex min-h-14 w-full flex-shrink-0 flex-col items-center justify-center gap-0.5 rounded-md border px-1 py-2 text-center text-[12px] font-medium leading-tight transition-colors";
const NAV_BTN_ACTIVE = "border-primary bg-primary/10 text-primary";
const NAV_BTN_INACTIVE = "border-line/30 text-accent/80 hover:border-line/60 hover:text-fg";

const CHIP =
  "ui-focus inline-flex min-h-10 flex-shrink-0 items-center gap-1 rounded-full border px-3 text-[13px] font-medium transition-colors sm:min-h-8";
const CHIP_ACTIVE = "border-primary bg-primary/10 text-primary";
const CHIP_INACTIVE = "border-line/40 text-accent/80 hover:border-accent/40 hover:text-fg";

// A product matches a filter/nav entry if the entry's taxonomy id shows up in
// whichever field applies to its type — brand, category or tag.
const matchesTaxonomy = (p: DbProduct, id: string) =>
  p.brand_id === id || !!p.category_ids?.includes(id) || !!p.tag_ids?.includes(id);

export default function AdminPosPage() {
  const toast = useToast();
  const [products, setProducts] = useState<DbProduct[]>([]);
  const [taxonomy, setTaxonomy] = useState<Taxonomy[]>([]);
  const [content, setContent] = useState<SiteContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [customerName, setCustomerName] = useState("");
  const [search, setSearch] = useState("");
  const [activeBrand, setActiveBrand] = useState("all");
  const [activeCategory, setActiveCategory] = useState("all");

  const [cart, setCart] = useState<CartLine[]>([]);
  const [cash, setCash] = useState("");
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [lastSale, setLastSale] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setLoadError(false);
    Promise.all([
      fetch("/api/admin/products").then((r) => r.json()),
      fetch("/api/admin/taxonomy").then((r) => r.json()),
      fetch("/api/admin/site-content", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([productsData, taxonomyData, contentData]: [DbProduct[], Taxonomy[], SiteContent]) => {
        setProducts(productsData);
        setTaxonomy(taxonomyData);
        setContent(contentData);
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  // ── Filter options (admin-configured order, falling back to "show everything") ──
  const brandOptions: Taxonomy[] = useMemo(() => {
    if (!content?.pos.brandFilters.length) {
      return taxonomy.filter((t) => t.type === "brand").sort((a, b) => a.name.localeCompare(b.name));
    }
    return content.pos.brandFilters.flatMap((f) => {
      const t = taxonomy.find((x) => x.id === f.taxonomyId);
      return t ? [t] : [];
    });
  }, [content, taxonomy]);

  const categoryOptions: CategoryNavOption[] = useMemo(() => {
    if (!content?.pos.categoryNav.length) {
      return taxonomy
        .filter((t) => t.type === "category")
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((c) => ({ ...c, icon: DEFAULT_CATEGORY_ICON }));
    }
    return content.pos.categoryNav.flatMap((n) => {
      const t = taxonomy.find((x) => x.id === n.taxonomyId);
      return t ? [{ ...t, icon: n.icon }] : [];
    });
  }, [content, taxonomy]);

  // ── Product grid ──────────────────────────────────────────────────────────
  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (p.status !== "active") return false;
      if (p.pre_order || p.sneak_peek) return false;
      if (activeBrand !== "all" && !matchesTaxonomy(p, activeBrand)) return false;
      if (activeCategory !== "all" && !matchesTaxonomy(p, activeCategory)) return false;
      if (q && !p.name.toLowerCase().includes(q) && !(p.sku ?? "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, search, activeBrand, activeCategory]);

  // ── Cart ──────────────────────────────────────────────────────────────────
  const addToCart = (p: DbProduct) => {
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.product.id === p.id);
      if (idx === -1) return p.stock > 0 ? [...prev, { product: p, qty: 1 }] : prev;
      const line = prev[idx];
      if (line.qty >= p.stock) return prev;
      const next = [...prev];
      next[idx] = { ...line, qty: line.qty + 1 };
      return next;
    });
  };

  const incQty = (id: string) =>
    setCart((prev) => prev.map((l) => (l.product.id === id && l.qty < l.product.stock ? { ...l, qty: l.qty + 1 } : l)));

  const decQty = (id: string) =>
    setCart((prev) => prev.flatMap((l) => {
      if (l.product.id !== id) return [l];
      return l.qty <= 1 ? [] : [{ ...l, qty: l.qty - 1 }];
    }));

  const removeItem = (id: string) => setCart((prev) => prev.filter((l) => l.product.id !== id));
  const clearCart = () => setCart([]);

  const subtotal = cart.reduce((s, l) => s + unitPrice(l.product) * l.qty, 0);
  const total = subtotal;
  const cashNum = parseFloat(cash) || 0;
  const change = cashNum - total;
  const canCheckout = cart.length > 0 && cashNum >= total && !checkingOut;

  const checkout = async () => {
    if (!canCheckout) return;
    setCheckingOut(true);
    setCheckoutError("");
    try {
      const items = cart.map((l) => ({
        product_id: l.product.id,
        product: l.product.name,
        qty: l.qty,
        unit_price: unitPrice(l.product),
        subtotal: unitPrice(l.product) * l.qty,
      }));
      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: customerName.trim() || "Walk-in Customer",
          email: "",
          phone: "",
          location: "In-Store",
          status: "completed",
          payment_method: "Cash",
          delivery_method: "Pickup",
          discount: 0,
          down_payment: total,
          estimated_total: total,
          items,
          notes: ["POS sale"],
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to complete sale.");

      setProducts((prev) =>
        prev.map((p) => {
          const line = cart.find((l) => l.product.id === p.id);
          return line ? { ...p, stock: Math.max(0, p.stock - line.qty) } : p;
        })
      );
      const label = json.order_number ? `#${json.order_number}` : "complete";
      setLastSale(label);
      toast.success(`Sale ${label} completed.`);
      setCart([]);
      setCash("");
      setCustomerName("");
      setSheetOpen(false);
      setTimeout(() => setLastSale(null), 6000);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setCheckingOut(false);
    }
  };

  if (loadError) {
    return (
      <>
        <PageHeader title="Point of Sale" />
        <ErrorState title="Failed to load the Point of Sale" onRetry={load} />
      </>
    );
  }

  if (loading) {
    return (
      <>
        <PageHeader title="Point of Sale" />
        <SkeletonRows />
      </>
    );
  }

  // ── Cart pieces (shared by the desktop sidebar and the phone bottom sheet) ──
  const cartLines =
    cart.length === 0 ? (
      <div className="flex flex-col items-center justify-center gap-2 px-3 py-10 text-center">
        <span className="material-symbols-outlined text-[28px] text-accent/40" aria-hidden>shopping_cart</span>
        <p className="text-[14px] text-accent/70">Tap a product to add it to the cart.</p>
      </div>
    ) : (
      <ul className="divide-y divide-line/15">
        {cart.map((l) => {
          const thumb = thumbOf(l.product);
          return (
            <li key={l.product.id} className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-3 py-2.5 sm:px-4">
              <div className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded-md border border-line/20 bg-deep">
                {thumb ? (
                  <Image
                    src={sizedImageUrl(thumb, "small") ?? thumb}
                    alt=""
                    fill
                    sizes="40px"
                    className="object-cover"
                    onError={(e) => {
                      if (e.currentTarget.src !== thumb) e.currentTarget.src = thumb;
                    }}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <span className="material-symbols-outlined text-[16px] text-accent/40" aria-hidden>image</span>
                  </div>
                )}
              </div>
              <div className="min-w-[96px] flex-1">
                <p className="line-clamp-2 text-[13px] font-semibold leading-tight text-fg">{l.product.name}</p>
                <p className="text-[13px] font-bold tabular-nums text-primary">{peso(unitPrice(l.product))}</p>
              </div>
              <div className="ml-auto flex flex-shrink-0 items-center gap-0.5">
                <IconButton variant="outline" icon="remove" label={`Decrease quantity of ${l.product.name}`} onClick={() => decQty(l.product.id)} />
                <span className="w-7 text-center text-[14px] font-medium tabular-nums text-fg" aria-live="polite">{l.qty}</span>
                <IconButton
                  variant="outline"
                  icon="add"
                  label={`Increase quantity of ${l.product.name}`}
                  onClick={() => incQty(l.product.id)}
                  disabled={l.qty >= l.product.stock}
                />
                <IconButton icon="close" label={`Remove ${l.product.name} from cart`} onClick={() => removeItem(l.product.id)} />
              </div>
            </li>
          );
        })}
      </ul>
    );

  const checkoutFields = (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between">
        <span className="text-[13px] font-medium text-accent/80">Total</span>
        <span className="text-[22px] font-semibold tabular-nums text-primary">{peso(total)}</span>
      </div>

      <FormField label="Cash received">
        {(a) => (
          <div className="flex items-center gap-2">
            <input
              {...a}
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={cash}
              onChange={(e) => setCash(e.target.value)}
              placeholder="0.00"
              className={inputClass}
            />
            <Button variant="outline" onClick={() => setCash(total > 0 ? String(total) : "")} disabled={total <= 0}>
              Exact
            </Button>
          </div>
        )}
      </FormField>

      <div className="flex justify-between text-[14px]">
        <span className="text-accent/80">{change < 0 ? "Short by" : "Change"}</span>
        <span className={cx("font-bold tabular-nums", change < 0 ? "text-danger" : "text-success")}>
          {change < 0 ? peso(-change) : peso(change)}
        </span>
      </div>

      {checkoutError && <Alert tone="danger">{checkoutError}</Alert>}
      {lastSale && <Alert tone="success">Sale {lastSale} completed.</Alert>}
    </div>
  );

  const checkoutButton = (
    <Button block onClick={checkout} disabled={!canCheckout} loading={checkingOut} icon="point_of_sale" className="sm:h-11">
      {checkingOut ? "Processing…" : "Checkout"}
    </Button>
  );

  const clearButton =
    cart.length > 0 ? (
      <Button variant="ghost" size="sm" onClick={() => setConfirmClear(true)}>Clear</Button>
    ) : null;

  return (
    <div className="mx-auto max-w-[1600px] pb-4">
      <PageHeader title="Point of Sale" className="!mb-3" />

      <div className="flex items-start gap-4">
        {/* Category side nav — large screens only; smaller screens get the chip row below */}
        <nav aria-label="Categories" className="hidden w-[84px] flex-shrink-0 flex-col gap-1.5 lg:flex">
          <button
            type="button"
            aria-pressed={activeCategory === "all"}
            onClick={() => setActiveCategory("all")}
            className={`${NAV_BTN} ${activeCategory === "all" ? NAV_BTN_ACTIVE : NAV_BTN_INACTIVE}`}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden>apps</span>
            All
          </button>
          {categoryOptions.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={activeCategory === c.id}
              onClick={() => setActiveCategory(c.id)}
              title={c.name}
              className={`${NAV_BTN} ${activeCategory === c.id ? NAV_BTN_ACTIVE : NAV_BTN_INACTIVE}`}
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden>{c.icon}</span>
              <span className="line-clamp-2 break-words">{c.name}</span>
            </button>
          ))}
        </nav>

        {/* Middle: category chips (small screens) / customer / search / brands / grid */}
        <div className="min-w-0 flex-1 space-y-3">
          <div role="group" aria-label="Categories" className="scrollbar-none -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-1 lg:hidden">
            <button type="button" aria-pressed={activeCategory === "all"} onClick={() => setActiveCategory("all")} className={`${CHIP} ${activeCategory === "all" ? CHIP_ACTIVE : CHIP_INACTIVE}`}>
              <span className="material-symbols-outlined text-[16px]" aria-hidden>apps</span>
              All
            </button>
            {categoryOptions.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={activeCategory === c.id}
                onClick={() => setActiveCategory(c.id)}
                className={`${CHIP} ${activeCategory === c.id ? CHIP_ACTIVE : CHIP_INACTIVE}`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden>{c.icon}</span>
                {c.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            <div className="relative min-w-0">
              <label htmlFor="pos-customer" className="sr-only">Customer name (optional)</label>
              <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-accent/50" aria-hidden>person</span>
              <input
                id="pos-customer"
                type="text"
                placeholder="Customer name (optional)…"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className={cx(inputClass, "pl-10")}
              />
            </div>
            <SearchInput value={search} onChange={setSearch} label="Search products" placeholder="Search product by name or SKU…" />
          </div>

          <div role="group" aria-label="Brands" className="scrollbar-none -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-1">
            <button type="button" aria-pressed={activeBrand === "all"} onClick={() => setActiveBrand("all")} className={`${CHIP} ${activeBrand === "all" ? CHIP_ACTIVE : CHIP_INACTIVE}`}>
              All brands
            </button>
            {brandOptions.map((b) => (
              <button key={b.id} type="button" aria-pressed={activeBrand === b.id} onClick={() => setActiveBrand(b.id)} className={`${CHIP} ${activeBrand === b.id ? CHIP_ACTIVE : CHIP_INACTIVE}`}>
                {b.name}
              </button>
            ))}
          </div>

          {filteredProducts.length === 0 ? (
            <EmptyState icon="search_off" title="No products match the current filters" />
          ) : (
            <div className="grid grid-cols-2 gap-2 min-[480px]:grid-cols-3 sm:gap-2.5 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {filteredProducts.map((p) => {
                const line = cart.find((l) => l.product.id === p.id);
                const outOfStock = p.stock <= 0;
                const atLimit = !!line && line.qty >= p.stock;
                const thumb = thumbOf(p);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addToCart(p)}
                    disabled={outOfStock || atLimit}
                    aria-label={`Add ${p.name} to cart, ${peso(unitPrice(p))}${outOfStock ? ", out of stock" : ""}${line ? `, ${line.qty} in cart` : ""}`}
                    className={`ui-focus group relative flex flex-col rounded-lg border bg-panel text-left transition-colors ${
                      line ? "border-primary/60" : "border-line/30 hover:border-line/60"
                    } ${outOfStock || atLimit ? "cursor-not-allowed opacity-50" : "active:bg-fg/[0.05]"}`}
                  >
                    <div className="relative aspect-square w-full overflow-hidden rounded-t-lg border-b border-line/20 bg-deep">
                      {thumb ? (
                        <Image
                          src={sizedImageUrl(thumb, "thumbnail") ?? thumb}
                          alt=""
                          fill
                          sizes="160px"
                          className="object-cover"
                          onError={(e) => {
                            if (e.currentTarget.src !== thumb) e.currentTarget.src = thumb;
                          }}
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <span className="material-symbols-outlined text-[28px] text-accent/40" aria-hidden>image</span>
                        </div>
                      )}
                      {line && (
                        <span className="absolute right-1.5 top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1 text-[12px] font-bold tabular-nums text-white">
                          {line.qty}
                        </span>
                      )}
                      {outOfStock && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/70">
                          <span className="px-1 text-center text-[12px] font-semibold text-white">Out of stock</span>
                        </div>
                      )}
                    </div>
                    <div className="space-y-0.5 p-2">
                      <p className="line-clamp-2 min-h-[2.5em] text-[12px] font-semibold leading-tight text-fg sm:text-[13px]">{p.name}</p>
                      <div className="flex flex-wrap items-baseline gap-x-1.5">
                        <p className="text-[13px] font-bold tabular-nums text-primary sm:text-[14px]">₱{unitPrice(p).toLocaleString()}</p>
                        {activeSalePrice(p) != null && <p className="text-[12px] tabular-nums text-accent/60 line-through">₱{p.price.toLocaleString()}</p>}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Cart sidebar — large screens */}
        <aside
          aria-label="Cart"
          className="sticky top-4 hidden max-h-[calc(100dvh-7rem)] w-[340px] flex-shrink-0 flex-col rounded-lg border border-line/30 bg-panel shadow-sm lg:flex xl:w-[380px]"
        >
          <div className="flex items-center justify-between border-b border-line/30 px-4 py-2">
            <h2 className="ui-card-title flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[18px]" aria-hidden>shopping_cart</span>
              Cart {cart.length > 0 && <span className="text-accent/70">({cart.length})</span>}
            </h2>
            {clearButton}
          </div>
          <div className="min-h-[120px] flex-1 overflow-y-auto">{cartLines}</div>
          <div className="space-y-3 border-t border-line/30 p-4">
            {checkoutFields}
            {checkoutButton}
          </div>
        </aside>
      </div>

      {/* Phones / tablets: sticky cart summary that opens the cart as a bottom sheet */}
      <div
        className={cx(
          "sticky bottom-0 z-20 -mx-4 mt-4 border-t border-line/30 bg-canvas/95 px-4 py-2 backdrop-blur md:-mx-6 md:px-6 lg:hidden",
          "bottom-[calc(3.5rem+env(safe-area-inset-bottom))]"
        )}
      >
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="ui-helper">{cart.length === 0 ? "Cart is empty" : `${cart.length} ${cart.length === 1 ? "item" : "items"}`}</p>
            <p className="text-[18px] font-semibold leading-tight tabular-nums text-primary">{peso(total)}</p>
          </div>
          <Button icon="shopping_cart" onClick={() => setSheetOpen(true)} aria-haspopup="dialog">
            View cart{cart.length > 0 ? ` (${cart.length})` : ""}
          </Button>
        </div>
      </div>

      <Modal
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={cart.length > 0 ? `Cart (${cart.length})` : "Cart"}
        footer={checkoutButton}
      >
        {sheetOpen && (
          <div className="-mx-4 -my-4 sm:-mx-5">
            <div className="flex items-center justify-between px-4 py-2 sm:px-5">
              <span className="ui-helper">{cart.length === 0 ? "No items yet" : "Review items and take payment"}</span>
              {clearButton}
            </div>
            {cartLines}
            <div className="border-t border-line/30 p-4 sm:px-5">{checkoutFields}</div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmClear}
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => { clearCart(); setConfirmClear(false); }}
        title="Clear the cart?"
        description="All items will be removed from the current sale."
        confirmLabel="Clear cart"
        destructive
      />
    </div>
  );
}
