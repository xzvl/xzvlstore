"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import type { Order, OrderStatus } from "@/lib/supabase";
import { ExportOrdersModal } from "./_export";
import { OrderQuickEditModal } from "./_quick-edit";
import { ORDERS_FILTER_KEY } from "./_form";
import { sizedImageUrl } from "@/lib/image-sizes";
import { withHttps } from "@/lib/url";
import { itemIsTaxable } from "@/lib/taxable-items";
import { batchFeeText, inboundLinks, orderBatches, type OrderBatch } from "@/lib/sub-orders";
import {
  ActionMenu,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  Modal,
  PageHeader,
  PageToolbar,
  SkeletonRows,
  StatCard,
  StatusBadge,
  cx,
  inputClass,
  useToast,
} from "@/components/admin/ui";
import type { Tone } from "@/components/admin/ui";

const STATUS_TABS: { value: string; label: string; icon: string }[] = [
  { value: "default", label: "Default", icon: "inbox" },
  { value: "all", label: "All", icon: "list_alt" },
  { value: "pending", label: "Pending", icon: "hourglass_top" },
  { value: "pre-order", label: "Pre-Order", icon: "schedule" },
  { value: "hold pre-order", label: "Hold Pre-Order", icon: "pause_circle" },
  { value: "confirmed", label: "Confirmed", icon: "task_alt" },
  { value: "processing", label: "Processing", icon: "autorenew" },
  { value: "shipped", label: "Shipped", icon: "local_shipping" },
  { value: "completed", label: "Completed", icon: "check_circle" },
  { value: "cancelled", label: "Cancelled", icon: "cancel" },
  { value: "refunded", label: "Refunded", icon: "currency_exchange" },
];

/** The "Default" tab: every order that's still in progress. */
const DEFAULT_TAB_STATUSES: OrderStatus[] = ["pending", "pre-order", "hold pre-order", "processing", "confirmed", "shipped"];

/** Tabs that show a count badge — the same in-progress statuses. */
const BADGE_STATUSES = new Set<string>(DEFAULT_TAB_STATUSES);

const matchesTab = (status: OrderStatus, tab: string) =>
  tab === "all" ? true : tab === "default" ? DEFAULT_TAB_STATUSES.includes(status) : status === tab;

/** Each sub order (batch) of an order with its own status (an unset batch status follows the order's). */
const batchStatusesOf = (o: Order) =>
  (o.sub_orders ?? [])
    .filter((x) => x.id !== "main")
    .map((x, n) => ({ label: `Batch ${n + 1}`, status: (x.status || o.status) as OrderStatus }));

/** An order shows under a tab when its own status matches, or when any of its batches' statuses does. */
const matchesTabOrBatch = (o: Order, tab: string) =>
  matchesTab(o.status, tab) || batchStatusesOf(o).some((b) => matchesTab(b.status, tab));

const STATUS_TONES: Record<string, Tone> = {
  pending: "warning",
  "pre-order": "primary",
  "hold pre-order": "info",
  processing: "warning",
  confirmed: "info",
  shipped: "info",
  completed: "success",
  cancelled: "neutral",
  refunded: "neutral",
};

const STATUS_ICONS: Record<string, string> = Object.fromEntries(STATUS_TABS.map((t) => [t.value, t.icon]));

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function OrderStatusBadge({ status }: { status: string }) {
  return (
    <StatusBadge tone={STATUS_TONES[status] ?? "neutral"} icon={STATUS_ICONS[status]}>
      {cap(status)}
    </StatusBadge>
  );
}

const ALL_STATUSES: OrderStatus[] = ["pending", "pre-order", "hold pre-order", "processing", "confirmed", "shipped", "completed", "cancelled", "refunded"];

/** Statuses where the Notify / To Pay message buttons are not applicable. */
const NO_MESSAGE_STATUSES: OrderStatus[] = ["completed", "shipped", "processing", "cancelled", "refunded"];

type Stats = {
  totalOrders: number;
  totalRevenue: number;
  pendingOrders: number;
  preOrderOrders: number;
  holdPreOrderOrders: number;
  confirmedOrders: number;
  shippedOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  activeProducts: number;
};

type Customer = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  facebook_url: string | null;
  is_blocked: boolean;
  is_flaker: boolean;
};

// Highlight for orders placed by a banned (red) or flaker (yellow) account.
// Banned wins when an account is both.
const ACCOUNT_FLAG_STYLES = {
  blocked: { card: "border-danger/50 bg-danger/10", tone: "danger" as Tone, icon: "block", label: "Banned" },
  flaker: { card: "border-warning/50 bg-warning/10", tone: "warning" as Tone, icon: "flag", label: "Flaker" },
} as const;

function AccountFlagTag({ flag }: { flag: keyof typeof ACCOUNT_FLAG_STYLES | null }) {
  if (!flag) return null;
  const s = ACCOUNT_FLAG_STYLES[flag];
  return <StatusBadge tone={s.tone} icon={s.icon} className="shrink-0">{s.label}</StatusBadge>;
}

// ─── Date filter helpers ──────────────────────────────────────────────────────

const sod = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const eod = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

function monthOptions(): { value: string; label: string }[] {
  const now = new Date();
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    return { value, label };
  });
}

function defaultDateRange(): { from: Date; to: Date } {
  const now = new Date();
  return { from: sod(new Date(now.getFullYear(), now.getMonth() - 6, 1)), to: eod(now) };
}

function resolveDateRange(dateFilter: string, dateFrom: string, dateTo: string): { from: Date; to: Date } | null {
  if (dateFilter === "all") return null;
  if (dateFilter === "default") return defaultDateRange();
  if (dateFilter === "custom") {
    if (!dateFrom && !dateTo) return null;
    return {
      from: dateFrom ? sod(new Date(dateFrom)) : new Date(0),
      to: dateTo ? eod(new Date(dateTo)) : eod(new Date()),
    };
  }
  const m = /^(\d{4})-(\d{2})$/.exec(dateFilter);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]) - 1;
    return { from: new Date(year, month, 1), to: new Date(year, month + 1, 0, 23, 59, 59, 999) };
  }
  return null;
}

