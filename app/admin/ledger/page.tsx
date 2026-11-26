"use client";

import { useEffect, useState } from "react";
import type { Order, OrderStatus } from "@/lib/supabase";
import { nonTaxableSubtotal } from "@/lib/taxable-items";
import {
  Alert, Button, ConfirmDialog, EmptyState, IconButton, Input, Modal, PageHeader, PageToolbar,
  Select, SkeletonRows, StatCard, useToast,
} from "@/components/admin/ui";

type LedgerEntry = {
  id: string;
  title: string;
  source: string;
  type: "incoming" | "outgoing";
  amount: number;
  entry_date: string;
  /** False = left out of the totals. Missing (column not added yet) = on. */
  computed?: boolean;
};

type EntryKind = "custom" | "order" | "dp";

// A ledger row: either a custom entry from the ledger table, or a read-only
// entry derived from an order (paid sale, or a pre-order's down payment).
// `computed` is resolved for every row: the entry's own flag, or the order's.
type Row = LedgerEntry & {
  kind: EntryKind;
  order?: Order;
  computed: boolean;
  /** Orders only: the part of the sale that is taxable (items marked taxable, shipping excluded). */
  taxableAmount?: number;
};

// BIR filing periods, as month ranges (1-based, inclusive) of the selected year.
const BIR_PERIODS: { value: string; label: string; fromMonth: number; toMonth: number }[] = [
  { value: "q1", label: "BIR Form 1701Q Q1 (Jan–Mar)", fromMonth: 1, toMonth: 3 },
  { value: "q2", label: "BIR Form 1701Q Q2 (Apr–Jun)", fromMonth: 4, toMonth: 6 },
  { value: "q3", label: "BIR Form 1701Q Q3 (Jul–Sep)", fromMonth: 7, toMonth: 9 },
  { value: "ms", label: "BIR Form 1701 MS (Jan–Dec)", fromMonth: 1, toMonth: 12 },
];

