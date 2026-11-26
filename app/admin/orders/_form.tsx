"use client";

import { useEffect, useRef, useState } from "react";
import { effectivePrice } from "@/lib/sale";
import TaxableToggle from "./_taxable-toggle";
import { useRouter } from "next/navigation";
import type { DbProduct, OrderProofImage, OrderStatus } from "@/lib/supabase";
import OrderProofs from "./_proofs";
import { ProvinceCityNameFields, matchArea, useAreas, useShippingQuote } from "@/components/AreaFields";
import { POUCH_LABEL } from "@/lib/shipping";
import { withHttps } from "@/lib/url";
import { verifyPayment, verificationNote, type PaymentExtraction } from "@/lib/payment-proof";
import { Alert, Button, Card, CardHeader, FormField, FormGrid, IconButton, Input, PageHeader, Select, SkeletonRows, StickyActionBar, Textarea, cx, inputClass, useToast } from "@/components/admin/ui";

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
};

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

const EMPTY_ITEM: ItemRow = { product_id: "", product: "", qty: "1", unit_price: "", subtotal: "", taxable: null };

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
            shipping_fee: order.shipping_fee != null ? String(order.shipping_fee) : "",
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
            })),
            notes: Array.isArray(order.notes) ? order.notes : [],
          });
          setProofs(Array.isArray(order.proof_images) ? order.proof_images : []);
          setHasProofColumn("proof_images" in order);
          setLoading(false);
        });
    }
  }, [orderId]);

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
      };
      return { ...f, items };
    });
  };

  const addItem = () => setForm((f) => ({ ...f, items: [...f.items, { ...EMPTY_ITEM }] }));
  const removeItem = (i: number) => {
    setFeeAuto(true);
    setForm((f) => ({ ...f, items: f.items.filter((_, idx) => idx !== i) }));
  };

  const itemsSubtotal = form.items.reduce((s, it) => s + (parseFloat(it.subtotal) || 0), 0);
  const discountAmt = parseFloat(form.discount) || 0;
  const total = Math.max(0, itemsSubtotal - discountAmt);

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
    items: form.items
      .filter((it) => it.product_id && (parseFloat(it.qty) || 0) > 0)
      .map((it) => ({ product_id: it.product_id, qty: parseFloat(it.qty) || 0 })),
    goodsValue: total,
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
    const shipping = form.delivery_method === "Pickup" ? 0 : parseFloat(form.shipping_fee) || 0;
    const full = total + shipping;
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
        shipping_fee: form.delivery_method === "Pickup" || !form.shipping_fee ? null : Number(form.shipping_fee),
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
        })),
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
                  label="Shipping fee (₱)"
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
      <Card>
        <CardHeader
          title="Items"
          actions={<Button variant="outline" size="sm" icon="add" onClick={addItem}>Add item</Button>}
        />

        <div className="space-y-3">
          {form.items.map((item, i) => (
            <div key={i} className="relative space-y-3 rounded-lg border border-line/30 bg-canvas p-3" style={{ zIndex: form.items.length - i }}>
              <ProductCombobox value={item.product_id} onChange={(id) => selectProduct(i, id)} products={products} fallbackLabel={item.product} />
              <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[6rem_1fr_1fr_auto] md:grid-cols-[6rem_1fr_1fr_auto_auto]">
                <Input label="Qty" value={item.qty} onChange={(e) => setItem(i, "qty", e.target.value)} type="number" min="1" className="text-center" />
                <Input label="Unit price (₱)" value={item.unit_price} onChange={(e) => setItem(i, "unit_price", e.target.value)} type="number" min="0" placeholder="0" />
                <div>
                  <p className="ui-label mb-1.5">Subtotal</p>
                  <p className="flex h-9 items-center text-[14px] font-bold tabular-nums text-primary">₱{(parseFloat(item.subtotal) || 0).toLocaleString()}</p>
                </div>
                <TaxableToggle value={item.taxable} productDefault={productTaxable(item.product_id)} onChange={(v) => setItemTaxable(i, v)} className="col-span-2 sm:col-span-1 sm:min-w-44" />
                <div className="flex justify-end max-md:col-span-2 max-sm:order-last sm:col-span-4 md:col-span-1">
                  <IconButton icon="delete" label={`Remove item ${i + 1}`} onClick={() => removeItem(i)} disabled={form.items.length === 1} />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="ml-auto mt-6 max-w-xs space-y-2 border-t border-line/20 pt-4">
          <div className="flex justify-between text-[14px] tabular-nums">
            <span className="text-accent/70">Subtotal</span>
            <span className="text-fg">₱{itemsSubtotal.toLocaleString()}</span>
          </div>
          {discountAmt > 0 && (
            <div className="flex justify-between text-[14px] tabular-nums">
              <span className="text-accent/70">Discount</span>
              <span className="text-success">−₱{discountAmt.toLocaleString()}</span>
            </div>
          )}
          <div className="flex items-baseline justify-between border-t border-line/20 pt-2">
            <span className="ui-label">Total</span>
            <span className="text-[22px] font-semibold tabular-nums text-primary">₱{total.toLocaleString()}</span>
          </div>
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
