import { randomUUID } from "crypto";
import { supabase, type Order, type SubOrderInfo } from "@/lib/supabase";

// Escapes LIKE wildcards so an email like "a_b@x.com" matches only itself.
const likeExact = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** All orders of one customer: by customer_id, or by email for guest/admin-made orders without one. */
export async function ordersOfCustomer(customerId: string | null, email: string | null): Promise<Order[]> {
  const queries = [];
  if (customerId) queries.push(supabase.from("orders").select("*").eq("customer_id", customerId));
  if (email) {
    let q = supabase.from("orders").select("*").ilike("email", likeExact(email));
    if (customerId) q = q.is("customer_id", null);
    queries.push(q);
  }
  const results = await Promise.all(queries);
  const failed = results.find((r) => r.error);
  if (failed?.error) throw new Error(failed.error.message);
  const seen = new Map<string, Order>();
  for (const r of results) for (const o of (r.data ?? []) as Order[]) seen.set(o.id, o);
  return Array.from(seen.values());
}

/**
 * Gives every item that has no item_id one, and saves it. Links between orders point at
 * item ids, and orders from before this feature don't have them. Only adds an id — nothing
 * else on the order changes. Returns the orders with their ids filled in.
 */
export async function ensureItemIds(orders: Order[]): Promise<Order[]> {
  const out: Order[] = [];
  for (const o of orders) {
    if (!o.items.some((it) => !it.item_id)) {
      out.push(o);
      continue;
    }
    const items = o.items.map((it) => (it.item_id ? it : { ...it, item_id: `it_${randomUUID().slice(0, 12)}` }));
    // Never write the read-time image/slug back to the row.
    const stored = items.map(({ image: _i, slug: _s, ...rest }) => { void _i; void _s; return rest; });
    const { error } = await supabase.from("orders").update({ items: stored }).eq("id", o.id);
    out.push(error ? o : { ...o, items });
  }
  return out;
}

type Link = { order_id: string; item_id: string; qty: number };

/**
 * Checks the links a batch makes to items on the customer's other orders: the item
 * must exist on another order of the same customer (not cancelled/refunded), and the
 * quantity can't exceed what isn't already in someone else's batch. Returns an error
 * message, or null when everything is fine. `ownerId` is "" for an order not saved yet.
 */
export async function validateLinks(
  ownerId: string,
  owner: { customer_id: string | null; email: string | null },
  subOrders: SubOrderInfo[]
): Promise<string | null> {
  const mine: Link[] = subOrders
    .filter((s) => s.id !== "main")
    .flatMap((s) => (Array.isArray(s.linked_items) ? s.linked_items : []));
  if (mine.length === 0) return null;

  const all = await ordersOfCustomer(owner.customer_id, owner.email);
  const byId = new Map(all.map((o) => [o.id, o]));

  // Quantity other orders' batches already carry.
  const used = new Map<string, number>();
  for (const o of all) {
    if (o.id === ownerId) continue;
    for (const s of Array.isArray(o.sub_orders) ? o.sub_orders : []) {
      for (const l of s.linked_items ?? []) {
        const k = `${l.order_id}:${l.item_id}`;
        used.set(k, (used.get(k) ?? 0) + l.qty);
      }
    }
  }

  const wanted = new Map<string, number>();
  for (const l of mine) {
    const qty = Math.floor(Number(l.qty));
    if (!l.order_id || !l.item_id || !Number.isInteger(qty) || qty < 1) return "A linked item has an invalid quantity.";
    if (l.order_id === ownerId) return "An order's own items can't be linked into its own batch. Move them instead.";
    const target = byId.get(l.order_id);
    if (!target) return "A linked item belongs to an order that isn't this customer's.";
    if (target.status === "cancelled" || target.status === "refunded") {
      return `Order ${target.order_number != null ? "#" + target.order_number : ""} is ${target.status}, so its items can't be shipped.`;
    }
    const item = target.items.find((it) => it.item_id === l.item_id);
    if (!item) return "A linked item no longer exists on its order. Remove it from the batch.";
    const k = `${l.order_id}:${l.item_id}`;
    wanted.set(k, (wanted.get(k) ?? 0) + qty);
    const available = Math.floor(Number(item.qty) || 0) - (used.get(k) ?? 0);
    if ((wanted.get(k) ?? 0) > available) {
      return `Only ${Math.max(0, available)} of “${item.product}” (order #${target.order_number ?? "?"}) can still be added to a batch.`;
    }
  }
  return null;
}