const birSource = (title: string) => (e: { source: string }) =>
  new RegExp("^bir\\s*(?:-|:|—)\\s*" + title.replace(/'/g, "['’]") + "$", "i").test(e.source.trim());
const isOwnersCapital = birSource("Owner's Capital");
const isStocksInventory = birSource("Stocks Inventory");

function taxableOf(o: Order, taxableById: Map<string, boolean>): number {
  return o.items
    .filter(it => it.taxable ?? (it.product_id ? taxableById.get(it.product_id) === true : false))
    .reduce((s, it) => s + (Number(it.subtotal) || 0), 0);
}

type FormState = {
  title: string;
  source: string;
  type: "incoming" | "outgoing";
  amount: string;
  entry_date: string;
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const now = new Date();

const ORDER_SOURCE = "Facebook / Website";

// Paid orders that count in full, each tagged with its status in the title.
// `row` / `card` highlight the desktop row and mobile card; completed orders
// aren't highlighted, since they're the settled, normal case.
type Badge = { label: string; className: string; row?: string; card?: string };

const SALE_BADGES: Partial<Record<OrderStatus, Badge>> = {
  confirmed: { label: "HK", className: "bg-sky-400/15 text-sky-400 border-sky-400/40", row: "bg-sky-400/[0.05]", card: "border-sky-400/40" },
  processing: { label: "PR", className: "bg-violet-400/15 text-violet-400 border-violet-400/40", row: "bg-violet-400/[0.05]", card: "border-violet-400/40" },
  shipped: { label: "SH", className: "bg-blue-400/15 text-blue-400 border-blue-400/40", row: "bg-blue-400/[0.05]", card: "border-blue-400/40" },
  completed: { label: "CO", className: "bg-green-400/15 text-green-400 border-green-400/40" },
};

const DP_BADGE: Badge = { label: "DP", className: "bg-amber-400/15 text-amber-400 border-amber-400/40", row: "bg-amber-400/[0.05]", card: "border-amber-400/40" };

function rowBadge(row: Row): Badge | undefined {
  if (row.kind === "dp") return DP_BADGE;
  return row.order ? SALE_BADGES[row.order.status] : undefined;
}

const KIND_FILTERS:{ value: "all" | "orders" | "custom"; label: string }[] = [
  { value: "all", label: "All Entries" },
  { value: "orders", label: "Orders Only" },
  { value: "custom", label: "Custom Entry" },
];

function orderShippingFee(o: Order): number {
  return o.delivery_method && o.delivery_method !== "Pickup" ? (o.shipping_fee ?? 0) : 0;
}

// "#123 Juan (SKU-1, SKU-2)" — the status/DP prefix is rendered separately so it can be highlighted.
function orderLabel(o: Order, skuById: Map<string, string>): string {
  const num = o.order_number != null ? `#${o.order_number}` : `#${o.id.slice(0, 8)}`;
  const firstName = o.name.trim().split(/\s+/)[0] ?? "";
  const skus = Array.from(new Set(
    o.items.map(it => (it.product_id ? skuById.get(it.product_id) : undefined)).filter(Boolean) as string[]
  ));
  return `${num} ${firstName}${skus.length ? ` (${skus.join(", ")})` : ""}`;
}

// Confirmed/processing/shipped/completed orders count in full (total + shipping);
// pre-orders count only their down payment, dated by payment date (falls back
// to the order date).
// With "Show only taxable products" on, non-taxable items are left out of an order's amount.
function ordersToRows(orders: Order[], skuById: Map<string, string>, taxableById: Map<string, boolean>, taxableOnly: boolean): Row[] {
  return orders.flatMap((o): Row[] => {
    const date = o.payment_date ?? o.created_at;
    const computed = o.ledger_computed !== false;
    if (SALE_BADGES[o.status]) {
      return [{
        id: `order-${o.id}`, kind: "order", order: o, computed,
        title: orderLabel(o, skuById), source: ORDER_SOURCE, type: "incoming",
        amount: o.estimated_total + orderShippingFee(o) - (taxableOnly ? nonTaxableSubtotal(o.items, taxableById) : 0), entry_date: date,
        taxableAmount: taxableOf(o, taxableById),
      }];
    }
    if (o.status === "pre-order" && (o.down_payment ?? 0) > 0) {
      return [{
        id: `dp-${o.id}`, kind: "dp", order: o, computed,
        title: orderLabel(o, skuById), source: ORDER_SOURCE, type: "incoming",
        amount: o.down_payment, entry_date: date,
      }];
    }
    return [];
  });
}

function RowTitle({ row }: { row: Row }) {
  const badge = rowBadge(row);
  return (
    <>
      {badge && (
        <span
          title={row.kind === "dp" ? "Down payment" : row.order?.status}
          aria-label={row.kind === "dp" ? "Down payment" : `Order status: ${row.order?.status}`}
          className={`inline-flex items-center tabular-nums text-[12px] font-bold uppercase px-1.5 py-px rounded border mr-1.5 align-middle ${badge.className}`}
        >
          {badge.label}
        </span>
      )}
      {row.title}
    </>
  );
}

// On = the row counts toward the totals. Stops the click so it doesn't open the order.
function ComputeToggle({ row, busy, onToggle }: { row: Row; busy: boolean; onToggle: (row: Row) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={row.computed}
      disabled={busy}
      onClick={e => { e.stopPropagation(); onToggle(row); }}
      aria-label="Include in totals"
      title={row.computed ? "Computed in totals — click to exclude" : "Excluded from totals — click to include"}
      className="ui-focus group inline-flex h-11 w-11 sm:h-8 sm:w-8 flex-shrink-0 items-center justify-center rounded-md disabled:opacity-50"
    >
      <span className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
        row.computed ? "bg-primary" : "bg-line"
      }`}>
        <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
          row.computed ? "translate-x-[18px]" : "translate-x-0.5"
        }`} />
      </span>
    </button>
  );
}

