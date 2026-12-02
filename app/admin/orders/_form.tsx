"use client";

import { useEffect, useRef, useState } from "react";
import { effectivePrice } from "@/lib/sale";
import TaxableToggle from "./_taxable-toggle";
import { useRouter } from "next/navigation";
import type { DbProduct, Order, OrderProofImage, OrderStatus } from "@/lib/supabase";
import { LINKABLE_STATUS_BLOCKED, inboundLinks, newItemId, type InboundLink } from "@/lib/sub-orders";
import OrderProofs from "./_proofs";
import SubOrderCard, { newSubOrder, type LinkCandidate, type LinkedRow, type SubOrder } from "./_sub-order";
import type { ActionMenuItem } from "@/components/admin/ui";

// Sub orders are called batches, numbered by position.
const batchName = (n: number) => `Batch ${n + 1}`;
import { ProvinceCityNameFields, matchArea, useAreas, useShippingQuote } from "@/components/AreaFields";
import { POUCH_LABEL } from "@/lib/shipping";
import { withHttps } from "@/lib/url";
import { verifyPayment, verificationNote, type PaymentExtraction } from "@/lib/payment-proof";
import { ActionMenu, Alert, Button, Card, CardHeader, FormField, FormGrid, IconButton, Input, PageHeader, Select, SkeletonRows, StickyActionBar, Textarea, cx, inputClass, useToast } from "@/components/admin/ui";

// /admin/orders keeps its filters here so the form can send you back to them.
export const ORDERS_FILTER_KEY = "admin-orders-filter";
function ordersListHref(): string {
  try {
    const qs = sessionStorage.getItem(ORDERS_FILTER_KEY);
    return qs ? `/admin/orders?${qs}` : "/admin/orders";
  } catch {
    return "/admin/orders";
  }
}

export const DELIVERY_METHODS = ["J&T Express", "LBC", "Shopee Express", "Grab Express", "Lalamove", "Pickup", "Other"];
const JNT = "J&T Express";
const REGION = "Philippines";
export const PAYMENT_METHODS =["GCash", "Maya", "Bank Transfer", "Cash on Delivery", "Cash", "PayPal", "Other"];
export const ALL_STATUSES: OrderStatus[] = ["pending", "pre-order", "hold pre-order", "processing", "confirmed", "shipped", "completed", "cancelled", "refunded"];

// ─── Types ────────────────────────────────────────────────────────────────────

type Customer = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  billing_phone: string;
  billing_address_1: string;
  billing_address_2: string;
  billing_city: string;
  billing_state: string;
  billing_postcode: string;
  billing_region: string;
  shipping_address_1: string;
  shipping_address_2: string;
  shipping_city: string;
  shipping_state: string;
  shipping_postcode: string;
  shipping_region: string;
  shipping_phone: string;
};

type ItemRow = {
  product_id: string;
  product: string;
  qty: string;
  unit_price: string;
  subtotal: string;
  /** Item-level taxable override; null = follow the product. */
  taxable: boolean | null;
  /** Which sub order this item ships in. "" = the main order. */
  sub_order_id: string;
  /** Stable id of this line; other orders' batches link to the item by it. */
  item_id: string;
};

/** A linked item with what the batch needs to quote it. */
type LinkedDetail = LinkedRow & { product_id: string; unit_price: number };

type FormState = {
  customer_id: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  facebook: string;
  status: OrderStatus;
  order_date: string;
  payment_date: string;
  delivery_method: string;
  payment_method: string;
  shipping_fee: string;
  tracking_number: string;
  official_receipt: string;
  discount: string;
  down_payment: string;
  billing_address_1: string;
  billing_address_2: string;
  billing_city: string;
  billing_state: string;
  billing_postcode: string;
  billing_region: string;
  billing_phone: string;
  shipping_address_1: string;
  shipping_address_2: string;
  shipping_city: string;
  shipping_state: string;
  shipping_postcode: string;
  shipping_region: string;
  shipping_phone: string;
  items: ItemRow[];
  notes: string[];
};

const EMPTY_ITEM: ItemRow = { product_id: "", product: "", qty: "1", unit_price: "", subtotal: "", taxable: null, sub_order_id: "", item_id: "" };

// Returns current time in Asia/Manila as a datetime-local string (YYYY-MM-DDTHH:mm)
export function nowPH(): string {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 16);
}

// Converts a UTC ISO string to a datetime-local string in PH time
export function toPHLocal(iso: string): string {
  return new Date(new Date(iso).getTime() + 8 * 3600 * 1000).toISOString().slice(0, 16);
}

// Converts a datetime-local string (PH time) to a UTC ISO string
export function fromPHLocal(local: string): string {
  return new Date(local + ":00+08:00").toISOString();
}

const INITIAL_DATE = nowPH();

const EMPTY_FORM: FormState = {
  customer_id: "", name: "", email: "", phone: "", location: "", facebook: "",
  status: "pending", order_date: INITIAL_DATE, payment_date: INITIAL_DATE,
  delivery_method: JNT, payment_method: "", shipping_fee: "", tracking_number: "",
  official_receipt: "", discount: "", down_payment: "",
  billing_address_1: "", billing_address_2: "", billing_city: "", billing_state: "",
  billing_postcode: "", billing_region: "Philippines", billing_phone: "",
  shipping_address_1: "", shipping_address_2: "", shipping_city: "", shipping_state: "",
  shipping_postcode: "", shipping_region: "Philippines", shipping_phone: "",
  items: [{ ...EMPTY_ITEM }],
  notes: [],
};


// Kept for any importer of the old page-local constants; they now map onto the shared kit styles.
export const INPUT = inputClass;
export const SELECT = cx(inputClass, "pr-8");
export const LABEL = "ui-label mb-1.5 block";

// ─── Customer Search Combobox ─────────────────────────────────────────────────

