import { getSiteContent } from "@/lib/get-site-content";

// Server-only. When "Show only taxable products" is on (Admin → Content → Maintenance)
// non-taxable products are hidden from product listings in the admin and the storefront.
// Nothing is deleted or changed in the database; turning it off brings them back.
export async function taxableOnlyOn(): Promise<boolean> {
  try {
    return (await getSiteContent()).maintenance.taxableOnly === true;
  } catch {
    return false;
  }
}

/**
 * Values for `.in("taxable", await taxableValues())` on a products query: [true] when the
 * setting is on, otherwise [true, false] (matches every row, as `taxable` is NOT NULL).
 */
export async function taxableValues(): Promise<boolean[]> {
  return (await taxableOnlyOn()) ? [true] : [true, false];
}

type OrderLike = { items?: { product_id?: string | null; taxable?: boolean }[] | null };

/**
 * With the setting on, drops orders that contain no taxable item (an item is taxable by its
 * own override, else by its product). Otherwise returns the orders untouched.
 */
export async function filterTaxableOrders<T extends OrderLike>(orders: T[]): Promise<T[]> {
  if (!(await taxableOnlyOn())) return orders;
  const { supabase } = await import("@/lib/supabase");
  const { data } = await supabase.from("products").select("id").eq("taxable", true);
  const taxableIds = new Set((data ?? []).map((p) => p.id as string));
  return orders.filter((o) =>
    (o.items ?? []).some((it) => it.taxable ?? (!!it.product_id && taxableIds.has(it.product_id)))
  );
}
