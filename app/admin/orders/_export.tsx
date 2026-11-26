"use client";

import { useState } from "react";
import * as XLSX from "xlsx";
import type { Order } from "@/lib/supabase";
import { fullAddress } from "./page";

import { Alert, Button, Checkbox, Modal, cx } from "@/components/admin/ui";

export type ExportFormat = "xlsx" | "csv";
export type ExportMode = "orders" | "products";

// ─── Field definitions ─────────────────────────────────────────────────────

const ORDER_FIELDS: { key: string; label: string }[] = [
  { key: "name", label: "Name" },
  { key: "address", label: "Full Address" },
  { key: "phone", label: "Phone" },
  { key: "location", label: "Location" },
  { key: "date", label: "Date" },
  { key: "products", label: "Product(s)" },
  { key: "quantity", label: "Quantity" },
  { key: "subtotal", label: "Sub Total" },
];

const PRODUCT_FIELDS: { key: string; label: string }[] = [
  { key: "product", label: "Product Name" },
  { key: "quantity", label: "Total Quantity" },
  { key: "subtotal", label: "Sub Total" },
];

function fieldsForMode(mode: ExportMode) {
  return mode === "orders" ? ORDER_FIELDS : PRODUCT_FIELDS;
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-PH", {
    year: "numeric", month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit", timeZone: "Asia/Manila",
  });
}

// Items belonging to an order, narrowed to the currently active product filter (if any) —
// so the export only reflects the products being filtered on the page.
function relevantItems(order: Order, productFilter: string) {
  return productFilter === "all" ? order.items : order.items.filter((it) => it.product === productFilter);
}

// ─── Row builders ───────────────────────────────────────────────────────────

function buildOrderRows(orders: Order[], fields: string[], productFilter: string) {
  const activeFields = ORDER_FIELDS.filter((f) => fields.includes(f.key));
  const header = activeFields.map((f) => f.label);
  const rows = orders.map((o) => {
    const items = relevantItems(o, productFilter);
    const values: Record<string, string | number> = {
      name: o.name,
      address: fullAddress(o),
      phone: o.phone,
      location: o.location,
      date: fmtDate(o.created_at),
      products: items.map((it) => `${it.product} x${it.qty}`).join("; "),
      quantity: items.reduce((s, it) => s + it.qty, 0),
      subtotal: items.reduce((s, it) => s + it.subtotal, 0),
    };
    return activeFields.map((f) => values[f.key]);
  });
  return { header, rows };
}

function buildProductRows(orders: Order[], fields: string[], productFilter: string) {
  const agg = new Map<string, { qty: number; subtotal: number }>();
  for (const o of orders) {
    for (const it of relevantItems(o, productFilter)) {
      const cur = agg.get(it.product) ?? { qty: 0, subtotal: 0 };
      cur.qty += it.qty;
      cur.subtotal += it.subtotal;
      agg.set(it.product, cur);
    }
  }
  const activeFields = PRODUCT_FIELDS.filter((f) => fields.includes(f.key));
  const header = activeFields.map((f) => f.label);
  const rows = Array.from(agg.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([product, { qty, subtotal }]) => {
      const values: Record<string, string | number> = { product, quantity: qty, subtotal };
      return activeFields.map((f) => values[f.key]);
    });
  return { header, rows };
}

// ─── File writers ───────────────────────────────────────────────────────────

function toCsv(header: string[], rows: (string | number)[][]): string {
  const esc = (v: string | number) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [header, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
}

function downloadCsv(filename: string, header: string[], rows: (string | number)[][]) {
  const csv = toCsv(header, rows);
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function downloadXlsx(filename: string, header: string[], rows: (string | number)[][], sheetName: string) {
  const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename);
}

function runExport(opts: {
  orders: Order[];
  mode: ExportMode;
  format: ExportFormat;
  fields: string[];
  productFilter: string;
}) {
  const { orders, mode, format, fields, productFilter } = opts;
  const { header, rows } =
    mode === "orders"
      ? buildOrderRows(orders, fields, productFilter)
      : buildProductRows(orders, fields, productFilter);

  const stamp = new Date().toISOString().slice(0, 10);
  const base = `orders-${mode === "orders" ? "list" : "product-summary"}-${stamp}`;

  if (format === "csv") downloadCsv(`${base}.csv`, header, rows);
  else downloadXlsx(`${base}.xlsx`, header, rows, mode === "orders" ? "Orders" : "Products");
}

// ─── Modal ──────────────────────────────────────────────────────────────────

export function ExportOrdersModal({
  open,
  onClose,
  orders,
  productFilter,
}: {
  open: boolean;
  onClose: () => void;
  orders: Order[];
  productFilter: string;
}) {
  const [format, setFormat] = useState<ExportFormat>("xlsx");
  const [mode, setMode] = useState<ExportMode>("orders");
  const [orderFields, setOrderFields] = useState<string[]>(ORDER_FIELDS.map((f) => f.key));
  const [productFields, setProductFields] = useState<string[]>(PRODUCT_FIELDS.map((f) => f.key));


  const selected = mode === "orders" ? orderFields : productFields;
  const setSelected = mode === "orders" ? setOrderFields : setProductFields;

  const toggleField = (key: string) => {
    setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleExport = () => {
    if (selected.length === 0 || orders.length === 0) return;
    runExport({ orders, mode, format, fields: selected, productFilter });
    onClose();
  };

  const choice = (active: boolean) =>
    cx(
      "ui-focus rounded-md border px-4 text-left transition-colors",
      active ? "border-primary bg-primary/10 text-primary" : "border-line/60 text-fg hover:bg-fg/[0.05]"
    );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Export orders"
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button icon="download" onClick={handleExport} disabled={selected.length === 0 || orders.length === 0}>Export</Button>
        </>
      }
    >
      <div className="space-y-5">
        <p className="text-[14px] text-accent/80">
          Exports the <span className="font-medium text-fg">{orders.length}</span> order{orders.length === 1 ? "" : "s"} matching your current filters.
        </p>
        {productFilter !== "all" && (
          <Alert tone="info">Only “{productFilter}” line items will be included.</Alert>
        )}

        <fieldset>
          <legend className="ui-label mb-1.5">File format</legend>
          <div className="grid grid-cols-2 gap-2">
            {(["xlsx", "csv"] as ExportFormat[]).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={format === f}
                onClick={() => setFormat(f)}
                className={cx(choice(format === f), "h-11 text-center text-[14px] font-medium sm:h-9")}
              >
                {f === "xlsx" ? "Excel (.xlsx)" : "CSV (.csv)"}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="ui-label mb-1.5">Export as</legend>
          <div className="space-y-2">
            {([
              ["orders", "Order list", "One row per order — customer, shipping & order details."],
              ["products", "Product summary", "Totals combined across all orders, one row per product."],
            ] as [ExportMode, string, string][]).map(([m, title, desc]) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={cx(choice(mode === m), "w-full py-3")}>
                <span className="block text-[14px] font-medium">{title}</span>
                <span className="mt-0.5 block text-[12px] text-accent/70">{desc}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="ui-label mb-1.5">Columns to include</legend>
          <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
            {fieldsForMode(mode).map((f) => (
              <Checkbox key={f.key} label={f.label} checked={selected.includes(f.key)} onChange={() => toggleField(f.key)} />
            ))}
          </div>
          {selected.length === 0 && (
            <p role="alert" className="mt-2 text-[12px] text-danger">Select at least one column.</p>
          )}
        </fieldset>
      </div>
    </Modal>
  );
}

