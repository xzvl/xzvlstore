import type { Order, OrderItem } from "@/lib/supabase";

/** A fresh, stable id for an order item (links between orders point at it). */
export const newItemId = () => `it_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** A linked item, resolved against the order it belongs to. */
export type ResolvedLink = {
  order_id: string;
  order_number: number | null;
  item_id: string;
  product_id: string | null;
  product: string;
  qty: number;
  unit_price: number;
  image?: string | null;
  slug?: string | null;
};

/** One delivery of an order: the main order, or one of its sub orders ("Batch n"). */
export type OrderBatch = {
  id: string;
  /** "Main order", "Batch 1", "Batch 2"… (batches are numbered by position). */
  label: string;
  main: boolean;
  delivery_method: string | null;
  shipping_fee: number | null;
  tracking_number: string | null;
  /** The batch's status. The main order's is the order's own status. */
  status: string;
  items: OrderItem[];
  /** Items of the customer's OTHER orders that ship in this batch. They stay on (and are billed with) their own order. */
  linked: ResolvedLink[];
};

/**
 * Splits an order into its deliveries. Returns null when the order has no sub orders,
 * so callers can keep rendering the plain single list. Groups with nothing in them are left out.
 * `lookup` (order id → order) resolves linked items; links that can't be found are skipped.
 */
export function orderBatches(
  order: Pick<Order, "items" | "sub_orders" | "delivery_method" | "shipping_fee" | "tracking_number" | "status">,
  lookup?: Map<string, Order>
): OrderBatch[] | null {
  const saved = Array.isArray(order.sub_orders) ? order.sub_orders : [];
  const subs = saved.filter((s) => s.id !== "main");
  if (subs.length === 0) return null;

  const subIds = new Set(subs.map((s) => s.id));
  const mainInfo = saved.find((s) => s.id === "main");
  const resolve = (links: { order_id: string; item_id: string; qty: number }[] | undefined): ResolvedLink[] =>
    (links ?? []).flatMap((l) => {
      const o = lookup?.get(l.order_id);
      const it = o?.items.find((x) => x.item_id === l.item_id);
      if (!o || !it) return [];
      return [{
        order_id: o.id,
        order_number: o.order_number,
        item_id: l.item_id,
        product_id: it.product_id ?? null,
        product: it.product,
        qty: l.qty,
        unit_price: it.unit_price,
        image: it.image,
        slug: it.slug,
      }];
    });

  const groups: OrderBatch[] = [
    {
      id: "main",
      label: "Main order",
      main: true,
      delivery_method: mainInfo?.delivery_method ?? order.delivery_method,
      shipping_fee: mainInfo ? mainInfo.shipping_fee : order.shipping_fee,
      tracking_number: order.tracking_number,
      status: order.status,
      // An item pointing at a batch that no longer exists falls back to the main order.
      items: order.items.filter((it) => !it.sub_order_id || !subIds.has(it.sub_order_id)),
      linked: [],
    },
    ...subs.map((s, n) => ({
      id: s.id,
      label: `Batch ${n + 1}`,
      main: false,
      delivery_method: s.delivery_method,
      shipping_fee: s.shipping_fee,
      tracking_number: s.tracking_number ?? null,
      status: s.status || order.status,
      items: order.items.filter((it) => it.sub_order_id === s.id),
      linked: resolve(s.linked_items),
    })),
  ];
  return groups.filter((g) => g.items.length > 0 || g.linked.length > 0);
}

/** An item of this order that ships in a batch owned by another order. */
export type InboundLink = {
  owner_id: string;
  owner_number: number | null;
  batch_label: string;
  delivery_method: string | null;
  shipping_fee: number | null;
  tracking_number: string | null;
  /** The status of that batch. */
  status: string;
  qty: number;
};

/**
 * The items of `order` that another order's batch carries, keyed by item id.
 * Delivery info is read from that batch every time, so both orders always agree.
 */
export function inboundLinks(order: Pick<Order, "id">, all: Order[]): Map<string, InboundLink[]> {
  const out = new Map<string, InboundLink[]>();
  for (const o of all) {
    if (o.id === order.id) continue;
    const subs = (Array.isArray(o.sub_orders) ? o.sub_orders : []).filter((s) => s.id !== "main");
    subs.forEach((s, n) => {
      for (const l of s.linked_items ?? []) {
        if (l.order_id !== order.id) continue;
        out.set(l.item_id, [
          ...(out.get(l.item_id) ?? []),
          {
            owner_id: o.id,
            owner_number: o.order_number,
            batch_label: `Batch ${n + 1}`,
            delivery_method: s.delivery_method,
            shipping_fee: s.shipping_fee,
            tracking_number: s.tracking_number ?? null,
            status: s.status || o.status,
            qty: l.qty,
          },
        ]);
      }
    });
  }
  return out;
}

/** "Free" for pickup, "TBA" while the fee isn't set, otherwise the amount. */
export function batchFeeText(b: Pick<OrderBatch, "delivery_method" | "shipping_fee">): string {
  if (b.delivery_method === "Pickup") return "Free";
  return b.shipping_fee != null ? `₱${b.shipping_fee.toLocaleString()}` : "TBA";
}

/** Order statuses whose items can still be put into another order's batch. */
export const LINKABLE_STATUS_BLOCKED = new Set(["cancelled", "refunded", "completed"]);
