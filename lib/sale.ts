/**
 * Scheduled sales. A product's `sale_price` only applies while today (Manila
 * time) falls within [sale_start, sale_end] (both inclusive, both optional —
 * a missing bound is open-ended; no bounds at all means the sale is always on).
 */
export type SaleFields = {
  sale_price?: number | string | null;
  sale_start?: string | null;
  sale_end?: string | null;
};

/** Today's date in Manila as YYYY-MM-DD. */
export function manilaToday(now: number = Date.now()): string {
  return new Date(now + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

export function isSaleActive(p: SaleFields, today: string = manilaToday()): boolean {
  if (p.sale_price == null || p.sale_price === "" || Number(p.sale_price) <= 0) return false;
  const start = p.sale_start ? String(p.sale_start).slice(0, 10) : null;
  const end = p.sale_end ? String(p.sale_end).slice(0, 10) : null;
  if (start && today < start) return false;
  if (end && today > end) return false;
  return true;
}

/** The sale price if the sale is currently running, otherwise null. */
export function activeSalePrice(p: SaleFields): number | null {
  return isSaleActive(p) ? Number(p.sale_price) : null;
}

/** What a customer pays per unit right now. */
export function effectivePrice(p: SaleFields & { price: number | string }): number {
  return activeSalePrice(p) ?? Number(p.price);
}