// ─── Combobox filter ──────────────────────────────────────────────────────────

/** Type-ahead filter: shows a chip with a clear button once something is picked. */
function FilterCombobox({
  options,
  selectedId,
  onSelect,
  label,
  placeholder,
  emptyText,
}: {
  options: { id: string; label: string; hint?: string }[];
  selectedId: string;
  onSelect: (id: string | null) => void;
  label: string;
  placeholder: string;
  emptyText: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.id === selectedId) ?? null;
  const q = query.trim().toLowerCase();
  const filtered = q ? options.filter((o) => o.label.toLowerCase().includes(q) || o.hint?.toLowerCase().includes(q)) : options;

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  if (selected) {
    return (
      <div className="flex h-11 w-full items-center gap-1 rounded-md border border-primary/40 bg-fg/[0.04] pl-3 pr-1 sm:h-9 sm:w-64">
        <span className="min-w-0 flex-1 truncate text-[14px] text-fg" title={selected.label}>{selected.label}</span>
        <IconButton icon="close" label={`Clear ${label.toLowerCase()} filter`} onClick={() => { onSelect(null); setQuery(""); }} />
      </div>
    );
  }

  return (
    <div ref={ref} className="relative w-full sm:w-64" onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
      <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-accent/50" aria-hidden>search</span>
      <input
        type="text"
        aria-label={label}
        placeholder={placeholder}
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        className={cx(inputClass, "pl-10")}
      />
      {open && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-60 overflow-y-auto rounded-lg border border-line/40 bg-panel shadow-xl">
          {filtered.length === 0 ? (
            <p className="px-3 py-4 text-center text-[13px] text-accent/60">{emptyText}</p>
          ) : (
            filtered.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => { onSelect(o.id); setQuery(""); setOpen(false); }}
                className="ui-focus block min-h-11 w-full truncate border-b border-line/10 px-3 py-2 text-left text-[14px] text-fg transition-colors hover:bg-fg/[0.06]"
              >
                {o.label}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

// ─── Order total / customer name renderers ────────────────────────────────────

function OrderTotalInline({ order }: { order: Order }) {
  const downPayment = order.down_payment ?? 0;
  if (downPayment <= 0 || order.status === "completed") {
    return <span className="text-[15px] font-bold tabular-nums text-primary">₱{order.estimated_total.toLocaleString()}</span>;
  }
  const remaining = Math.max(0, order.estimated_total - downPayment);
  return (
    <div className="leading-tight">
      <div className="flex items-center gap-1.5">
        <span className="text-[12px] tabular-nums text-accent/60 line-through">₱{order.estimated_total.toLocaleString()}</span>
        <span className="text-[15px] font-bold tabular-nums text-primary">₱{remaining.toLocaleString()}</span>
      </div>
      <p className="text-[12px] tabular-nums text-accent/60">DP ₱{downPayment.toLocaleString()} paid</p>
    </div>
  );
}


function stripPhonePrefix(phone: string): string {
  const p = phone.trim();
  if (p.startsWith("+63")) return p.slice(3);
  if (p.startsWith("0")) return p.slice(1);
  if (p.startsWith("63")) return p.slice(2);
  return p;
}

export function fullAddress(order: Order): string {
  return [order.shipping_address_1, order.shipping_address_2, order.shipping_city, order.shipping_state]
    .filter(Boolean)
    .join(", ");
}

function orderSummaryText(order: Order): string {
  return `Name: ${order.name}\nPhone: ${order.phone}\nAddress: ${fullAddress(order)}`;
}

function notifyMessageText(order: Order): string {
  const products = order.items.map((it) => `${it.product} (x${it.qty})`).join(", ");
  return `Good day,

We're happy to let you know that your ${products} is expected to arrive this week or next week. Please prepare your remaining balance so we can process your order as soon as it arrives.

Please note that once we notify you that your order has arrived, the remaining balance must be settled within 24 hours. Failure to complete the payment within 24 hours will result in your order being automatically canceled.

We'd also like to confirm that your shipping information is correct:

Name: ${order.name}
Phone: ${order.phone}
Address: ${fullAddress(order)}

Please let us know if any of the information above needs to be updated. Thank you!`;
}

function toPayMessageText(order: Order): string {
  const shippingFee = order.delivery_method && order.delivery_method !== "Pickup" ? (order.shipping_fee ?? 0) : 0;
  const discount = order.discount ?? 0;
  const downPayment = order.down_payment ?? 0;
  const grandTotal = order.estimated_total + discount + shippingFee;
  const amountDue = Math.max(0, grandTotal - discount - downPayment);
  const hasAdjustment = discount > 0 || downPayment > 0;

  const productLines = order.items
    .map((it) => `• ${it.product} (x${it.qty}) — ₱${it.subtotal.toLocaleString()}`)
    .join("\n");
  const shippingLine = shippingFee > 0 ? `\n• Shipping Fee — ₱${shippingFee.toLocaleString()}` : "";
  const discountLine = discount > 0 ? `\n• Discount — −₱${discount.toLocaleString()}` : "";
  const downPaymentLine = downPayment > 0 ? `\n• Down Payment Received — ₱${downPayment.toLocaleString()}` : "";
  const amountDueLine = hasAdjustment ? `\n• Total Amount Due — ₱${amountDue.toLocaleString()}` : "";
  const intro =
    order.status === "pending"
      ? "Thank you for your order!"
      : "Your order has arrived and is now ready for shipment.";

  return `Good day,

${intro}

Order Summary
${productLines}${shippingLine}

Payment Summary
• Total Order Amount — ₱${grandTotal.toLocaleString()}${discountLine}${downPaymentLine}${amountDueLine}

${paymentInstructions(order)}`;
}

// Payment instructions + shipping confirmation, shared by the "To pay" messages.
function paymentInstructions(order: Order): string {
  return `Please send your payment to:

GCash
Ed Paulo Pedro
09957118740

Please complete your payment within 24 hours of receiving this notice. Orders that remain unpaid after 24 hours will be automatically canceled. If a down payment was made, it may be forfeited in accordance with our reservation policy.

Before we ship your order, please confirm that your shipping information is correct:

Name: ${order.name}
Phone: ${order.phone}
Address: ${fullAddress(order)}

If any of the information above needs to be updated, please let us know as soon as possible.

Once your payment has been confirmed, we'll pack and ship your order right away.

Thank you for your support!`;
}

// ─── Per-batch messages ───────────────────────────────────────────────────────

// Notify for one batch: the items in it, including ones from the customer's other orders.
function batchNotifyMessageText(order: Order, b: OrderBatch): string {
  const products = [
    ...b.items.map((it) => `${it.product} (x${it.qty})`),
    ...b.linked.map((l) => `${l.product} (x${l.qty})`),
  ].join(", ");
  return `Good day,

We're happy to let you know that your ${products} (${b.label}) is expected to arrive this week or next week. Please prepare your remaining balance so we can process this delivery as soon as it arrives.

Please note that once we notify you that your order has arrived, the remaining balance must be settled within 24 hours. Failure to complete the payment within 24 hours will result in your order being automatically canceled.

We'd also like to confirm that your shipping information is correct:

Name: ${order.name}
Phone: ${order.phone}
Address: ${fullAddress(order)}

Please let us know if any of the information above needs to be updated. Thank you!`;
}

// To pay for one batch: its own items plus its own delivery fee. Items of other orders that ride in
// the batch are listed but billed on their own orders. The order's discount and down payment are not
// applied here — they belong to the order as a whole.
function batchToPayMessageText(order: Order, b: OrderBatch): string {
  const pickup = b.delivery_method === "Pickup";
  const fee = pickup ? 0 : b.shipping_fee;
  const goods = b.items.reduce((sum, it) => sum + it.subtotal, 0);
  const productLines = [
    ...b.items.map((it) => `• ${it.product} (x${it.qty}) — ₱${it.subtotal.toLocaleString()}`),
    ...b.linked.map(
      (l) => `• ${l.product} (x${l.qty}) — included, paid on order ${l.order_number != null ? "#" + l.order_number : ""}`.trim()
    ),
  ].join("\n");
  const shippingLine = pickup ? "" : fee != null ? `\n• Shipping Fee — ₱${fee.toLocaleString()}` : "\n• Shipping Fee — to be confirmed";
  const amountDue = goods + (fee ?? 0);
  const intro =
    b.status === "pending" ? "Thank you for your order!" : "Your order has arrived and is now ready for shipment.";

  return `Good day,

${intro}

Order Summary — ${b.label}
${productLines}${shippingLine}

Payment Summary
• Total Amount Due — ₱${amountDue.toLocaleString()}

${paymentInstructions(order)}`;
}

function CopyIconButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {}
  };

  return <IconButton icon={copied ? "check" : "content_copy"} label={copied ? "Copied" : label} onClick={handleCopy} className="shrink-0 max-sm:-my-2" />;
}

function CopyTextButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {}
  };

  return (
    <Button variant="outline" size="sm" icon={copied ? "check" : "content_copy"} onClick={handleCopy} className="flex-1">
      {copied ? "Copied" : label}
    </Button>
  );
}