// Order rows come from /admin/orders, so they can't be deleted here. The wrapper
// stops the click so it doesn't open the order popup either.
function OrderDeleteDisabled() {
  return (
    <span onClick={e => e.stopPropagation()} title="Order entries can't be deleted from the ledger" className="inline-flex cursor-not-allowed">
      <IconButton icon="delete" label="Delete (not available for order entries)" disabled />
    </span>
  );
}

// Income / expense chip: icon + text, 12px.
function TypeChip({ type }: { type: "incoming" | "outgoing" }) {
  const incoming = type === "incoming";
  return (
    <span className={`inline-flex items-center gap-1 text-[12px] font-medium capitalize border px-2 py-0.5 rounded-full ${
      incoming ? "text-success border-success/30 bg-success/10" : "text-danger border-danger/30 bg-danger/10"
    }`}>
      <span className="material-symbols-outlined text-[13px]" aria-hidden>{incoming ? "arrow_downward" : "arrow_upward"}</span>
      {type}
    </span>
  );
}

// Row actions: compute switch + view/edit/delete. Clicks never bubble to the row (which opens the order).
function RowActions({
  entry, busy, onToggle, onEdit, onDelete,
}: {
  entry: Row; busy: boolean; onToggle: (r: Row) => void; onEdit: (r: Row) => void; onDelete: (r: Row) => void;
}) {
  return (
    <div className="flex items-center justify-end gap-0.5" onClick={e => e.stopPropagation()}>
      <ComputeToggle row={entry} busy={busy} onToggle={onToggle} />
      {entry.order ? (
        <>
          <span className="inline-flex h-8 w-8 items-center justify-center text-accent/50" title="Click the row to view the order">
            <span className="material-symbols-outlined text-[18px]" aria-hidden>receipt_long</span>
          </span>
          <OrderDeleteDisabled />
        </>
      ) : (
        <>
          <IconButton icon="edit" label={`Edit ${entry.title}`} onClick={() => onEdit(entry)} />
          <IconButton icon="delete" label={`Delete ${entry.title}`} onClick={() => onDelete(entry)} className="hover:text-danger" />
        </>
      )}
    </div>
  );
}

// Returns current time in Asia/Manila as a datetime-local string (YYYY-MM-DDTHH:mm)
function nowPH(): string {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 16);
}

// Converts a UTC ISO string to a datetime-local string in PH time
function toPHLocal(iso: string): string {
  return new Date(new Date(iso).getTime() + 8 * 3600 * 1000).toISOString().slice(0, 16);
}

function emptyForm(): FormState {
  return {
    title: "",
    source: "",
    type: "incoming",
    amount: "",
    entry_date: nowPH(),
  };
}

