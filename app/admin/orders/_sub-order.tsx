"use client";

import { useEffect, useRef, useState } from "react";
import { useShippingQuote } from "@/components/AreaFields";
import { POUCH_LABEL } from "@/lib/shipping";
import type { LinkedItem } from "@/lib/supabase";
import { Button, Card, CardHeader, FormGrid, IconButton, Input, Select, cx } from "@/components/admin/ui";

/**
 * A sub order ("Batch n"): a group of the order's items with its own delivery method and fee,
 * shipped on its own. It goes to the order's shipping address; its J&T rate is
 * worked out from the items inside it, including items linked from the customer's other orders.
 */
export type SubOrder = {
  id: string;
  /** "Batch 1", "Batch 2"… — set from the position, not typed. */
  name: string;
  delivery_method: string;
  /** Kept as typed. Empty = TBA. */
  shipping_fee: string;
  /** This batch's waybill / tracking number. */
  tracking_number: string;
  /** This batch's own status (same values as an order's). */
  status: string;
  /** Items of the customer's other orders that ship in this batch. */
  linked: LinkedItem[];
};

export const newSubOrder = (n: number, deliveryMethod: string, status: string): SubOrder => ({
  id: `sub_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
  name: `Batch ${n}`,
  delivery_method: deliveryMethod,
  shipping_fee: "",
  tracking_number: "",
  status,
  linked: [],
});

/** An item on another order that can still be added to a batch. */
export type LinkCandidate = {
  key: string;
  order_id: string;
  item_id: string;
  order_number: number | null;
  product: string;
  /** Units not yet in anyone's batch. */
  available: number;
};

/** A link already in this batch, resolved against its order. */
export type LinkedRow = {
  key: string;
  order_id: string;
  item_id: string;
  order_number: number | null;
  product: string;
  qty: number;
  /** Most this link can be raised to. */
  max: number;
  /** The item is gone from its order. */
  missing: boolean;
};

export default function SubOrderCard({
  index,
  sub,
  onChange,
  onRemove,
  provinceId,
  cityId,
  quoteItems,
  goodsValue,
  itemsKey,
  deliveryMethods,
  statuses,
  jnt,
  isDropTarget,
  onDragOver,
  onDragLeave,
  onDrop,
  onAddItem,
  itemCount,
  subtotal,
  canLink,
  candidates,
  linkedRows,
  onAddLink,
  onLinkQty,
  onRemoveLink,
  children,
}: {
  index: number;
  sub: SubOrder;
  onChange: (patch: Partial<SubOrder>) => void;
  onRemove: () => void;
  provinceId: string;
  cityId: string;
  /** Own items plus linked items — everything that weighs on this batch's rate. */
  quoteItems: { product_id: string; qty: number }[];
  goodsValue: number;
  /** Changes whenever the items in this group change, so the fee is recomputed. */
  itemsKey: string;
  deliveryMethods: string[];
  /** Status choices (the same list as an order's). */
  statuses: string[];
  jnt: string;
  isDropTarget: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
  onAddItem: () => void;
  /** Own items + linked items. */
  itemCount: number;
  subtotal: number;
  /** A customer is picked, so their other orders are known. */
  canLink: boolean;
  candidates: LinkCandidate[];
  linkedRows: LinkedRow[];
  onAddLink: (c: LinkCandidate, qty: number) => void;
  onLinkQty: (key: string, qty: number) => void;
  onRemoveLink: (key: string) => void;
  children: React.ReactNode;
}) {
  const pickup = sub.delivery_method === "Pickup";
  const q = useShippingQuote({
    enabled: sub.delivery_method === jnt,
    provinceId,
    cityId,
    items: quoteItems,
    goodsValue,
  });

  // A new rate fills the fee unless the admin typed one since the items last changed.
  // A fee already saved on the sub order is left alone until its items change.
  const manual = useRef(!!sub.shipping_fee);
  const firstKey = useRef(true);
  useEffect(() => {
    if (firstKey.current) { firstKey.current = false; return; }
    manual.current = false;
  }, [itemsKey]);
  useEffect(() => {
    if (q.quote && !manual.current) onChange({ shipping_fee: String(q.quote.fee) });
    // Only a new quote fills the fee.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.quote]);

  // The "add an item from another order" picker.
  const [pick, setPick] = useState("");
  const [pickQty, setPickQty] = useState("1");
  const picked = candidates.find((c) => c.key === pick) ?? candidates[0];
  const addLink = () => {
    if (!picked) return;
    const qty = Math.max(1, Math.min(picked.available, parseInt(pickQty) || 1));
    onAddLink(picked, qty);
    setPick("");
    setPickQty("1");
  };

  return (
    <Card className={cx(isDropTarget && "ring-2 ring-primary")}>
      <CardHeader
        title={`Batch ${index + 1}`}
        description="Ships separately, with its own delivery fee and tracking number."
        actions={
          <IconButton
            icon="delete"
            label={`Remove batch ${index + 1} (its items go back to the main order)`}
            onClick={onRemove}
          />
        }
      />

      <FormGrid cols={3} className="lg:grid-cols-4">
        <Select label="Status" value={sub.status} onChange={(e) => onChange({ status: e.target.value })}>
          {statuses.map((st) => <option key={st} value={st}>{st.charAt(0).toUpperCase() + st.slice(1)}</option>)}
        </Select>
        <Select
          label="Delivery method"
          value={sub.delivery_method}
          onChange={(e) => {
            manual.current = false;
            onChange({ delivery_method: e.target.value, ...(e.target.value === "Pickup" ? { shipping_fee: "" } : {}) });
          }}
        >
          <option value="">Select…</option>
          {deliveryMethods.map((m) => <option key={m} value={m}>{m}</option>)}
        </Select>
        {!pickup && (
          <div>
            <Input
              label="Delivery fee (₱)"
              type="number"
              min="0"
              placeholder="TBA"
              value={sub.shipping_fee}
              onChange={(e) => { manual.current = true; onChange({ shipping_fee: e.target.value }); }}
              helper={
                sub.delivery_method === jnt && !q.error
                  ? q.loading ? "Getting J&T rate…"
                    : q.quote ? [
                        `J&T rate ₱${q.quote.fee.toLocaleString()}`,
                        q.quote.pouch ? `${POUCH_LABEL[q.quote.pouch]} pouch` : `${q.quote.weight || 1} kg`,
                      ].join(" · ")
                    : !cityId ? "Pick the shipping province and city to get the J&T rate."
                    : itemCount === 0 ? "Drag items here to get the J&T rate."
                    : "Add products to get the J&T rate."
                  : undefined
              }
            />
            {sub.delivery_method === jnt && q.error && (
              <p className="mt-1.5 flex items-start gap-1 text-[12px] text-warning">
                <span className="material-symbols-outlined mt-px text-[14px]" aria-hidden>warning</span>
                {q.error} Enter the fee manually.
              </p>
            )}
          </div>
        )}
        {!pickup && (
          <Input
            label="Tracking number"
            value={sub.tracking_number}
            onChange={(e) => onChange({ tracking_number: e.target.value })}
            placeholder="Waybill / tracking no."
          />
        )}
      </FormGrid>

      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={cx(
          "mt-4 space-y-3 rounded-lg border-2 border-dashed p-3 transition-colors",
          isDropTarget ? "border-primary bg-primary/5" : "border-line/40"
        )}
      >
        {children === null || (Array.isArray(children) && children.length === 0) ? (
          <p className="py-3 text-center text-[13px] text-accent/60">
            Drag items here from another batch, or use “Move to” on an item.
          </p>
        ) : null}
        {children}
        <div className="flex items-center justify-between gap-3 pt-1">
          <Button variant="outline" size="sm" icon="add" onClick={onAddItem}>Add item</Button>
          <span className="text-[14px] tabular-nums text-accent/70">
            Items subtotal <span className="font-semibold text-fg">₱{subtotal.toLocaleString()}</span>
          </span>
        </div>
      </div>

      {/* Items of the customer's other orders that ride in this batch. */}
      <div className="mt-4 rounded-lg border border-line/30 p-3">
        <p className="ui-label">Items from other orders</p>
        <p className="ui-helper mt-0.5">
          These stay on their own orders and are billed there. They ship in this batch, so this batch&apos;s delivery fee covers them.
        </p>

        {linkedRows.length > 0 && (
          <ul className="mt-3 space-y-2">
            {linkedRows.map((r) => (
              <li key={r.key} className="flex flex-wrap items-center gap-2 text-[14px]">
                <span className="min-w-0 flex-1">
                  <span className="text-accent/70">Order {r.order_number != null ? `#${r.order_number}` : ""} · </span>
                  {r.missing ? <span className="text-warning">item no longer on its order</span> : r.product}
                </span>
                {!r.missing && (
                  <label className="flex items-center gap-2 text-[13px] text-accent/70">
                    Qty
                    <input
                      type="number"
                      min={1}
                      max={r.max}
                      value={r.qty}
                      onChange={(e) => onLinkQty(r.key, Math.max(1, Math.min(r.max, parseInt(e.target.value) || 1)))}
                      className="ui-focus h-9 w-20 rounded-md border border-line/60 bg-transparent px-2 text-center"
                    />
                    <span className="text-accent/60">of {r.max}</span>
                  </label>
                )}
                <IconButton icon="close" label={`Remove ${r.product || "item"} from this batch`} onClick={() => onRemoveLink(r.key)} />
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3">
          {!canLink ? (
            <p className="ui-helper">Select a customer to link items from their other orders.</p>
          ) : candidates.length === 0 ? (
            <p className="ui-helper">No other items from this customer are available to add.</p>
          ) : (
            <div className="flex flex-wrap items-end gap-2">
              <Select
                label="Add an item"
                wrapperClassName="min-w-0 flex-1 basis-64"
                value={picked?.key ?? ""}
                onChange={(e) => { setPick(e.target.value); setPickQty("1"); }}
              >
                {candidates.map((c) => (
                  <option key={c.key} value={c.key}>
                    Order {c.order_number != null ? `#${c.order_number}` : ""} · {c.product} ({c.available} available)
                  </option>
                ))}
              </Select>
              <Input
                label="Qty"
                type="number"
                min="1"
                max={picked?.available}
                value={pickQty}
                onChange={(e) => setPickQty(e.target.value)}
                wrapperClassName="w-24"
                className="text-center"
              />
              <Button variant="outline" icon="add" onClick={addLink}>Add to batch</Button>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