function ItemThumb({ src, alt }: { src?: string | null; alt: string }) {
  return (
    <div className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded-md border border-line/20 bg-deep">
      {src ? (
        <Image
          src={sizedImageUrl(src, "small") ?? src}
          alt={alt}
          fill
          sizes="40px"
          className="object-cover"
          onError={(e) => {
            if (e.currentTarget.src !== src) e.currentTarget.src = src;
          }}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <span className="material-symbols-outlined text-[16px] text-accent/40" aria-hidden>image</span>
        </div>
      )}
    </div>
  );
}

function CustomerNameLink({ order, facebookUrl }: { order: Order; facebookUrl?: string }) {
  if (facebookUrl) {
    return (
      <a
        href={withHttps(facebookUrl)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="ui-focus rounded underline-offset-2 transition-colors hover:text-primary hover:underline"
      >
        {order.name}
      </a>
    );
  }
  return <>{order.name}</>;
}

function Detail({ label, value, copy }: { label: string; value: React.ReactNode; copy?: string }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1 text-[12px] text-accent/70">
        {label}
        {copy && <CopyIconButton text={copy} label={`Copy ${label.toLowerCase()}`} />}
      </dt>
      <dd className="break-words text-[14px] tabular-nums text-fg">{value}</dd>
    </div>
  );
}

