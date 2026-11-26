"use client";

import { useEffect, useState } from "react";
import { effectivePrice } from "@/lib/sale";
import TaxableToggle from "./_taxable-toggle";
import { Alert, Button, FormGrid, IconButton, Input, Modal, Select, Textarea } from "@/components/admin/ui";
import type { DbProduct, Order, OrderStatus } from "@/lib/supabase";
import {
  ALL_STATUSES,
  DELIVERY_METHODS,
  PAYMENT_METHODS,
  ProductCombobox,
  fromPHLocal,
  toPHLocal,
} from "./_form";

type ItemRow = {
  product_id: string;
  product: string;
  qty: string;
  unit_price: string;
  subtotal: string;
  /** Item-level taxable override; null = follow the product. */
  taxable: boolean | null;
};


const toRows = (order: Order): ItemRow[] =>
  (order.items ?? []).map((it) => ({
    product_id: it.product_id ?? "",
    product: it.product ?? "",
    qty: String(it.qty ?? 1),
    unit_price: String(it.unit_price ?? 0),
    subtotal: String(it.subtotal ?? 0),
    taxable: typeof it.taxable === "boolean" ? it.taxable : null,
  }));

// A stored value that isn't in the preset list (e.g. legacy data) still needs to
// be selectable, otherwise the <select> would silently blank it out on save.
const withCurrent = (options: string[], current: string) =>
  current && !options.includes(current) ? [current, ...options] : options;