export default function LedgerPage() {
  const [entries, setEntries] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  const [filterMonth, setFilterMonth] = useState<string>("all");
  const [filterYear, setFilterYear] = useState<string>(String(now.getFullYear()));
  const [filterType, setFilterType] = useState<string>("all");
  const [filterSource, setFilterSource] = useState<string>("all");
  const [filterBir, setFilterBir] = useState<string>("all");
  const [filterKind, setFilterKind] = useState<"all" | "orders" | "custom">("all");

  const [viewOrder, setViewOrder] = useState<Row | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LedgerEntry | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const toast = useToast();

  const load = () => {
    setLoading(true);
    const json = (url: string) => fetch(url, { cache: "no-store" }).then(r => r.json()).catch(() => []);
    const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? v : []);
    Promise.all([
      json("/api/admin/ledger"),
      json("/api/admin/orders"),
      json("/api/admin/products"),
      json("/api/admin/site-content"),
    ]).then(([ledger, orders, products, siteContent]) => {
      const taxableOnly = (siteContent as { maintenance?: { taxableOnly?: boolean } })?.maintenance?.taxableOnly === true;
      const skuById = new Map<string, string>(
        arr<{ id: string; sku: string | null }>(products)
          .filter(p => p.sku?.trim())
          .map(p => [p.id, p.sku!.trim()])
      );
      const custom: Row[] = arr<LedgerEntry>(ledger)
        // "Show only taxable products": custom entries are limited to the BIR ones.
        .filter(e => !taxableOnly || /^bir\s*(?:-|:|—)/i.test(e.source.trim()))
        .map(e => ({ ...e, kind: "custom", computed: e.computed !== false }));
      const taxableById = new Map<string, boolean>(
        arr<{ id: string; taxable?: boolean }>(products).map(p => [p.id, p.taxable === true])
      );
      const orderRows = ordersToRows(arr<Order>(orders), skuById, taxableById, taxableOnly);
      setEntries(
        [...custom, ...orderRows].sort(
          (a, b) => new Date(b.entry_date).getTime() - new Date(a.entry_date).getTime()
        )
      );
      setLoading(false);
    });
  };

  useEffect(() => { load(); }, []);

  // Filtered entries
  const filtered = entries.filter(e => {
    const d = new Date(e.entry_date);
    const bir = BIR_PERIODS.find(p => p.value === filterBir);
    const month = d.getMonth() + 1;
    // A BIR period replaces the month filter; it always applies to one year
    // (the selected year, or the current year when "All Years" is chosen).
    const monthMatch = bir ? month >= bir.fromMonth && month <= bir.toMonth : filterMonth === "all" || month === Number(filterMonth);
    const yearMatch = bir ? d.getFullYear() === Number(filterYear || now.getFullYear()) : filterYear === "" || d.getFullYear() === Number(filterYear);
    const typeMatch = filterType === "all" || e.type === filterType;
    const sourceMatch = filterSource === "all" || e.source === filterSource;
    const kindMatch =
      filterKind === "all" ||
      (filterKind === "custom" ? e.kind === "custom" : e.kind !== "custom");
    return monthMatch && yearMatch && typeMatch && sourceMatch && kindMatch;
  });

  const sources = Array.from(new Set(entries.map(e => e.source).filter(Boolean))).sort();

  const computedRows = filtered.filter(e => e.computed);
  const excludedCount = filtered.length - computedRows.length;
  const totalIncoming = computedRows.filter(e => e.type === "incoming").reduce((s, e) => s + e.amount, 0);
  const totalOutgoing = computedRows.filter(e => e.type === "outgoing").reduce((s, e) => s + e.amount, 0);
  const balance = totalIncoming - totalOutgoing;

  // BIR total = (BIR - Owner's Capital − BIR - Stocks Inventory) + taxable items of Facebook / Website orders.
  const birCapital = computedRows.filter(isOwnersCapital).reduce((s, e) => s + e.amount, 0);
  const birStocks = computedRows.filter(isStocksInventory).reduce((s, e) => s + e.amount, 0);
  const birTaxableSales = computedRows
    .filter(e => e.kind === "order" && e.source === ORDER_SOURCE)
    .reduce((s, e) => s + (e.taxableAmount ?? 0), 0);
  const birTotal = birCapital - birStocks + birTaxableSales;

  // Optimistic flip; reverts if the save fails (e.g. the DB column isn't added yet).
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const toggleComputed = async (row: Row) => {
    const computed = !row.computed;
    const setRow = (value: boolean) =>
      setEntries(es => es.map(e => (e.id === row.id ? { ...e, computed: value } : e)));
    setRow(computed);
    setTogglingId(row.id);
    const res = await fetch("/api/admin/ledger/compute", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        row.order ? { kind: "order", id: row.order.id, computed } : { kind: "custom", id: row.id, computed }
      ),
    }).catch(() => null);
    setTogglingId(null);
    if (!res?.ok) {
      setRow(!computed);
      const json = await res?.json().catch(() => null);
      toast.error(`Couldn't save: ${json?.error ?? "network error"}`);
    }
  };

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (entry: Row) => {
    setEditing(entry);
    setForm({
      title: entry.title,
      source: entry.source,
      type: entry.type,
      amount: String(entry.amount),
      entry_date: toPHLocal(entry.entry_date),
    });
    setFormError("");
    setModalOpen(true);
  };

  const closeModal = () => { setModalOpen(false); setEditing(null); };

  const set$ = (key: keyof FormState, value: string) =>
    setForm(f => ({ ...f, [key]: value }));

  const save = async () => {
    if (!form.title.trim()) { setFormError("Title is required."); return; }
    if (!form.amount || isNaN(Number(form.amount))) { setFormError("Enter a valid amount."); return; }
    setSaving(true);
    setFormError("");
    const payload = {
      title: form.title.trim(),
      source: form.source.trim(),
      type: form.type,
      amount: Number(form.amount),
      entry_date: form.entry_date ? new Date(form.entry_date + ":00+08:00").toISOString() : new Date().toISOString(),
    };
    const res = await fetch(
      editing ? `/api/admin/ledger/${editing.id}` : "/api/admin/ledger",
      { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }
    );
    const json = await res.json();
    if (!res.ok) { setFormError(json.error ?? "Failed to save."); setSaving(false); return; }
    setSaving(false);
    closeModal();
    load();
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    await fetch(`/api/admin/ledger/${id}`, { method: "DELETE" });
    setDeletingId(null);
    setConfirmId(null);
    load();
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString("en-PH", {
      month: "short", day: "numeric", year: "numeric",
      hour: "2-digit", minute: "2-digit", timeZone: "Asia/Manila",
    });

  const years = Array.from(
    new Set(entries.map(e => new Date(e.entry_date).getFullYear()))
  ).sort((a, b) => b - a);
  if (!years.includes(now.getFullYear())) years.unshift(now.getFullYear());

  const entryToDelete = confirmId ? entries.find(e => e.id === confirmId) : undefined;
  const titleError = formError === "Title is required." ? formError : undefined;
  const amountError = formError === "Enter a valid amount." ? formError : undefined;
  const generalError = formError && !titleError && !amountError ? formError : "";

  const rowOpen = (entry: Row) =>
    entry.order
      ? {
          onClick: () => setViewOrder(entry),
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setViewOrder(entry); }
          },
          tabIndex: 0,
          "aria-label": `View order: ${entry.title}`,
        }
      : {};

  const peso = (n: number) => `₱${n.toLocaleString("en-US")}`;
  const signed = (n: number) => `${n < 0 ? "−" : ""}₱${Math.abs(n).toLocaleString("en-US")}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ledger"
        actions={<Button icon="add" onClick={openNew}>Add entry</Button>}
      />

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total incoming" icon="arrow_downward" tone="success" value={peso(totalIncoming)} />
        <StatCard label="Total outgoing" icon="arrow_upward" tone="danger" value={peso(totalOutgoing)} />
        <StatCard label="Balance" icon="account_balance" tone={balance >= 0 ? "success" : "danger"} value={signed(balance)} />
        <div title="(BIR - Owner's Capital − BIR - Stocks Inventory) + taxable items from Facebook / Website orders">
          <StatCard
            label="BIR total"
            icon="receipt_long"
            tone={birTotal >= 0 ? "success" : "danger"}
            value={signed(birTotal)}
            hint={`${peso(birCapital)} capital − ${peso(birStocks)} stocks + ${peso(birTaxableSales)} taxable sales`}
            className="h-full"
          />
        </div>
      </div>

      {/* Filters */}
      <div role="group" aria-label="Entry kind" className="mb-3 inline-flex max-w-full overflow-x-auto bg-panel border border-line/40 rounded-lg p-0.5">
        {KIND_FILTERS.map(k => (
          <button
            key={k.value}
            type="button"
            aria-pressed={filterKind === k.value}
            onClick={() => setFilterKind(k.value)}
            className={`ui-focus whitespace-nowrap text-[13px] px-3 h-10 sm:h-8 rounded-md transition-colors font-medium ${
              filterKind === k.value ? "bg-primary text-white shadow-sm" : "text-accent/70 hover:text-fg"
            }`}
          >
            {k.label}
          </button>
        ))}
      </div>
      <PageToolbar
        trailing={
          <span className="ui-helper tabular-nums" aria-live="polite">
            {filtered.length} {filtered.length === 1 ? "entry" : "entries"}
            {excludedCount > 0 && ` · ${excludedCount} not computed`}
          </span>
        }
      >
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
          <Select label="BIR period" value={filterBir} onChange={e => setFilterBir(e.target.value)} wrapperClassName="col-span-2 sm:col-span-1 sm:w-auto">
            <option value="all">All BIR and Non BIR Taxable</option>
            {BIR_PERIODS.map(p => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </Select>
          <Select label="Month" value={filterMonth} disabled={filterBir !== "all"} onChange={e => setFilterMonth(e.target.value)}>
            <option value="all">All Months</option>
            {MONTHS.map((m, i) => (
              <option key={i} value={String(i + 1)}>{m}</option>
            ))}
          </Select>
          <Select label="Year" value={filterYear} onChange={e => setFilterYear(e.target.value)}>
            <option value="">All Years</option>
            {years.map(y => (
              <option key={y} value={String(y)}>{y}</option>
            ))}
          </Select>
          <Select label="Type" value={filterType} onChange={e => setFilterType(e.target.value)}>
            <option value="all">All Types</option>
            <option value="incoming">Incoming</option>
            <option value="outgoing">Outgoing</option>
          </Select>
          <Select label="Source" value={filterSource} onChange={e => setFilterSource(e.target.value)}>
            <option value="all">All Source</option>
            {sources.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </div>
      </PageToolbar>

      {/* List */}
      {loading ? (
        <SkeletonRows />
      ) : filtered.length === 0 ? (
        <EmptyState icon="account_balance_wallet" title="No entries for this period" description="Try changing the filters, or add a new entry." />
      ) : (
        <>
          {/* Phones: cards */}
          <ul className="md:hidden space-y-2">
            {filtered.map(entry => (
              <li
                key={entry.id}
                {...rowOpen(entry)}
                className={`ui-focus bg-panel border rounded-lg ${entry.order ? "cursor-pointer" : ""} ${
                  rowBadge(entry)?.card ?? "border-line/20"
                }`}
              >
                <div className={`px-4 py-3 space-y-1.5 ${entry.computed ? "" : "opacity-60"}`}>
                  <p className="font-semibold text-[14px] text-fg break-words"><RowTitle row={entry} /></p>
                  <p className="tabular-nums text-[12px] text-accent/70">
                    {entry.source || "—"} · {formatDate(entry.entry_date)}
                  </p>
                  <div className="flex items-center gap-2">
                    <TypeChip type={entry.type} />
                    <span className={`tabular-nums font-bold text-[14px] ${entry.type === "incoming" ? "text-success" : "text-danger"} ${entry.computed ? "" : "line-through"}`}>
                      {entry.type === "outgoing" ? "−" : "+"}{peso(entry.amount)}
                    </span>
                    {!entry.computed && <span className="ui-helper">Not computed</span>}
                  </div>
                </div>
                <div className="border-t border-line/20 px-2 py-1">
                  <RowActions entry={entry} busy={togglingId === entry.id} onToggle={toggleComputed} onEdit={openEdit} onDelete={r => setConfirmId(r.id)} />
                </div>
              </li>
            ))}
          </ul>

          {/* Tablet+: table (scrolls inside its own wrapper if narrow) */}
          <div className="hidden md:block overflow-x-auto rounded-lg">
            <table className="w-full border-collapse">
              <caption className="sr-only">Ledger entries</caption>
              <thead>
                <tr className="border-b border-line/40">
                  {["Title", "Source", "Type", "Amount", "Date", "Actions"].map((h, i) => (
                    <th key={h} scope="col" className={`text-[13px] font-medium text-accent/70 px-3 py-3 whitespace-nowrap ${i >= 3 ? "text-right" : "text-left"} ${i === 0 ? "w-[240px]" : ""}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(entry => (
                  <tr
                    key={entry.id}
                    {...rowOpen(entry)}
                    className={`ui-focus border-b border-line/15 hover:bg-panel transition-colors ${entry.order ? "cursor-pointer" : ""} ${
                      rowBadge(entry)?.row ?? ""
                    } ${entry.computed ? "" : "[&>td:not(:last-child)]:opacity-50"}`}
                  >
                    <td className="px-3 py-3 font-semibold text-[14px] text-fg max-w-[240px] truncate" title={[rowBadge(entry)?.label, entry.title].filter(Boolean).join(" ")}>
                      <RowTitle row={entry} />
                    </td>
                    <td className="px-3 py-3 tabular-nums text-[13px] text-accent/70 whitespace-nowrap">
                      {entry.source || "—"}
                    </td>
                    <td className="px-3 py-3"><TypeChip type={entry.type} /></td>
                    <td className={`px-3 py-3 tabular-nums font-bold text-[14px] text-right whitespace-nowrap ${
                      entry.type === "incoming" ? "text-success" : "text-danger"
                    } ${entry.computed ? "" : "line-through"}`}>
                      {entry.type === "outgoing" ? "−" : "+"}{peso(entry.amount)}
                    </td>
                    <td className="px-3 py-3 tabular-nums text-[13px] text-accent/70 text-right whitespace-nowrap">
                      {formatDate(entry.entry_date)}
                    </td>
                    <td className="px-3 py-3">
                      <RowActions entry={entry} busy={togglingId === entry.id} onToggle={toggleComputed} onEdit={openEdit} onDelete={r => setConfirmId(r.id)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Order details */}
      {viewOrder?.order && (
        <OrderModal row={viewOrder} order={viewOrder.order} onClose={() => setViewOrder(null)} formatDate={formatDate} />
      )}

      {/* Delete confirmation */}
      <ConfirmDialog
        open={!!entryToDelete}
        onCancel={() => setConfirmId(null)}
        onConfirm={() => confirmId && handleDelete(confirmId)}
        title="Delete this entry?"
        description={entryToDelete ? `"${entryToDelete.title}" will be permanently deleted. This cannot be undone.` : undefined}
        confirmLabel="Delete"
        destructive
        loading={deletingId !== null}
      />

      {/* Entry form */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editing ? "Edit entry" : "Add ledger entry"}
        description={editing ? editing.title : undefined}
        footer={
          <>
            <Button variant="outline" onClick={closeModal} className="max-sm:w-full">Cancel</Button>
            <Button type="submit" form="ledger-entry-form" icon="save" loading={saving} className="max-sm:w-full">
              {saving ? "Saving…" : editing ? "Update" : "Add entry"}
            </Button>
          </>
        }
      >
        <form id="ledger-entry-form" onSubmit={e => { e.preventDefault(); save(); }} className="space-y-4" noValidate>
          <Input
            label="Title"
            required
            value={form.title}
            onChange={e => set$("title", e.target.value)}
            placeholder="e.g. Product Sale, Shipping Fee"
            error={titleError}
            autoFocus
          />
          <Input
            label="Source"
            value={form.source}
            onChange={e => set$("source", e.target.value)}
            placeholder="e.g. GCash, Bank, Customer name"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Type" required value={form.type} onChange={e => set$("type", e.target.value as "incoming" | "outgoing")}>
              <option value="incoming">Incoming</option>
              <option value="outgoing">Outgoing</option>
            </Select>
            <Input
              label="Amount (₱)"
              required
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={form.amount}
              onChange={e => set$("amount", e.target.value)}
              placeholder="0.00"
              error={amountError}
            />
          </div>
          <Input
            label="Date & time"
            type="datetime-local"
            value={form.entry_date ?? ""}
            onChange={e => set$("entry_date", e.target.value)}
          />
          {generalError && <Alert tone="danger">{generalError}</Alert>}
        </form>
      </Modal>
    </div>
  );
}