// An order's items as a table (the whole order, or one batch of it).
function OrderItemsTable({ items }: { items: Order["items"] }) {
  return (
    <table className="w-full text-[14px]">
      <thead>
        <tr className="border-b border-line/20 text-[12px] text-accent/70">
          <th scope="col" className="w-12 pb-2"><span className="sr-only">Image</span></th>
          <th scope="col" className="pb-2 text-left font-medium">Product</th>
          <th scope="col" className="pb-2 text-center font-medium">Qty</th>
          <th scope="col" className="pb-2 text-right font-medium">Subtotal</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item, i) => (
          <tr key={i} className="border-b border-line/10">
            <td className="py-2 pr-2"><ItemThumb src={item.image} alt={item.product} /></td>
            <td className="min-w-0 break-words py-2 pr-2 text-fg">{item.product}</td>
            <td className="py-2 text-center tabular-nums text-accent/70">{item.qty}</td>
            <td className="py-2 text-right tabular-nums text-primary">₱{item.subtotal.toLocaleString()}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

function AdminOrdersPageInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const toast = useToast();

  // Local mirror of the query string, seeded from the URL on mount.
  //
  // On Vercel `/admin/orders` is a statically-prerendered route (it reads
  // `useSearchParams()` under a Suspense boundary). There, a query-only
  // `router.replace()` goes through an RSC request the CDN can serve stale,
  // so `useSearchParams()` never reflected the new filter and the tabs
  // looked dead after a refresh. Locally every render is dynamic so it
  // worked. Driving the filters from local state + the History API keeps
  // filter changes purely client-side and instant.
  const [params, setParams] = useState(() => new URLSearchParams(searchParams.toString()));

  useEffect(() => {
    const syncFromUrl = () => setParams(new URLSearchParams(window.location.search));
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, []);

  // Remembered so the order form can come back to this filter after saving.
  useEffect(() => {
    try { sessionStorage.setItem(ORDERS_FILTER_KEY, params.toString()); } catch {}
  }, [params]);

  const status = params.get("status") ?? "default";
  const productFilter = params.get("product") ?? "all";
  const customerFilter = params.get("customer") ?? "all";
  const dateFilter = params.get("dateFilter") ?? "default";
  const dateFrom = params.get("dateFrom") ?? "";
  const dateTo = params.get("dateTo") ?? "";

  const setParam = (key: string, value: string, def: string) => {
    const next = new URLSearchParams(params.toString());
    if (value === def) next.delete(key);
    else next.set(key, value);
    setParams(next);
    const qs = next.toString();
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
  };

  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [allProductNames, setAllProductNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [updating, setUpdating] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Order | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [quickEdit, setQuickEdit] = useState<Order | null>(null);
  const [statusOrder, setStatusOrder] = useState<Order | null>(null);
  // Set when the popup is changing a batch's status instead of the order's own.
  const [statusBatch, setStatusBatch] = useState<{ id: string; label: string } | null>(null);
  const closeStatus = () => { setStatusOrder(null); setStatusBatch(null); };

  // Batches can carry items of the customer's other orders, so linked items are looked up across all orders.
  const ordersById = useMemo(() => new Map(orders.map((o) => [o.id, o])), [orders]);
  // Orders whose items ship in another order's batch.
  const linkedElsewhere = useMemo(() => {
    const ids = new Set<string>();
    for (const o of orders) for (const sb of o.sub_orders ?? []) for (const l of sb.linked_items ?? []) ids.add(l.order_id);
    return ids;
  }, [orders]);

  // All orders are loaded once and the status tab filters client-side, so the
  // tab count badges and the Default (multi-status) tab share one data set.
  // "Show only taxable products": non-taxable items are left out of the product total.
  const [taxInfo, setTaxInfo] = useState<{ on: boolean; byId: Map<string, boolean> }>({ on: false, byId: new Map() });
  useEffect(() => {
    Promise.all([
      fetch("/api/admin/site-content", { cache: "no-store" }).then((r) => r.json()).catch(() => null),
      fetch("/api/admin/products", { cache: "no-store" }).then((r) => r.json()).catch(() => []),
    ]).then(([sc, prods]) => {
      const list: { id: string; taxable?: boolean }[] = Array.isArray(prods) ? prods : [];
      setTaxInfo({ on: sc?.maintenance?.taxableOnly === true, byId: new Map(list.map((p) => [p.id, p.taxable === true])) });
    });
  }, []);

  const fetchOrders = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/admin/orders", { cache: "no-store" });
      if (res.ok) {
        const data: Order[] = await res.json();
        setOrders(data);
        const names = Array.from(
          new Set(data.flatMap((o) => o.items.map((it) => it.product)).filter(Boolean))
        ).sort();
        setAllProductNames(names);
      } else {
        setLoadError("The orders could not be loaded.");
      }
    } catch {
      setLoadError("The orders could not be loaded. Check your connection.");
    }
    setLoading(false);
  };

  const fetchStats = async () => {
    const res = await fetch("/api/admin/stats", { cache: "no-store" });
    if (res.ok) setStats(await res.json());
  };

  const fetchCustomers = async () => {
    const res = await fetch("/api/admin/customers", { cache: "no-store" });
    if (res.ok) setCustomers(await res.json());
  };

  useEffect(() => { fetchStats(); fetchCustomers(); }, []);
  useEffect(() => { fetchOrders(); }, []);

  const customerMap = useMemo(() => {
    const m: Record<string, Customer> = {};
    for (const c of customers) m[c.id] = c;
    return m;
  }, [customers]);

  const updateStatus = async (id: string, newStatus: OrderStatus) => {
    setUpdating(id);
    try {
      const res = await fetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        const updated = await res.json();
        // The PATCH response has no product images; a status change leaves the items alone, so keep them.
        setOrders(prev => prev.map(o => (o.id === id ? { ...updated, items: o.items } : o)));
        fetchStats();
        toast.success(`Status changed to ${cap(newStatus)}.`);
      } else {
        toast.error("Couldn't update the status.");
      }
    } catch {
      toast.error("Couldn't update the status.");
    }
    setUpdating(null);
  };

  // A batch's own status lives in the order's sub_orders list.
  const updateBatchStatus = async (order: Order, batchId: string, label: string, newStatus: OrderStatus) => {
    setUpdating(order.id);
    try {
      const sub_orders = (order.sub_orders ?? []).map((x) => (x.id === batchId ? { ...x, status: newStatus } : x));
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sub_orders }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setOrders(prev => prev.map(o => (o.id === order.id ? { ...json, items: o.items } : o)));
        toast.success(`${label} status changed to ${cap(newStatus)}.`);
      } else {
        toast.error(json?.error ?? "Couldn't update the batch status.");
      }
    } catch {
      toast.error("Couldn't update the batch status.");
    }
    setUpdating(null);
  };

  const deleteOrder = async (id: string) => {
    setDeleting(id);
    try {
      const res = await fetch(`/api/admin/orders/${id}`, { method: "DELETE" });
      if (res.ok) {
        setOrders(prev => prev.filter(o => o.id !== id));
        fetchStats();
        toast.success("Order deleted.");
      } else {
        toast.error("Couldn't delete the order.");
      }
    } catch {
      toast.error("Couldn't delete the order.");
    }
    setDeleting(null);
    setConfirmDelete(null);
  };

  const copyToClipboard = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(done);
    } catch {
      toast.error("Couldn't copy to the clipboard.");
    }
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString("en-PH", {
      year: "numeric", month: "short", day: "numeric",
      hour: "2-digit", minute: "2-digit", timeZone: "Asia/Manila",
    });

  const dateRange = useMemo(() => resolveDateRange(dateFilter, dateFrom, dateTo), [dateFilter, dateFrom, dateTo]);

  // Orders after the date / customer / product filters, before the status tab —
  // the tab badges count from this so they match what each tab will list.
  const filteredOrders = orders
    .filter((o) => productFilter === "all" || o.items.some((it) => it.product === productFilter))
    .filter((o) => customerFilter === "all" || o.customer_id === customerFilter)
    .filter((o) => {
      if (!dateRange) return true;
      const d = new Date(o.created_at);
      return d >= dateRange.from && d <= dateRange.to;
    });

  // An order counts once under each status it has — its own and its batches'.
  const statusCounts = filteredOrders.reduce<Record<string, number>>((acc, o) => {
    for (const st of new Set<string>([o.status, ...batchStatusesOf(o).map((b) => b.status)])) {
      acc[st] = (acc[st] ?? 0) + 1;
    }
    return acc;
  }, {});

  const visibleOrders = filteredOrders.filter((o) => matchesTabOrBatch(o, status));

  const filteredProductStats = productFilter !== "all"
    ? visibleOrders.reduce(
        (acc, o) => {
          const matched = o.items.filter((it) => it.product === productFilter && (!taxInfo.on || itemIsTaxable(it, taxInfo.byId)));
          return {
            qty: acc.qty + matched.reduce((s, it) => s + it.qty, 0),
            total: acc.total + matched.reduce((s, it) => s + it.subtotal, 0),
          };
        },
        { qty: 0, total: 0 }
      )
    : null;

  const customerName = (c: Customer) => [c.first_name, c.last_name].filter(Boolean).join(" ") || c.email;
  const customerOptions = useMemo(
    () => customers.map((c) => ({ id: c.id, label: customerName(c), hint: c.email })),
    [customers]
  );
  const productOptions = useMemo(() => allProductNames.map((n) => ({ id: n, label: n })), [allProductNames]);

  const activeTab = STATUS_TABS.find((t) => t.value === status);
  const hasRemaining = (o: Order) => (o.down_payment ?? 0) > 0 && o.status !== "completed";

  return (
    <div>
      <PageHeader
        title="Orders"
        actions={
          <>
            <Button variant="outline" icon="download" onClick={() => setExportOpen(true)}>Export</Button>
            <Button href="/admin/orders/new" icon="add">New order</Button>
          </>
        }
      />

      {/* Stats */}
      {stats && (
        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard label="Total orders" value={stats.totalOrders} icon="receipt_long" />
          <StatCard label="Total revenue" value={`₱${stats.totalRevenue.toLocaleString()}`} icon="payments" />
          <StatCard label="Pre-order" value={stats.preOrderOrders} icon="schedule" />
          <StatCard label="Shipped" value={stats.shippedOrders} icon="local_shipping" />
        </div>
      )}

      {/* Status tabs: left sidebar on md+ (icon rail on tablets, full labels on lg+), scrolling row on mobile */}
      <div className="flex flex-col items-start gap-4 md:flex-row md:gap-6">
        <nav
          aria-label="Order status"
          className="scrollbar-x-5 flex w-full gap-1 overflow-x-auto overflow-y-hidden border-b border-line/30 md:sticky md:top-0 md:w-14 md:flex-shrink-0 md:flex-col md:overflow-visible md:border-b-0 md:border-r md:pr-2 lg:w-52 lg:pr-4"
        >
          {STATUS_TABS.map((tab) => {
            const count = BADGE_STATUSES.has(tab.value) ? statusCounts[tab.value] ?? 0 : 0;
            const active = status === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setParam("status", tab.value, "default")}
                title={tab.label}
                aria-label={count > 0 ? `${tab.label}, ${count} orders` : tab.label}
                aria-current={active ? "true" : undefined}
                className={cx(
                  "ui-focus relative -mb-px flex min-h-11 flex-shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 text-[13px] font-medium transition-colors md:mb-0 md:w-full md:justify-center md:border-b-0 md:border-l-2 lg:justify-start",
                  active ? "border-primary text-primary md:bg-primary/5" : "border-transparent text-accent/70 hover:text-fg md:hover:bg-fg/[0.04]"
                )}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden>{tab.icon}</span>
                <span className="md:hidden lg:inline">{tab.label}</span>
                {count > 0 && (
                  <span
                    aria-hidden
                    className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[12px] font-bold leading-none text-white md:absolute md:right-0.5 md:top-0.5 md:h-4 md:min-w-4 md:px-1 md:text-[12px] lg:static lg:ml-auto lg:h-5 lg:min-w-5 lg:px-1.5"
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="w-full min-w-0 flex-1">
          {/* Dates / Customer / Product filters */}
          <PageToolbar
            trailing={
              filteredProductStats && (
                <dl className="flex items-center gap-4 sm:border-l sm:border-line/30 sm:pl-4">
                  <div>
                    <dt className="text-[12px] text-accent/70">Total qty</dt>
                    <dd className="text-[15px] font-bold tabular-nums text-fg">{filteredProductStats.qty}</dd>
                  </div>
                  <div>
                    <dt className="text-[12px] text-accent/70">Total amount</dt>
                    <dd className="text-[15px] font-bold tabular-nums text-primary">₱{filteredProductStats.total.toLocaleString()}</dd>
                  </div>
                </dl>
              )
            }
          >
            <select
              aria-label="Date range"
              value={dateFilter}
              onChange={(e) => setParam("dateFilter", e.target.value, "default")}
              className={cx(inputClass, "w-full pr-8 sm:w-48")}
            >
              <option value="all">All dates</option>
              <option value="default">Default</option>
              <option value="custom">Custom</option>
              {monthOptions().map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
            {dateFilter === "custom" && (
              <div className="flex w-full items-center gap-2 sm:w-auto">
                <input
                  type="date"
                  aria-label="From date"
                  value={dateFrom}
                  onChange={(e) => setParam("dateFrom", e.target.value, "")}
                  className={cx(inputClass, "min-w-0 sm:w-40")}
                />
                <span className="text-[13px] text-accent/70">to</span>
                <input
                  type="date"
                  aria-label="To date"
                  value={dateTo}
                  onChange={(e) => setParam("dateTo", e.target.value, "")}
                  className={cx(inputClass, "min-w-0 sm:w-40")}
                />
              </div>
            )}

            <FilterCombobox
              options={customerOptions}
              selectedId={customerFilter === "all" ? "" : customerFilter}
              onSelect={(id) => setParam("customer", id ?? "all", "all")}
              label="Customer"
              placeholder="Filter by registered customer"
              emptyText="No customers found."
            />

            {allProductNames.length > 0 && (
              <FilterCombobox
                options={productOptions}
                selectedId={productFilter === "all" ? "" : productFilter}
                onSelect={(name) => setParam("product", name ?? "all", "all")}
                label="Product"
                placeholder="Search product…"
                emptyText="No products found."
              />
            )}
          </PageToolbar>

          {/* Orders list */}
          {loading ? (
            <SkeletonRows />
          ) : loadError ? (
            <ErrorState description={loadError} onRetry={fetchOrders} />
          ) : visibleOrders.length === 0 ? (
            <EmptyState
              icon="receipt_long"
              title="No orders found"
              description={`There are no orders in “${activeTab?.label ?? "this view"}” for the current filters.`}
            />
          ) : (
            <ul className="space-y-2">
              {visibleOrders.map((order) => {
                const facebookUrl = order.facebook || (order.customer_id ? customerMap[order.customer_id]?.facebook_url ?? undefined : undefined);
                const orderCustomer = order.customer_id ? customerMap[order.customer_id] : undefined;
                const accountFlag = orderCustomer?.is_blocked ? "blocked" : orderCustomer?.is_flaker ? "flaker" : null;
                const isOpen = expanded === order.id;
                const detailsId = `order-details-${order.id}`;
                return (
                  <li
                    key={order.id}
                    className={cx("relative overflow-hidden rounded-lg border", accountFlag ? ACCOUNT_FLAG_STYLES[accountFlag].card : "border-line/30 bg-panel")}
                  >
                    <div className="flex flex-col gap-3 px-3 py-3 pr-12 sm:px-4 sm:pr-12 md:flex-row md:items-center lg:pr-4">
                      <div className="flex min-w-0 flex-1 items-start gap-2">
                        <IconButton
                          icon={isOpen ? "expand_less" : "expand_more"}
                          label={isOpen ? "Hide order details" : "Show order details"}
                          aria-expanded={isOpen}
                          aria-controls={detailsId}
                          onClick={() => setExpanded(isOpen ? null : order.id)}
                          className="-ml-1 -mt-1"
                        />
                        <div className="min-w-0 flex-1 cursor-pointer" onClick={() => setExpanded(isOpen ? null : order.id)}>
                          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                            <p className="flex min-w-0 items-center gap-1 text-[15px] font-bold text-fg">
                              {order.order_number != null && (
                                <span className="mr-1 text-[13px] font-normal tabular-nums text-accent/70">#{order.order_number}</span>
                              )}
                              <span className="truncate"><CustomerNameLink order={order} facebookUrl={facebookUrl} /></span>
                              <CopyIconButton text={order.name} label="Copy customer name" />
                            </p>
                            <AccountFlagTag flag={accountFlag} />
                            {order.location && <span className="text-[13px] text-accent/70">{order.location}</span>}
                            {(() => {
                              const b = orderBatches(order, ordersById);
                              return b ? <StatusBadge tone="info" icon="call_split">Split · {b.length} deliveries</StatusBadge> : null;
                            })()}
                            {linkedElsewhere.has(order.id) && (
                              <StatusBadge tone="info" icon="link">Ships with another order</StatusBadge>
                            )}
                          </div>
                          {order.items.length > 0 && (
                            <ul className="mt-1 flex flex-col gap-0.5 md:flex-row md:flex-wrap md:gap-x-3">
                              {order.items.map((it, i) => (
                                <li key={i} className="truncate text-[13px] text-accent/70 md:max-w-[240px]">
                                  {it.product} ×{it.qty}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pl-10 md:flex-nowrap md:justify-end md:pl-0">
                        <div className="md:min-w-[96px] md:text-right">
                          <OrderTotalInline order={order} />
                        </div>
                        {!matchesTab(order.status, status) &&
                          batchStatusesOf(order)
                            .filter((b) => matchesTab(b.status, status))
                            .map((b) => (
                              <StatusBadge key={b.label} tone={STATUS_TONES[b.status] ?? "neutral"} icon="call_split">
                                {b.label} · {cap(b.status)}
                              </StatusBadge>
                            ))}
                        <button
                          type="button"
                          onClick={() => setStatusOrder(order)}
                          disabled={updating === order.id}
                          title="Change status"
                          aria-label={`Change status for order ${order.order_number ?? order.name} (currently ${cap(order.status)})`}
                          className="ui-focus rounded-full transition-opacity hover:opacity-80 disabled:opacity-50"
                        >
                          <OrderStatusBadge status={order.status} />
                        </button>
                        <div className="absolute right-1 top-1 flex items-center gap-1 lg:static lg:ml-0">
                          <IconButton icon="bolt" label="Quick edit" onClick={() => setQuickEdit(order)} className="hidden lg:inline-flex" />
                          <ActionMenu
                            label="More order actions"
                            items={[
                              { label: "Edit", icon: "edit", href: `/admin/orders/${order.id}` },
                              { label: "Quick edit", icon: "bolt", onClick: () => setQuickEdit(order) },
                              {
                                label: "Copy name, phone & address",
                                icon: "content_copy",
                                onClick: () => copyToClipboard(orderSummaryText(order), "Copied name, phone & address."),
                              },
                              { label: "Delete order", icon: "delete", destructive: true, onClick: () => setConfirmDelete(order) },
                            ]}
                          />
                        </div>
                      </div>
                    </div>

                    {isOpen && (
                      <div id={detailsId} className="space-y-4 border-t border-line/30 bg-panel px-3 py-4 sm:px-4">
                        <dl className="grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-x-4 lg:grid-cols-4">
                          <Detail label="Email" value={order.email} copy={order.email} />
                          <Detail label="Phone" value={order.phone} copy={stripPhonePrefix(order.phone)} />
                          <Detail label="Location" value={order.location} copy={fullAddress(order)} />
                          <Detail label="Order date" value={formatDate(order.created_at)} />
                          {order.official_receipt && <Detail label="Official receipt" value={order.official_receipt} />}
                          {order.delivery_method && <Detail label="Delivery" value={order.delivery_method} />}
                          {order.delivery_method && order.delivery_method !== "Pickup" && (
                            <Detail label={orderBatches(order, ordersById) ? "Delivery fees (total)" : "Shipping fee"} value={order.shipping_fee != null ? `₱${order.shipping_fee.toLocaleString()}` : "TBA"} />
                          )}
                          {order.payment_method && <Detail label="Payment" value={order.payment_method} />}
                          <Detail label="Payment date" value={formatDate(order.payment_date ?? order.created_at)} />
                        </dl>

                        {(() => {
                          const batches = orderBatches(order, ordersById);
                          if (!batches) {
                            return (
                              <div>
                                <h3 className="ui-label mb-2">Items</h3>
                                <OrderItemsTable items={order.items} />
                              </div>
                            );
                          }
                          return (
                            <div className="space-y-3">
                              <h3 className="ui-label">Items by delivery</h3>
                              {batches.map((b) => (
                                <div key={b.id} className="rounded-lg border border-line/30 p-3">
                                  <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
                                    <span className="text-[14px] font-semibold text-fg">{b.label}</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setStatusOrder(order);
                                        setStatusBatch(b.main ? null : { id: b.id, label: b.label });
                                      }}
                                      disabled={updating === order.id}
                                      title="Change status"
                                      aria-label={`Change status of ${b.label} (currently ${cap(b.status)})`}
                                      className="ui-focus rounded-full transition-opacity hover:opacity-80 disabled:opacity-50"
                                    >
                                      <OrderStatusBadge status={b.status} />
                                    </button>
                                    <span className="text-accent/70">{b.delivery_method ?? "No delivery method"}</span>
                                    <span className="tabular-nums text-accent/70">
                                      Fee <span className="text-fg">{batchFeeText(b)}</span>
                                    </span>
                                    {b.delivery_method !== "Pickup" && (
                                      <span className="flex items-center gap-1 tabular-nums text-accent/70">
                                        Tracking{" "}
                                        {b.tracking_number ? (
                                          <>
                                            <span className="text-fg">{b.tracking_number}</span>
                                            <CopyIconButton text={b.tracking_number} label={`Copy ${b.label} tracking number`} />
                                          </>
                                        ) : (
                                          <span>none yet</span>
                                        )}
                                      </span>
                                    )}
                                    {!NO_MESSAGE_STATUSES.includes(b.status as OrderStatus) && (
                                      <div className="flex w-full gap-2 sm:ml-auto sm:w-60" onClick={(e) => e.stopPropagation()}>
                                        <CopyTextButton text={batchNotifyMessageText(order, b)} label="Notify" />
                                        <CopyTextButton text={batchToPayMessageText(order, b)} label="To pay" />
                                      </div>
                                    )}
                                  </div>
                                  {b.items.length > 0 && <OrderItemsTable items={b.items} />}
                                  {b.linked.length > 0 && (
                                    <div className={b.items.length > 0 ? "mt-3" : ""}>
                                      <p className="mb-1 text-[12px] text-accent/70">From other orders (billed on their own orders)</p>
                                      <ul className="space-y-0.5 text-[14px]">
                                        {b.linked.map((l) => (
                                          <li key={`${l.order_id}:${l.item_id}`} className="flex items-center gap-2.5 py-1">
                                            <ItemThumb src={l.image} alt={l.product} />
                                            <div className="min-w-0">
                                              <p className="break-words text-fg">
                                                {l.product} <span className="tabular-nums text-accent/70">×{l.qty}</span>
                                              </p>
                                              <p className="flex items-center gap-1 text-[12px] text-accent/70">
                                                <span className="material-symbols-outlined text-[14px] text-info" aria-hidden>link</span>
                                                From Order {l.order_number != null ? `#${l.order_number}` : ""}
                                              </p>
                                            </div>
                                          </li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          );
                        })()}

                        {(() => {
                          const inbound = inboundLinks(order, orders);
                          if (inbound.size === 0) return null;
                          return (
                            <div>
                              <h3 className="ui-label mb-2">Shipping with other orders</h3>
                              <ul className="space-y-1 text-[14px]">
                                {order.items.flatMap((it) =>
                                  (inbound.get(it.item_id ?? "") ?? []).map((l, k) => (
                                    <li key={`${it.item_id}-${k}`} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                      <ItemThumb src={it.image} alt={it.product} />
                                      <span className="material-symbols-outlined text-[14px] text-info" aria-hidden>link</span>
                                      <span className="text-fg">{it.product}</span>
                                      <span className="tabular-nums text-accent/70">×{l.qty} ships with</span>
                                      <a href={`/admin/orders/${l.owner_id}`} className="text-primary underline underline-offset-2">
                                        Order {l.owner_number != null ? `#${l.owner_number}` : ""}
                                      </a>
                                      <OrderStatusBadge status={l.status} />
                                      <span className="text-accent/70">
                                        · {l.batch_label}
                                        {l.delivery_method ? ` · ${l.delivery_method}` : ""}
                                        {l.tracking_number ? ` · Tracking ${l.tracking_number}` : ""}
                                      </span>
                                    </li>
                                  ))
                                )}
                              </ul>
                              <p className="ui-helper mt-1">The delivery fee for these is charged on the other order.</p>
                            </div>
                          );
                        })()}

                        <div className="ml-auto max-w-xs space-y-1">
                          {order.discount > 0 && (
                            <div className="flex justify-between text-[14px] tabular-nums">
                              <span className="text-accent/70">Discount</span>
                              <span className="text-success">−₱{order.discount.toLocaleString()}</span>
                            </div>
                          )}
                          {hasRemaining(order) && (
                            <div className="flex justify-between text-[14px] tabular-nums">
                              <span className="text-accent/70">Down payment</span>
                              <span className="text-info">₱{(order.down_payment ?? 0).toLocaleString()}</span>
                            </div>
                          )}
                          <div className="flex items-center justify-between">
                            <span className="text-[13px] font-medium text-accent/70">{hasRemaining(order) ? "Remaining balance" : "Total"}</span>
                            <div className="text-right">
                              {hasRemaining(order) && (
                                <p className="text-[13px] tabular-nums text-accent/60 line-through">₱{order.estimated_total.toLocaleString()}</p>
                              )}
                              <span className="text-[20px] font-semibold tabular-nums text-primary">
                                ₱{(hasRemaining(order)
                                  ? Math.max(0, order.estimated_total - (order.down_payment ?? 0))
                                  : order.estimated_total
                                ).toLocaleString()}
                              </span>
                            </div>
                          </div>
                          {!NO_MESSAGE_STATUSES.includes(order.status) && (
                            <div className="flex items-center gap-2 pt-2" onClick={(e) => e.stopPropagation()}>
                              <CopyTextButton text={notifyMessageText(order)} label="Notify" />
                              <CopyTextButton text={toPayMessageText(order)} label="To pay" />
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {quickEdit && (
        <OrderQuickEditModal
          key={quickEdit.id}
          order={quickEdit}
          onClose={() => setQuickEdit(null)}
          onSaved={(updated) => {
            setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
            setQuickEdit(null);
            fetchStats();
            toast.success("Order updated.");
          }}
        />
      )}

      <Modal
        open={statusOrder !== null}
        onClose={closeStatus}
        title={statusBatch ? `Change ${statusBatch.label} status` : "Change status"}
        description={statusOrder ? `${statusBatch ? `${statusBatch.label} · ` : ""}${statusOrder.order_number != null ? `#${statusOrder.order_number} · ` : ""}${statusOrder.name}` : undefined}
        size="sm"
      >
        <div className="space-y-1" role="radiogroup" aria-label={statusBatch ? `${statusBatch.label} status` : "Order status"}>
          {ALL_STATUSES.map((s) => {
            const currentStatus = statusBatch
              ? (statusOrder?.sub_orders ?? []).find((x) => x.id === statusBatch.id)?.status || statusOrder?.status
              : statusOrder?.status;
            const current = currentStatus === s;
            return (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={current}
                disabled={updating !== null}
                onClick={async () => {
                  if (!statusOrder) return;
                  const order = statusOrder;
                  const batch = statusBatch;
                  closeStatus();
                  if (current) return;
                  if (batch) await updateBatchStatus(order, batch.id, batch.label, s);
                  else await updateStatus(order.id, s);
                }}
                className={cx(
                  "ui-focus flex min-h-11 w-full items-center gap-2.5 rounded-md border px-3 text-left text-[14px] transition-colors disabled:opacity-50",
                  current ? "border-primary bg-primary/10 text-primary" : "border-line/30 text-fg hover:bg-fg/[0.06]"
                )}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden>{STATUS_ICONS[s]}</span>
                <span className="flex-1">{cap(s)}</span>
                {current && <span className="material-symbols-outlined text-[18px]" aria-hidden>check</span>}
              </button>
            );
          })}
        </div>
      </Modal>

      <ExportOrdersModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        orders={visibleOrders}
        productFilter={productFilter}
      />

      <ConfirmDialog
        open={confirmDelete !== null}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && deleteOrder(confirmDelete.id)}
        title="Delete this order?"
        description={confirmDelete ? `${confirmDelete.order_number != null ? `#${confirmDelete.order_number} · ` : ""}${confirmDelete.name} will be permanently deleted. This can't be undone.` : undefined}
        confirmLabel="Delete order"
        destructive
        loading={deleting !== null}
      />
    </div>
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<SkeletonRows />}>
      <AdminOrdersPageInner />
    </Suspense>
  );
}