export function OrderQuickEditModal({
  order,
  onClose,
  onSaved,
}: {
  order: Order;
  onClose: () => void;
  onSaved: (updated: Order) => void;
}) {
  const [products, setProducts] = useState<DbProduct[]>([]);
  const [receipt, setReceipt] = useState(order.official_receipt ?? "");
  const [status, setStatus] = useState<OrderStatus>(order.status);
  // Unlinked = the admin picked a payment date; linked = still "same as order date".
  const [paymentLinked, setPaymentLinked] = useState(!order.payment_date);
  const [paymentDate, setPaymentDate] = useState(toPHLocal(order.payment_date ?? order.created_at));
  const [paymentMethod, setPaymentMethod] = useState(order.payment_method ?? "");
  const [deliveryMethod, setDeliveryMethod] = useState(order.delivery_method ?? "");
  const [shippingFee, setShippingFee] = useState(order.shipping_fee != null ? String(order.shipping_fee) : "");
  const [tracking, setTracking] = useState(order.tracking_number ?? "");
  const [downPayment, setDownPayment] = useState(order.down_payment ? String(order.down_payment) : "");
  const [items, setItems] = useState<ItemRow[]>(() => toRows(order));
  const [notes, setNotes] = useState<string[]>(Array.isArray(order.notes) ? order.notes : []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/products")
      .then((r) => (r.ok ? r.json() : []))
      .then(setProducts)
      .catch(() => {});
  }, []);

  const setItem = (i: number, key: keyof ItemRow, value: string) =>
    setItems((prev) => {
      const next = [...prev];
      const updated = { ...next[i], [key]: value };
      if (key === "qty" || key === "unit_price") {
        const qty = parseFloat(updated.qty) || 0;
        const price = parseFloat(updated.unit_price) || 0;
        if (qty > 0 && price > 0) updated.subtotal = String(qty * price);
      }
      next[i] = updated;
      return next;
    });

  const selectProduct = (i: number, productId: string) => {
    const p = products.find((x) => x.id === productId);
    setItems((prev) => {
      const next = [...prev];
      const qty = parseFloat(next[i].qty) || 1;
      const price = p ? effectivePrice(p) : 0;
      next[i] = {
        product_id: productId,
        product: p?.name ?? "",
        qty: String(qty),
        unit_price: String(price),
        subtotal: String(qty * price),
        taxable: null,
      };
      return next;
    });
  };

  const itemsChanged = JSON.stringify(items) !== JSON.stringify(toRows(order));
  const itemsSubtotal = items.reduce((s, it) => s + (parseFloat(it.subtotal) || 0), 0);
  const total = Math.max(0, itemsSubtotal - (order.discount ?? 0));

  const isPickup = deliveryMethod === "Pickup";
  const invalid =
    (!isPickup && shippingFee.trim() !== "" && !(Number(shippingFee) >= 0)) ||
    (downPayment.trim() !== "" && !(Number(downPayment) >= 0)) ||
    items.length === 0 ||
    items.some((it) => !it.product.trim() || !(parseInt(it.qty) >= 1));

  const save = async () => {
    if (invalid) return;
    setSaving(true);
    setError(null);

    const body: Record<string, unknown> = {
      official_receipt: receipt.trim() || null,
      status,
      payment_method: paymentMethod || null,
      delivery_method: deliveryMethod || null,
      shipping_fee: isPickup || shippingFee.trim() === "" ? null : Number(shippingFee),
      tracking_number: tracking.trim() || null,
      down_payment: Number(downPayment) || 0,
      notes: notes.map((n) => n.trim()).filter(Boolean),
    };
    if (!paymentLinked && paymentDate) body.payment_date = fromPHLocal(paymentDate);
    // Only touch items/total when they were edited — the API re-syncs stock on any items write.
    if (itemsChanged) {
      body.items = items.map((it) => ({
        product_id: it.product_id || null,
        product: it.product,
        qty: parseInt(it.qty) || 1,
        unit_price: parseFloat(it.unit_price) || 0,
        subtotal: parseFloat(it.subtotal) || 0,
        ...(it.taxable !== null ? { taxable: it.taxable } : {}),
      }));
      body.estimated_total = total;
    }

    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Failed to save changes.");

      // The PATCH response has no thumbnails (they're attached on list reads), so
      // carry them over from the product list / the previous row.
      const updated = json as Order;
      const imageFor = (id?: string | null) => {
        if (!id) return null;
        const p = products.find((x) => x.id === id);
        return p ? (p.main_image ?? (p.image || null)) : (order.items.find((it) => it.product_id === id)?.image ?? null);
      };
      onSaved({ ...updated, items: (updated.items ?? []).map((it) => ({ ...it, image: imageFor(it.product_id) })) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Quick edit"
      description={`${order.order_number != null ? `#${order.order_number} · ` : ""}${order.name}`}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={save} loading={saving} disabled={invalid}>{saving ? "Saving…" : "Save changes"}</Button>
        </>
      }
    >
      <div className="space-y-6">
        {error && <Alert tone="danger">{error}</Alert>}

        <FormGrid>
          <Input label="Official receipt" value={receipt} onChange={(e) => setReceipt(e.target.value)} placeholder="OR number" />
          <Input label="Tracking number" value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="Waybill / tracking no." />
          <Input
            label="Payment date & time"
            type="datetime-local"
            value={paymentDate}
            onChange={(e) => { setPaymentLinked(false); setPaymentDate(e.target.value); }}
          />
          <Select label="Payment method" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
            <option value="">Select…</option>
            {withCurrent(PAYMENT_METHODS, paymentMethod).map((m) => <option key={m} value={m}>{m}</option>)}
          </Select>
          <Select
            label="Delivery method"
            value={deliveryMethod}
            onChange={(e) => setDeliveryMethod(e.target.value)}
            wrapperClassName={isPickup ? "sm:col-span-2" : ""}
          >
            <option value="">Select…</option>
            {withCurrent(DELIVERY_METHODS, deliveryMethod).map((m) => <option key={m} value={m}>{m}</option>)}
          </Select>
          {!isPickup && (
            <Input
              label="Shipping fee (₱)"
              type="number"
              min="0"
              value={shippingFee}
              onChange={(e) => setShippingFee(e.target.value)}
              placeholder="TBA"
              error={shippingFee.trim() !== "" && !(Number(shippingFee) >= 0) ? "Enter 0 or more." : undefined}
            />
          )}
          <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)}>
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </Select>
          <Input
            label="Down payment (₱)"
            type="number"
            min="0"
            value={downPayment}
            onChange={(e) => setDownPayment(e.target.value)}
            placeholder="0"
            error={downPayment.trim() !== "" && !(Number(downPayment) >= 0) ? "Enter 0 or more." : undefined}
          />
        </FormGrid>

        {/* Items */}
        <section aria-labelledby="qe-items">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 id="qe-items" className="ui-card-title">Items</h3>
            <Button
              variant="outline"
              size="sm"
              icon="add"
              onClick={() => setItems((prev) => [...prev, { product_id: "", product: "", qty: "1", unit_price: "", subtotal: "", taxable: null }])}
            >
              Add item
            </Button>
          </div>
          <div className="space-y-3">
            {items.map((item, i) => (
              <div key={i} className="relative space-y-3 rounded-lg border border-line/30 bg-canvas p-3" style={{ zIndex: items.length - i }}>
                <ProductCombobox
                  value={item.product_id}
                  onChange={(id) => selectProduct(i, id)}
                  products={products}
                  fallbackLabel={item.product}
                />
                <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[5rem_1fr_1fr_auto]">
                  <Input label="Qty" type="number" min="1" value={item.qty} onChange={(e) => setItem(i, "qty", e.target.value)} className="text-center" />
                  <Input label="Unit price (₱)" type="number" min="0" placeholder="0" value={item.unit_price} onChange={(e) => setItem(i, "unit_price", e.target.value)} />
                  <div>
                    <p className="ui-label mb-1.5">Subtotal</p>
                    <p className="flex h-9 items-center text-[14px] font-bold tabular-nums text-primary">₱{(parseFloat(item.subtotal) || 0).toLocaleString()}</p>
                  </div>
                  <div className="flex justify-end">
                    <IconButton
                      icon="delete"
                      label={`Remove item ${i + 1}`}
                      onClick={() => setItems((prev) => prev.filter((_, idx) => idx !== i))}
                      disabled={items.length === 1}
                    />
                  </div>
                </div>
                <TaxableToggle
                  value={item.taxable}
                  productDefault={products.find((p) => p.id === item.product_id)?.taxable ?? false}
                  onChange={(v) => setItems((prev) => prev.map((r, idx) => (idx === i ? { ...r, taxable: v } : r)))}
                />
              </div>
            ))}
          </div>
          {itemsChanged && (
            <div className="mt-3 flex items-baseline justify-between border-t border-line/20 pt-3">
              <span className="ui-label">New total{(order.discount ?? 0) > 0 ? " (after discount)" : ""}</span>
              <span className="text-[18px] font-semibold tabular-nums text-primary">₱{total.toLocaleString()}</span>
            </div>
          )}
        </section>

        {/* Notes */}
        <section aria-labelledby="qe-notes">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 id="qe-notes" className="ui-card-title">Order notes</h3>
            <Button variant="outline" size="sm" icon="add" onClick={() => setNotes((prev) => [...prev, ""])}>Add note</Button>
          </div>
          {notes.length === 0 ? (
            <p className="ui-helper">No notes yet.</p>
          ) : (
            <div className="space-y-3">
              {notes.map((note, i) => (
                <div key={i} className="flex items-start gap-2">
                  <Textarea
                    label={`Note ${i + 1}`}
                    wrapperClassName="flex-1"
                    value={note}
                    onChange={(e) => setNotes((prev) => prev.map((n, idx) => (idx === i ? e.target.value : n)))}
                    rows={2}
                    placeholder="Write a note…"
                    className="resize-y"
                  />
                  <IconButton
                    icon="delete"
                    label={`Remove note ${i + 1}`}
                    className="mt-6"
                    onClick={() => setNotes((prev) => prev.filter((_, idx) => idx !== i))}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </Modal>
  );

}