function CustomerSearch({
  customers,
  selectedId,
  onSelect,
  inputId,
}: {
  customers: Customer[];
  selectedId: string;
  onSelect: (c: Customer | null) => void;
  inputId: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const selected = customers.find((c) => c.id === selectedId) ?? null;

  const filtered = query.trim()
    ? customers.filter((c) => {
        const q = query.toLowerCase();
        return (
          `${c.first_name} ${c.last_name}`.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q)
        );
      })
    : customers;

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSelect = (c: Customer) => {
    onSelect(c);
    setQuery("");
    setOpen(false);
  };

  const handleClear = () => {
    onSelect(null);
    setQuery("");
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative" onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
      {selected ? (
        <div className="flex min-h-11 items-center justify-between gap-2 rounded-md border border-primary/40 bg-fg/[0.04] py-1 pl-3 pr-1">
          <div className="flex min-w-0 items-center gap-2">
            <span className="material-symbols-outlined flex-shrink-0 text-[18px] text-primary" aria-hidden>person</span>
            <div className="min-w-0">
              <p className="truncate text-[14px] text-fg">{selected.first_name} {selected.last_name}</p>
              <p className="truncate text-[12px] text-accent/70">{selected.email}</p>
            </div>
          </div>
          <IconButton icon="close" label="Clear selected customer" onClick={handleClear} />
        </div>
      ) : (
        <div className="relative">
          <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-accent/50" aria-hidden>search</span>
          <input
            id={inputId}
            type="text"
            placeholder="Search by name or email…"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            className={cx(inputClass, "pl-10")}
          />
        </div>
      )}

      {open && !selected && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-60 overflow-y-auto rounded-lg border border-line/40 bg-panel shadow-xl">
          {filtered.length === 0 ? (
            <div className="px-4 py-5 text-center text-[13px] text-accent/60">No customers found.</div>
          ) : (
            filtered.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => handleSelect(c)}
                className="ui-focus flex min-h-12 w-full items-center justify-between gap-3 border-b border-line/20 px-4 py-2 text-left transition-colors hover:bg-fg/[0.08]"
              >
                <div className="min-w-0">
                  <p className="truncate text-[14px] text-fg">{c.first_name} {c.last_name}</p>
                  <p className="truncate text-[12px] text-accent/70">{c.email}</p>
                </div>
                {c.billing_city && <span className="flex-shrink-0 text-[12px] text-accent/60">{c.billing_city}</span>}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

// ─── Address Section ──────────────────────────────────────────────────────────

function AddressSection({
  prefix,
  label,
  form,
  set$,
  extra,
}: {
  prefix: "billing" | "shipping";
  label: string;
  form: FormState;
  set$: (key: keyof FormState, value: string) => void;
  extra?: React.ReactNode;
}) {
  const f = (field: string) => `${prefix}_${field}` as keyof FormState;
  return (
    <Card>
      <CardHeader title={label} actions={extra} />
      <div className="space-y-4">
        <Input
          label="Address line 1"
          value={String(form[f("address_1")])}
          onChange={(e) => set$(f("address_1"), e.target.value)}
          placeholder="Street address"
        />
        <Input
          label="Address line 2"
          value={String(form[f("address_2")])}
          onChange={(e) => set$(f("address_2"), e.target.value)}
          placeholder="Apt, unit, floor (optional)"
        />
        <FormGrid>
          <ProvinceCityNameFields
            prefix={prefix}
            state={String(form[f("state")])}
            city={String(form[f("city")])}
            onChange={({ state, city }) => { set$(f("state"), state); set$(f("city"), city); }}
            inputClass={() => inputClass}
            labelClass="ui-label mb-1.5 block"
          />
        </FormGrid>
        <FormGrid>
          <Input
            label="Postcode / ZIP"
            value={String(form[f("postcode")])}
            onChange={(e) => set$(f("postcode"), e.target.value)}
            placeholder="0000"
          />
          <Input label="Region" value={REGION} readOnly disabled />
        </FormGrid>
        <Input
          label="Phone"
          type="tel"
          value={String(form[f("phone")])}
          onChange={(e) => set$(f("phone"), e.target.value)}
          placeholder="+63 9XX XXX XXXX"
        />
      </div>
    </Card>
  );
}

// ─── Product Combobox ────────────────────────────────────────────────────────

export function ProductCombobox({
  value,
  onChange,
  products,
  fallbackLabel = "",
  label = "Product",
}: {
  value: string;
  onChange: (id: string) => void;
  products: DbProduct[];
  /** Shown when `value` isn't in `products` (e.g. legacy items without a product_id). */
  fallbackLabel?: string;
  label?: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const selected = products.find((p) => p.id === value);
  const filtered = query.trim()
    ? products.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))
    : products;

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className="relative" onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
      <FormField label={label}>
        {(a) => (
          <input
            {...a}
            type="text"
            value={open ? query : (selected?.name ?? fallbackLabel)}
            placeholder="Search product…"
            onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
            onFocus={() => { setQuery(""); setOpen(true); }}
            className={inputClass}
          />
        )}
      </FormField>
      {open && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-60 overflow-y-auto rounded-lg border border-line/40 bg-panel shadow-xl">
          {filtered.length === 0 ? (
            <div className="px-3 py-4 text-center text-[13px] text-accent/60">No products found.</div>
          ) : (
            filtered.map((p) => (
              <button
                key={p.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { onChange(p.id); setQuery(""); setOpen(false); }}
                className={cx(
                  "ui-focus flex min-h-11 w-full items-center justify-between gap-2 border-b border-line/10 px-3 py-2 text-left transition-colors",
                  p.id === value ? "bg-primary/10 text-primary" : "text-fg hover:bg-fg/[0.06]"
                )}
              >
                <span className="truncate text-[14px]">{p.name}</span>
                <span className="flex-shrink-0 text-[13px] tabular-nums text-accent/70">₱{effectivePrice(p).toLocaleString()}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

// ─── Main Form ────────────────────────────────────────────────────────────────

export default function OrderForm({ orderId }: { orderId?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [nameError, setNameError] = useState("");
  const [products, setProducts] = useState<DbProduct[]>([]);
  const productTaxable = (id: string) => products.find((p) => p.id === id)?.taxable ?? false;
  const setItemTaxable = (i: number, taxable: boolean | null) =>
    setForm((f) => ({ ...f, items: f.items.map((it, idx) => (idx === i ? { ...it, taxable } : it)) }));
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [loading, setLoading] = useState(!!orderId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [proofs, setProofs] = useState<OrderProofImage[]>([]);
  // Only send proof_images once the column exists, so saving keeps working before the migration.
  const [hasProofColumn, setHasProofColumn] = useState(false);
  const [shippingCopied, setShippingCopied] = useState(false);
  // Sub orders: groups of items that ship separately, each with its own delivery fee.
  const [subOrders, setSubOrders] = useState<SubOrder[]>([]);
  // Only send sub_orders once the column exists, so saving keeps working before the migration.
  const [hasSubColumn, setHasSubColumn] = useState(false);
  // The customer's OTHER orders: their items can be linked into a batch, and their batches may carry this order's items.
  const [linkOrders, setLinkOrders] = useState<Order[]>([]);
  const [linksLoaded, setLinksLoaded] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dropGroup, setDropGroup] = useState<string | null>(null);
  const [splitIdx, setSplitIdx] = useState<number | null>(null);
  const [splitQty, setSplitQty] = useState("1");
  // While linked, the payment date follows the order date and is saved as null
  // ("not set"), which BIR/analytics resolve to the order date. Editing the
  // payment date unlinks it and saves the chosen value.
  const [paymentLinked, setPaymentLinked] = useState(true);
  // Whether a new J&T quote may overwrite the shipping fee. Off while an
  // existing order's saved fee is untouched; any edit turns it on.
  const [feeAuto, setFeeAuto] = useState(!orderId);
  // Read after mount: sessionStorage isn't available during server render.
  const [listHref, setListHref] = useState("/admin/orders");
  useEffect(() => setListHref(ordersListHref()), []);

  useEffect(() => {
    fetch("/api/admin/products").then((r) => r.json()).then(setProducts);
    fetch("/api/admin/customers").then((r) => r.json()).then(setCustomers);

    if (orderId) {
      fetch(`/api/admin/orders/${orderId}`)
        .then((r) => r.json())
        .then((order) => {
          setPaymentLinked(!order.payment_date);
          setFeeAuto(order.shipping_fee == null);
          // With sub orders, shipping_fee on the order is the sum of every delivery fee and
          // the main order's own fee is kept in sub_orders under the id "main".
          type SavedSub = { id: string; name?: string; delivery_method?: string | null; shipping_fee?: number | null; tracking_number?: string | null; status?: string | null; linked_items?: { order_id: string; item_id: string; qty: number }[] };
          const saved: SavedSub[] = Array.isArray(order.sub_orders) ? order.sub_orders : [];
          const extra = saved.filter((x) => x.id !== "main");
          const mainSaved = saved.find((x) => x.id === "main");
          const savedMainFee = extra.length > 0 && mainSaved ? mainSaved.shipping_fee : order.shipping_fee;
          setSubOrders(extra.map((x, n) => ({
            id: x.id,
            name: batchName(n),
            delivery_method: x.delivery_method ?? "",
            shipping_fee: x.shipping_fee != null ? String(x.shipping_fee) : "",
            tracking_number: x.tracking_number ?? "",
            status: x.status || order.status || "pending",
            linked: Array.isArray(x.linked_items) ? x.linked_items : [],
          })));
          setHasSubColumn("sub_orders" in order);
          setForm({
            customer_id: order.customer_id ?? "",
            name: order.name ?? "",
            email: order.email ?? "",
            phone: order.phone ?? "",
            location: order.location ?? "",
            facebook: order.facebook ?? "",
            status: order.status ?? "pending",
            order_date: order.created_at ? toPHLocal(order.created_at) : nowPH(),
            payment_date: order.payment_date
              ? toPHLocal(order.payment_date)
              : order.created_at ? toPHLocal(order.created_at) : nowPH(),
            delivery_method: order.delivery_method ?? "",
            payment_method: order.payment_method ?? "",
            shipping_fee: savedMainFee != null ? String(savedMainFee) : "",
            tracking_number: order.tracking_number ?? "",
            official_receipt: order.official_receipt ?? "",
            discount: order.discount ? String(order.discount) : "",
            down_payment: order.down_payment ? String(order.down_payment) : "",
            billing_address_1: order.billing_address_1 ?? "",
            billing_address_2: order.billing_address_2 ?? "",
            billing_city: order.billing_city ?? "",
            billing_state: order.billing_state ?? "",
            billing_postcode: order.billing_postcode ?? "",
            billing_region: REGION,
            billing_phone: order.billing_phone ?? "",
            shipping_address_1: order.shipping_address_1 ?? "",
            shipping_address_2: order.shipping_address_2 ?? "",
            shipping_city: order.shipping_city ?? "",
            shipping_state: order.shipping_state ?? "",
            shipping_postcode: order.shipping_postcode ?? "",
            shipping_region: REGION,
            shipping_phone: order.shipping_phone ?? "",
            items: (order.items ?? []).map((it: Record<string, unknown>) => ({
              product_id: String(it.product_id ?? ""),
              product: String(it.product ?? ""),
              qty: String(it.qty ?? 1),
              unit_price: String(it.unit_price ?? 0),
              subtotal: String(it.subtotal ?? 0),
              taxable: typeof it.taxable === "boolean" ? it.taxable : null,
              sub_order_id: extra.some((x) => x.id === it.sub_order_id) ? String(it.sub_order_id) : "",
              item_id: String(it.item_id || newItemId()),
            })),
            notes: Array.isArray(order.notes) ? order.notes : [],
          });
          setProofs(Array.isArray(order.proof_images) ? order.proof_images : []);
          setHasProofColumn("proof_images" in order);
          setLoading(false);
        });
    }
  }, [orderId]);

  // Load the customer's other orders once the order itself is ready.
  useEffect(() => {
    if (loading) return;
    if (!form.customer_id) {
      setLinkOrders([]);
      setLinksLoaded(true);
      return;
    }
    let stale = false;
    setLinksLoaded(false);
    fetch("/api/admin/orders/linkable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customer_id: form.customer_id, exclude: orderId ?? "" }),
    })
      .then((r) => r.json())
      .then((d) => { if (!stale) setLinkOrders(Array.isArray(d.orders) ? d.orders : []); })
      .catch(() => { if (!stale) setLinkOrders([]); })
      .finally(() => { if (!stale) setLinksLoaded(true); });
    return () => { stale = true; };
  }, [loading, form.customer_id, orderId]);

  const set$ = (key: keyof FormState, value: string) => {
    setFeeAuto(true);
    setForm((f) => ({ ...f, [key]: value }));
  };

  const setOrderDate = (value: string) =>
    setForm((f) => ({ ...f, order_date: value, ...(paymentLinked ? { payment_date: value } : {}) }));

  const setPaymentDate = (value: string) => {
    setPaymentLinked(false);
    set$("payment_date", value);
  };

  const handleCustomerSelect = (c: Customer | null) => {
    setFeeAuto(true);
    if (!c) {
      setForm((f) => ({ ...f, customer_id: "" }));
      return;
    }
    const location = [c.billing_city, c.billing_state].filter(Boolean).join(", ");
    setForm((f) => ({
      ...f,
      customer_id: c.id,
      name: [c.first_name, c.last_name].filter(Boolean).join(" "),
      email: c.email,
      phone: c.billing_phone,
      location,
      billing_address_1: c.billing_address_1,
      billing_address_2: c.billing_address_2,
      billing_city: c.billing_city,
      billing_state: c.billing_state,
      billing_postcode: c.billing_postcode,
      billing_region: REGION,
      billing_phone: c.billing_phone,
      shipping_address_1: c.shipping_address_1,
      shipping_address_2: c.shipping_address_2,
      shipping_city: c.shipping_city,
      shipping_state: c.shipping_state,
      shipping_postcode: c.shipping_postcode,
      shipping_region: REGION,
      shipping_phone: c.shipping_phone,
    }));
  };

  const copyBillingToShipping = () => {
    setFeeAuto(true);
    setForm((f) => ({
      ...f,
      shipping_address_1: f.billing_address_1,
      shipping_address_2: f.billing_address_2,
      shipping_city: f.billing_city,
      shipping_state: f.billing_state,
      shipping_postcode: f.billing_postcode,
      shipping_region: REGION,
      shipping_phone: f.billing_phone,
    }));
  };

  const copyShippingAddress = () => {
    const text = [form.shipping_address_1, form.shipping_address_2, form.shipping_city, form.shipping_state]
      .filter(Boolean)
      .join(", ");
    navigator.clipboard.writeText(text).then(() => toast.success("Shipping address copied."), () => toast.error("Couldn't copy to the clipboard."));
    setShippingCopied(true);
    setTimeout(() => setShippingCopied(false), 1500);
  };

  const setItem = (i: number, key: keyof ItemRow, value: string) => {
    setFeeAuto(true);
    setForm((f) => {
      const items = [...f.items];
      const updated = { ...items[i], [key]: value };
      if (key === "qty" || key === "unit_price") {
        const qty = parseFloat(key === "qty" ? value : updated.qty) || 0;
        const price = parseFloat(key === "unit_price" ? value : updated.unit_price) || 0;
        if (qty > 0 && price > 0) updated.subtotal = String(qty * price);
      }
      items[i] = updated;
      return { ...f, items };
    });
  };

  const selectProduct = (i: number, productId: string) => {
    const p = products.find((x) => x.id === productId);
    setFeeAuto(true);
    setForm((f) => {
      const items = [...f.items];
      const qty = parseFloat(items[i].qty) || 1;
      const price = p ? effectivePrice(p) : 0;
      items[i] = {
        product_id: productId,
        product: p?.name ?? "",
        qty: String(qty),
        unit_price: String(price),
        subtotal: String(qty * price),
        taxable: null,
        sub_order_id: items[i].sub_order_id,
        item_id: items[i].item_id,
      };
      return { ...f, items };
    });
  };

  const addItem = (groupId = "") =>
    setForm((f) => ({ ...f, items: [...f.items, { ...EMPTY_ITEM, sub_order_id: groupId, item_id: newItemId() }] }));
  const removeItem = (i: number) => {
    setFeeAuto(true);
    setForm((f) => ({ ...f, items: f.items.filter((_, idx) => idx !== i) }));
  };

  const moveItem = (i: number, groupId: string) => {
    setFeeAuto(true);
    setForm((f) => ({ ...f, items: f.items.map((it, idx) => (idx === i ? { ...it, sub_order_id: groupId } : it)) }));
  };

  // Moves part of a line into a new line right below it, so a partial quantity can go to another group.
  const splitItem = (i: number, n: number) => {
    setForm((f) => {
      const it = f.items[i];
      const qty = parseInt(it.qty) || 0;
      if (!Number.isInteger(n) || n <= 0 || n >= qty) return f;
      const unit = parseFloat(it.unit_price) || 0;
      const sub = parseFloat(it.subtotal) || 0;
      const moved = unit > 0 ? unit * n : sub * (n / qty);
      const kept = unit > 0 ? unit * (qty - n) : sub - moved;
      const items = [...f.items];
      items[i] = { ...it, qty: String(qty - n), subtotal: String(kept) };
      items.splice(i + 1, 0, { ...it, qty: String(n), subtotal: String(moved), item_id: newItemId() });
      return { ...f, items };
    });
    setSplitIdx(null);
  };

  const addSubOrder = () => {
    setFeeAuto(true);
    setSubOrders((s) => [...s, newSubOrder(s.length + 1, form.delivery_method || JNT, form.status)]);
  };
  const removeSubOrder = (id: string) => {
    setSubOrders((s) => s.filter((x) => x.id !== id));
    setForm((f) => ({ ...f, items: f.items.map((it) => (it.sub_order_id === id ? { ...it, sub_order_id: "" } : it)) }));
  };
  const patchSubOrder = (id: string, patch: Partial<SubOrder>) =>
    setSubOrders((s) => s.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  // Items of the customer's other orders that ride in a batch.
  const linkKey = (l: { order_id: string; item_id: string }) => `${l.order_id}:${l.item_id}`;
  const addLink = (subId: string, c: LinkCandidate, qty: number) => {
    setFeeAuto(true);
    setSubOrders((list) =>
      list.map((x) => {
        if (x.id !== subId) return x;
        const has = x.linked.some((l) => linkKey(l) === c.key);
        return {
          ...x,
          linked: has
            ? x.linked.map((l) => (linkKey(l) === c.key ? { ...l, qty: l.qty + qty } : l))
            : [...x.linked, { order_id: c.order_id, item_id: c.item_id, qty }],
        };
      })
    );
  };
  const setLinkQty = (subId: string, key: string, qty: number) => {
    setFeeAuto(true);
    setSubOrders((list) => list.map((x) => (x.id === subId ? { ...x, linked: x.linked.map((l) => (linkKey(l) === key ? { ...l, qty } : l)) } : x)));
  };
  const removeLink = (subId: string, key: string) => {
    setFeeAuto(true);
    setSubOrders((list) => list.map((x) => (x.id === subId ? { ...x, linked: x.linked.filter((l) => linkKey(l) !== key) } : x)));
  };

  const allowDrop = (e: React.DragEvent, groupId: string) => {
    if (dragIdx === null) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDropGroup(groupId);
  };
  const dropOn = (e: React.DragEvent, groupId: string) => {
    e.preventDefault();
    if (dragIdx !== null) moveItem(dragIdx, groupId);
    setDragIdx(null);
    setDropGroup(null);
  };

  const itemsSubtotal = form.items.reduce((s, it) => s + (parseFloat(it.subtotal) || 0), 0);
  const discountAmt = parseFloat(form.discount) || 0;
  const total = Math.max(0, itemsSubtotal - discountAmt);

  // Delivery: the main order plus each sub order has its own fee. null = still TBA.
  const groupItems = (id: string) => form.items.map((it, i) => ({ it, i })).filter((x) => x.it.sub_order_id === id);
  const groupSubtotal = (id: string) => groupItems(id).reduce((s, x) => s + (parseFloat(x.it.subtotal) || 0), 0);
  const feeOf = (method: string, fee: string): number | null =>
    method === "Pickup" ? 0 : fee.trim() === "" ? null : Number(fee) || 0;
  const mainSubtotal = groupSubtotal("");
  const mainFee = feeOf(form.delivery_method, form.shipping_fee);
  const deliveryLines = [
    { key: "main", label: subOrders.length > 0 ? "Delivery · Main order" : "Delivery fee", fee: mainFee },
    ...subOrders.map((s, n) => ({ key: s.id, label: `Delivery · ${batchName(n)}`, fee: feeOf(s.delivery_method, s.shipping_fee) })),
  ];
  const deliveryTotal = deliveryLines.reduce((s, l) => s + (l.fee ?? 0), 0);
  const deliveryPending = deliveryLines.some((l) => l.fee == null);
  const grandTotal = total + deliveryTotal;

  // ── Links to the customer's other orders
  const linkOrdersById = new Map(linkOrders.map((o) => [o.id, o]));
  // Units already in a batch of some other order…
  const usedByOthers = new Map<string, number>();
  for (const o of linkOrders) {
    for (const sb of o.sub_orders ?? []) {
      for (const l of sb.linked_items ?? []) usedByOthers.set(linkKey(l), (usedByOthers.get(linkKey(l)) ?? 0) + l.qty);
    }
  }
  // …and in this order's batches (as currently edited).
  const usedHere = new Map<string, number>();
  for (const sb of subOrders) for (const l of sb.linked) usedHere.set(linkKey(l), (usedHere.get(linkKey(l)) ?? 0) + l.qty);
  const availableOf = (orderId: string, itemId: string) => {
    const it = linkOrdersById.get(orderId)?.items.find((x) => x.item_id === itemId);
    const k = `${orderId}:${itemId}`;
    return it ? (Number(it.qty) || 0) - (usedByOthers.get(k) ?? 0) - (usedHere.get(k) ?? 0) : 0;
  };
  const candidates: LinkCandidate[] = linkOrders
    .filter((o) => !LINKABLE_STATUS_BLOCKED.has(o.status))
    .flatMap((o) =>
      o.items
        .filter((it) => it.item_id)
        .map((it) => ({
          key: `${o.id}:${it.item_id}`,
          order_id: o.id,
          item_id: it.item_id as string,
          order_number: o.order_number,
          product: it.product,
          available: availableOf(o.id, it.item_id as string),
        }))
    )
    .filter((c) => c.available > 0);
  const linkedDetail = (sb: SubOrder): LinkedDetail[] =>
    sb.linked.map((l) => {
      const o = linkOrdersById.get(l.order_id);
      const it = o?.items.find((x) => x.item_id === l.item_id);
      return {
        key: linkKey(l),
        order_id: l.order_id,
        item_id: l.item_id,
        order_number: o?.order_number ?? null,
        product: it?.product ?? "",
        product_id: it?.product_id ?? "",
        unit_price: it?.unit_price ?? 0,
        qty: l.qty,
        max: availableOf(l.order_id, l.item_id) + l.qty,
        missing: linksLoaded && !it,
      };
    });
  // This order's items that another order's batch carries, and how many.
  const inbound = orderId ? inboundLinks({ id: orderId }, linkOrders) : new Map<string, InboundLink[]>();
  const inboundQty = (itemId: string) => (inbound.get(itemId) ?? []).reduce((n, l) => n + l.qty, 0);
  // Units of an item that actually ship in THIS order's own delivery.
  const shipQty = (it: ItemRow) => Math.max(0, (parseFloat(it.qty) || 0) - inboundQty(it.item_id));

  // J&T quote for the shipping address, same endpoint as checkout. The ids are
  // worked out from the province/city names the order stores.
  const shipProvinces = useAreas(undefined);
  const shipProvinceId = matchArea(shipProvinces.areas, form.shipping_state)?.id ?? "";
  const shipCities = useAreas(shipProvinceId || null);
  const shipCityId = matchArea(shipCities.areas, form.shipping_city)?.id ?? "";
  const shippingQuote = useShippingQuote({
    enabled: form.delivery_method === JNT,
    provinceId: shipProvinceId,
    cityId: shipCityId,
    // Only the items that stay in the main order; sub orders get their own rate.
    items: form.items
      .filter((it) => it.sub_order_id === "" && it.product_id && shipQty(it) > 0)
      .map((it) => ({ product_id: it.product_id, qty: shipQty(it) })),
    goodsValue: Math.max(0, mainSubtotal - discountAmt),
  });
  useEffect(() => {
    const q = shippingQuote.quote;
    if (feeAuto && q) setForm((f) => ({ ...f, shipping_fee: String(q.fee) }));
    // Only a new quote fills the fee; flipping feeAuto alone doesn't.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shippingQuote.quote]);

  // Same note /checkout and /pre-order add when a proof of payment comes in.
  // The screenshot may be for the full amount, the down payment or the
  // remaining balance, so it's checked against whichever one it matches.
  const addPaymentNote = (extraction: PaymentExtraction | null, duplicate: boolean) => {
    const full = total + deliveryTotal;
    const dp = parseFloat(form.down_payment) || 0;
    const candidates = [full, ...(dp > 0 && dp < full ? [dp, full - dp] : [])];
    const expected =
      candidates.find((c) => extraction?.amounts.some((a) => Math.abs(a - c) < 0.01)) ?? (dp > 0 ? full - dp : full);
    const note = verificationNote(verifyPayment(extraction, expected, duplicate));
    setForm((f) => ({ ...f, notes: [...f.notes, note] }));
  };

  const save = async () => {
    if (!form.name.trim()) {
      setNameError("Name is required.");
      setError("Please fix the highlighted field before saving.");
      return;
    }
    const emptyAt = subOrders.findIndex((x) => x.linked.length === 0 && !form.items.some((it) => it.sub_order_id === x.id));
    if (emptyAt >= 0) {
      setError(`${batchName(emptyAt)} has no items. Move items into it or remove it before saving.`);
      return;
    }
    setNameError("");
    setSaving(true);
    setError("");
    try {
      const payload = {
        customer_id: form.customer_id || null,
        name: form.name, email: form.email, phone: form.phone, location: form.location,
        facebook: withHttps(form.facebook),
        status: form.status,
        created_at: form.order_date ? fromPHLocal(form.order_date) : undefined,
        payment_date: !paymentLinked && form.payment_date ? fromPHLocal(form.payment_date) : null,
        delivery_method: form.delivery_method || null,
        payment_method: form.payment_method || null,
        // With sub orders this is the sum of every delivery fee (the main order's own fee is kept in sub_orders).
        shipping_fee: subOrders.length > 0
          ? (deliveryLines.some((l) => l.fee != null) ? deliveryTotal : null)
          : form.delivery_method === "Pickup" || !form.shipping_fee ? null : Number(form.shipping_fee),
        tracking_number: form.tracking_number || null,
        official_receipt: form.official_receipt || null,
        discount: discountAmt,
        down_payment: Number(form.down_payment) || 0,
        estimated_total: total,
        billing_address_1: form.billing_address_1,
        billing_address_2: form.billing_address_2,
        billing_city: form.billing_city,
        billing_state: form.billing_state,
        billing_postcode: form.billing_postcode,
        billing_region: REGION,
        billing_phone: form.billing_phone,
        shipping_address_1: form.shipping_address_1,
        shipping_address_2: form.shipping_address_2,
        shipping_city: form.shipping_city,
        shipping_state: form.shipping_state,
        shipping_postcode: form.shipping_postcode,
        shipping_region: REGION,
        shipping_phone: form.shipping_phone,
        items: form.items.map((it) => ({
          product_id: it.product_id || null,
          product: it.product,
          qty: parseInt(it.qty) || 1,
          unit_price: parseFloat(it.unit_price) || 0,
          subtotal: parseFloat(it.subtotal) || 0,
          ...(it.taxable !== null ? { taxable: it.taxable } : {}),
          ...(it.sub_order_id ? { sub_order_id: it.sub_order_id } : {}),
          item_id: it.item_id || newItemId(),
        })),
        ...(subOrders.length > 0 || hasSubColumn
          ? {
              sub_orders: subOrders.length > 0
                ? [
                    { id: "main", name: "Main order", delivery_method: form.delivery_method || null, shipping_fee: mainFee },
                    ...subOrders.map((x, n) => ({
                      id: x.id,
                      name: batchName(n),
                      delivery_method: x.delivery_method || null,
                      shipping_fee: feeOf(x.delivery_method, x.shipping_fee),
                      tracking_number: x.delivery_method === "Pickup" ? null : x.tracking_number.trim() || null,
                      status: x.status,
                      linked_items: x.linked,
                    })),
                  ]
                : [],
            }
          : {}),
        notes: form.notes.length > 0 ? form.notes : null,
        ...(orderId && (hasProofColumn || proofs.length > 0) ? { proof_images: proofs } : {}),
      };
      const res = await fetch(
        orderId ? `/api/admin/orders/${orderId}` : "/api/admin/orders",
        { method: orderId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to save order.");
      toast.success(orderId ? "Order saved." : "Order created.");
      router.push(ordersListHref());
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };



  if (loading) {
    return (
      <SkeletonRows />
    );
  }

  const statusLabel = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  // One item as a single line: product, qty, unit price, subtotal, taxable and a "⋯" menu (Move to / Remove).
  // With sub orders the row can also be dragged by its handle onto another batch.
  const renderItem = (item: ItemRow, i: number) => {
    const qtyNum = parseInt(item.qty) || 0;
    const hasSubs = subOrders.length > 0;
    const targets = [{ id: "", label: "Main order" }, ...subOrders.map((x, n) => ({ id: x.id, label: batchName(n) }))];
    const menu: ActionMenuItem[] = [
      ...(hasSubs
        ? targets
            .filter((t) => t.id !== item.sub_order_id)
            .map((t) => ({ label: `Move to ${t.label}`, icon: "drive_file_move", onClick: () => moveItem(i, t.id) }))
        : []),
      ...(hasSubs && qtyNum > 1
        ? [{ label: "Split quantity", icon: "call_split", onClick: () => { setSplitIdx(i); setSplitQty("1"); } }]
        : []),
      { label: "Remove", icon: "delete", destructive: true, onClick: () => removeItem(i), disabled: form.items.length === 1 },
    ];
    return (
      <div
        key={i}
        className={cx("relative rounded-lg border border-line/30 bg-canvas p-3", dragIdx === i && "opacity-50")}
        style={{ zIndex: form.items.length - i }}
      >
        <div className="flex items-start gap-2">
          {hasSubs && (
            <span
              draggable
              onDragStart={(e) => {
                setDragIdx(i);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", String(i));
              }}
              onDragEnd={() => { setDragIdx(null); setDropGroup(null); }}
              title="Drag to another batch"
              aria-hidden
              className="mt-6 flex h-9 w-6 shrink-0 cursor-grab items-center justify-center rounded text-accent/50 hover:bg-fg/[0.06] hover:text-fg active:cursor-grabbing"
            >
              <span className="material-symbols-outlined text-[20px]">drag_indicator</span>
            </span>
          )}
          <div className="grid min-w-0 flex-1 grid-cols-2 items-end gap-3 md:grid-cols-[minmax(0,1fr)_5rem_7rem_6.5rem_auto]">
            <div className="col-span-2 md:col-span-1">
              <ProductCombobox value={item.product_id} onChange={(id) => selectProduct(i, id)} products={products} fallbackLabel={item.product} />
            </div>
            <Input label="Qty" value={item.qty} onChange={(e) => setItem(i, "qty", e.target.value)} type="number" min="1" className="text-center" />
            <Input label="Unit price (₱)" value={item.unit_price} onChange={(e) => setItem(i, "unit_price", e.target.value)} type="number" min="0" placeholder="0" />
            <div>
              <p className="ui-label mb-1.5">Subtotal</p>
              <p className="flex h-9 items-center text-[14px] font-bold tabular-nums text-primary">₱{(parseFloat(item.subtotal) || 0).toLocaleString()}</p>
            </div>
            <TaxableToggle compact value={item.taxable} productDefault={productTaxable(item.product_id)} onChange={(v) => setItemTaxable(i, v)} className="col-span-2 md:col-span-1" />
          </div>
          <div className="shrink-0 self-start">
            <ActionMenu label={`More actions for item ${i + 1}`} items={menu} />
          </div>
        </div>
        {(inbound.get(item.item_id) ?? []).map((l, k) => (
          <p key={k} className="mt-2 flex flex-wrap items-center gap-x-1.5 text-[12px] text-info">
            <span className="material-symbols-outlined text-[14px]" aria-hidden>link</span>
            {l.qty} of {qtyNum} ship with{" "}
            <a href={`/admin/orders/${l.owner_id}`} className="underline underline-offset-2">
              Order {l.owner_number != null ? `#${l.owner_number}` : ""}
            </a>
            · {l.batch_label}
            {l.delivery_method ? ` · ${l.delivery_method}` : ""}
            {l.tracking_number ? ` · Tracking ${l.tracking_number}` : ""}
          </p>
        ))}
        {splitIdx === i && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-accent/70">
            Move
            <input
              type="number"
              min={1}
              max={qtyNum - 1}
              value={splitQty}
              onChange={(e) => setSplitQty(e.target.value)}
              aria-label="Quantity to split off"
              className={cx(inputClass, "h-9 w-20 text-center")}
            />
            of {qtyNum} into a new line, which you can then move to another batch
            <Button size="sm" onClick={() => splitItem(i, parseInt(splitQty))}>Split</Button>
            <Button size="sm" variant="ghost" onClick={() => setSplitIdx(null)}>Cancel</Button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title={orderId ? "Edit order" : "New order"}
        back={{ href: listHref, label: "Back to orders" }}
      />

      {error && <Alert tone="danger">{error}</Alert>}

      {/* Customer selector */}
      <Card>
        <CardHeader title="Customer" />
        <div className="space-y-4">
          <div>
            <label htmlFor="order-customer" className="ui-label mb-1.5 block">Select customer</label>
            <CustomerSearch
              inputId="order-customer"
              customers={customers}
              selectedId={form.customer_id}
              onSelect={handleCustomerSelect}
            />
            <p className="ui-helper mt-1.5">Selecting a customer will auto-fill contact and address fields.</p>
          </div>

          <FormGrid>
            <Input
              label="Name"
              required
              value={form.name}
              onChange={(e) => { setNameError(""); set$("name", e.target.value); }}
              placeholder="Full name"
              error={nameError || undefined}
            />
            <Input label="Email" type="email" value={form.email} onChange={(e) => set$("email", e.target.value)} placeholder="email@example.com" />
            <Input label="Phone" type="tel" value={form.phone} onChange={(e) => set$("phone", e.target.value)} placeholder="+63 9XX XXX XXXX" />
            <Input label="Location" value={form.location} onChange={(e) => set$("location", e.target.value)} placeholder="City, Province" />
            <Input label="Facebook link" value={form.facebook} onChange={(e) => set$("facebook", e.target.value)} placeholder="https://facebook.com/username" />
          </FormGrid>
        </div>
      </Card>

      {/* Billing & Shipping */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <AddressSection prefix="billing" label="Billing address" form={form} set$={set$} />
        <AddressSection
          prefix="shipping"
          label="Shipping address"
          form={form}
          set$={set$}
          extra={
            <div className="flex flex-wrap items-center justify-end gap-1">
              <Button variant="ghost" size="sm" icon={shippingCopied ? "check" : "content_copy"} onClick={copyShippingAddress}>
                {shippingCopied ? "Copied" : "Copy"}
              </Button>
              <Button variant="ghost" size="sm" icon="content_paste" onClick={copyBillingToShipping}>
                Same as billing
              </Button>
            </div>
          }
        />
      </div>

      {/* Order Details */}
      <Card>
        <CardHeader title="Order details" />
        <div className="space-y-4">
          <FormGrid cols={3} className="lg:grid-cols-4">
            <Input label="Official receipt" value={form.official_receipt} onChange={(e) => set$("official_receipt", e.target.value)} placeholder="OR number" />
            <Select label="Status" value={form.status} onChange={(e) => set$("status", e.target.value)}>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>{statusLabel(s)}</option>
              ))}
            </Select>
            <Input label="Order date & time" type="datetime-local" value={form.order_date ?? ""} onChange={(e) => setOrderDate(e.target.value)} />
            <Input label="Payment date & time" type="datetime-local" value={form.payment_date ?? ""} onChange={(e) => setPaymentDate(e.target.value)} />
          </FormGrid>
          <FormGrid cols={3}>
            <Input label="Discount (₱)" value={form.discount} onChange={(e) => set$("discount", e.target.value)} placeholder="0" type="number" min="0" />
            <Input label="Down payment (₱)" value={form.down_payment} onChange={(e) => set$("down_payment", e.target.value)} placeholder="0" type="number" min="0" />
            <Select label="Payment method" value={form.payment_method} onChange={(e) => set$("payment_method", e.target.value)}>
              <option value="">Select…</option>
              {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
            </Select>
            <Select
              label="Delivery method"
              value={form.delivery_method}
              onChange={(e) => {
                const value = e.target.value;
                setFeeAuto(true);
                setForm((f) => ({ ...f, delivery_method: value, ...(value === "Pickup" ? { shipping_fee: "" } : {}) }));
              }}
            >
              <option value="">Select…</option>
              {DELIVERY_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
            </Select>
            {form.delivery_method !== "Pickup" && (
              <div>
                <Input
                  label={subOrders.length > 0 ? "Main order delivery fee (₱)" : "Shipping fee (₱)"}
                  value={form.shipping_fee}
                  onChange={(e) => set$("shipping_fee", e.target.value)}
                  placeholder="TBA"
                  type="number"
                  min="0"
                  helper={
                    form.delivery_method === JNT && !shippingQuote.error
                      ? shippingQuote.loading ? "Getting J&T rate…"
                        : shippingQuote.quote ? [
                            `J&T rate ₱${shippingQuote.quote.fee.toLocaleString()}`,
                            shippingQuote.quote.pouch ? `${POUCH_LABEL[shippingQuote.quote.pouch]} pouch` : `${shippingQuote.quote.weight || 1} kg`,
                            shippingQuote.quote.valuationFee > 0 ? `incl. ₱${shippingQuote.quote.valuationFee.toLocaleString()} valuation fee` : "",
                          ].filter(Boolean).join(" · ")
                        : !shipCityId ? "Pick the shipping province and city to get the J&T rate."
                        : "Add products to get the J&T rate."
                      : undefined
                  }
                />
                {form.delivery_method === JNT && shippingQuote.error && (
                  <p className="mt-1.5 flex items-start gap-1 text-[12px] text-warning">
                    <span className="material-symbols-outlined mt-px text-[14px]" aria-hidden>warning</span>
                    {shippingQuote.error} Enter the fee manually.
                  </p>
                )}
              </div>
            )}
            <Input label="Tracking number" value={form.tracking_number} onChange={(e) => set$("tracking_number", e.target.value)} placeholder="Waybill / tracking no." />
          </FormGrid>
        </div>
      </Card>

      {/* Items */}
      <Card className={cx(dropGroup === "" && "ring-2 ring-primary")}>
        <CardHeader
          title={subOrders.length > 0 ? "Main order items" : "Items"}
          description={subOrders.length > 0 ? undefined : "Add a batch to ship some of these items separately, each with its own delivery fee and tracking number."}
          actions={
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button variant="outline" size="sm" icon="call_split" onClick={addSubOrder}>Add batch</Button>
              <Button variant="outline" size="sm" icon="add" onClick={() => addItem()}>Add item</Button>
            </div>
          }
        />

        <div
          className="space-y-3"
          onDragOver={(e) => allowDrop(e, "")}
          onDragLeave={() => setDropGroup(null)}
          onDrop={(e) => dropOn(e, "")}
        >
          {groupItems("").map(({ it, i }) => renderItem(it, i))}
          {subOrders.length > 0 && groupItems("").length === 0 && (
            <p className="rounded-lg border-2 border-dashed border-line/40 py-4 text-center text-[13px] text-accent/60">
              No items left in the main order. Drag items back here to move them.
            </p>
          )}
        </div>
      </Card>

      {subOrders.map((sub, n) => (
        <SubOrderCard
          key={sub.id}
          index={n}
          sub={sub}
          onChange={(patch) => patchSubOrder(sub.id, patch)}
          onRemove={() => removeSubOrder(sub.id)}
          provinceId={shipProvinceId}
          cityId={shipCityId}
          quoteItems={[
            ...groupItems(sub.id)
              .filter(({ it }) => it.product_id && shipQty(it) > 0)
              .map(({ it }) => ({ product_id: it.product_id, qty: shipQty(it) })),
            ...linkedDetail(sub)
              .filter((r) => !r.missing && r.product_id)
              .map((r) => ({ product_id: r.product_id, qty: r.qty })),
          ]}
          goodsValue={groupSubtotal(sub.id) + linkedDetail(sub).reduce((n, r) => n + (r.missing ? 0 : r.unit_price * r.qty), 0)}
          itemsKey={JSON.stringify([groupItems(sub.id).map(({ it }) => [it.product_id, it.qty]), sub.linked])}
          deliveryMethods={DELIVERY_METHODS}
          statuses={ALL_STATUSES}
          jnt={JNT}
          isDropTarget={dropGroup === sub.id}
          onDragOver={(e) => allowDrop(e, sub.id)}
          onDragLeave={() => setDropGroup(null)}
          onDrop={(e) => dropOn(e, sub.id)}
          onAddItem={() => addItem(sub.id)}
          itemCount={groupItems(sub.id).length + sub.linked.length}
          subtotal={groupSubtotal(sub.id)}
          canLink={!!form.customer_id}
          candidates={candidates}
          linkedRows={linkedDetail(sub)}
          onAddLink={(c, qty) => addLink(sub.id, c, qty)}
          onLinkQty={(key, qty) => setLinkQty(sub.id, key, qty)}
          onRemoveLink={(key) => removeLink(sub.id, key)}
        >
          {groupItems(sub.id).map(({ it, i }) => renderItem(it, i))}
        </SubOrderCard>
      ))}

      {/* Totals */}
      <Card>
        <div className="ml-auto max-w-sm space-y-2">
          <div className="flex justify-between text-[14px] tabular-nums">
            <span className="text-accent/70">Subtotal</span>
            <span className="text-fg">₱{itemsSubtotal.toLocaleString()}</span>
          </div>
          {deliveryLines.map((l) => (
            <div key={l.key} className="flex justify-between gap-3 text-[14px] tabular-nums">
              <span className="text-accent/70">{l.label}</span>
              <span className="text-fg">{l.fee == null ? "TBA" : l.fee === 0 ? "Free" : `₱${l.fee.toLocaleString()}`}</span>
            </div>
          ))}
          {discountAmt > 0 && (
            <div className="flex justify-between text-[14px] tabular-nums">
              <span className="text-accent/70">Discount</span>
              <span className="text-success">−₱{discountAmt.toLocaleString()}</span>
            </div>
          )}
          <div className="flex items-baseline justify-between border-t border-line/20 pt-2">
            <span className="ui-label">Total</span>
            <span className="text-[22px] font-semibold tabular-nums text-primary">₱{grandTotal.toLocaleString()}</span>
          </div>
          {deliveryPending && <p className="ui-helper text-right">Doesn&apos;t include delivery fees that are still TBA.</p>}
          {inbound.size > 0 && (
            <p className="ui-helper text-right">Some items ship in another order&apos;s batch. Their delivery fee is charged on that order.</p>
          )}
        </div>
      </Card>

      {/* Proof of payment / purchase */}
      {orderId && <OrderProofs value={proofs} onChange={setProofs} onPaymentRead={addPaymentNote} />}

      {/* Notes */}
      <Card>
        <CardHeader
          title="Order notes"
          actions={
            <Button variant="outline" size="sm" icon="add" onClick={() => setForm((f) => ({ ...f, notes: [...f.notes, ""] }))}>
              Add note
            </Button>
          }
        />
        {form.notes.length === 0 ? (
          <p className="ui-helper">No notes yet.</p>
        ) : (
          <div className="space-y-3">
            {form.notes.map((note, i) => (
              <div key={i} className="flex items-start gap-2">
                <Textarea
                  label={`Note ${i + 1}`}
                  wrapperClassName="flex-1"
                  value={note}
                  onChange={(e) => setForm((f) => {
                    const notes = [...f.notes];
                    notes[i] = e.target.value;
                    return { ...f, notes };
                  })}
                  rows={2}
                  placeholder="Write a note…"
                  className="resize-y"
                />
                <IconButton
                  icon="delete"
                  label={`Remove note ${i + 1}`}
                  className="mt-6"
                  onClick={() => setForm((f) => ({ ...f, notes: f.notes.filter((_, idx) => idx !== i) }))}
                />
              </div>
            ))}
          </div>
        )}
      </Card>

      <StickyActionBar>
        <Button variant="outline" href={listHref}>Cancel</Button>
        <Button icon="save" onClick={save} loading={saving}>{saving ? "Saving…" : "Save order"}</Button>
      </StickyActionBar>
    </div>
  );
}