function OrderModal({
  row, order, onClose, formatDate,
}: {
  row: Row;
  order: Order;
  onClose: () => void;
  formatDate: (iso: string) => string;
}) {
  const shippingFee = orderShippingFee(order);
  const discount = order.discount ?? 0;
  const downPayment = order.down_payment ?? 0;
  const itemsTotal = order.items.reduce((s, it) => s + it.subtotal, 0);
  const grandTotal = order.estimated_total + shippingFee;
  const peso = (n: number) => `₱${n.toLocaleString("en-US")}`;

  const details: [string, string][] = [
    ["Customer", order.name],
    ["Status", order.status],
    ["Order Date", formatDate(order.created_at)],
    ["Payment Date", formatDate(order.payment_date ?? order.created_at)],
    ["Payment Method", order.payment_method || "—"],
    ["Delivery", order.delivery_method || "—"],
    ["Phone", order.phone || "—"],
    ["Email", order.email || "—"],
  ];
  if (order.official_receipt) details.push(["Official Receipt", order.official_receipt]);
  if (order.tracking_number) details.push(["Tracking #", order.tracking_number]);

  return (
    <Modal
      open
      onClose={onClose}
      title={row.kind === "dp" ? "Pre-order down payment" : `${order.status[0].toUpperCase()}${order.status.slice(1)} order`}
      description={row.title}
      footer={
        <>
          <Button variant="outline" onClick={onClose} className="max-sm:w-full">Close</Button>
          <Button href={`/admin/orders/${order.id}`} icon="open_in_new" className="max-sm:w-full">Open order</Button>
        </>
      }
    >
      <div className="space-y-5">
        <dl className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-x-4 gap-y-3">
          {details.map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="ui-helper">{k}</dt>
              <dd className="text-[14px] text-fg break-words">{v}</dd>
            </div>
          ))}
        </dl>

        <div>
          <p className="ui-label mb-1.5">Items</p>
          <div className="border border-line/30 rounded-md divide-y divide-line/20">
            {order.items.map((it, i) => (
              <div key={i} className="flex items-center justify-between gap-3 px-3 py-2 text-[14px]">
                <span className="text-fg min-w-0 break-words">{it.product} <span className="text-accent/70">×{it.qty}</span></span>
                <span className="tabular-nums text-fg whitespace-nowrap">{peso(it.subtotal)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-1.5 tabular-nums text-[13px]">
          <div className="flex justify-between text-accent/70"><span>Items</span><span>{peso(itemsTotal)}</span></div>
          {discount > 0 && <div className="flex justify-between text-accent/70"><span>Discount</span><span>−{peso(discount)}</span></div>}
          {shippingFee > 0 && <div className="flex justify-between text-accent/70"><span>Shipping Fee</span><span>{peso(shippingFee)}</span></div>}
          <div className="flex justify-between text-fg font-semibold"><span>Total</span><span>{peso(grandTotal)}</span></div>
          {downPayment > 0 && (
            <div className={`flex justify-between ${row.kind === "dp" ? "text-warning font-semibold" : "text-accent/70"}`}>
              <span>Down Payment</span><span>{peso(downPayment)}</span>
            </div>
          )}
          {row.kind === "dp" && (
            <div className="flex justify-between text-accent/70">
              <span>Remaining Balance</span><span>{peso(Math.max(0, grandTotal - downPayment))}</span>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
