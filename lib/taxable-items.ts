// Shared by the order / ledger totals. An order item is taxable when its own
// override says so, else when its product is taxable (unknown products count as
// non-taxable).
export function itemIsTaxable(
  it: { product_id?: string | null; taxable?: boolean },
  taxableById: Map<string, boolean>
): boolean {
  return it.taxable ?? (it.product_id ? taxableById.get(it.product_id) === true : false);
}

/** Sum of the subtotals of the items that are NOT taxable. */
export function nonTaxableSubtotal(
  items: { product_id?: string | null; taxable?: boolean; subtotal: number }[],
  taxableById: Map<string, boolean>
): number {
  return items.reduce((s, it) => (itemIsTaxable(it, taxableById) ? s : s + (Number(it.subtotal) || 0)), 0);
}
