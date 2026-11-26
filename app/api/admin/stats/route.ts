import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { filterTaxableOrders, taxableOnlyOn } from "@/lib/taxable-only";
import { nonTaxableSubtotal } from "@/lib/taxable-items";

// Same as /api/admin/customers — no request-bound data read here, so force
// dynamic rendering to stop Vercel from caching a stale snapshot at the edge.
export const dynamic = "force-dynamic";

export async function GET() {
  const [ordersResult, productsResult] = await Promise.all([
    supabase.from("orders").select("status, estimated_total, items"),
    supabase.from("products").select("status, id, taxable"),
  ]);

  if (ordersResult.error || productsResult.error) {
    return NextResponse.json({ error: "Failed to fetch stats." }, { status: 500 });
  }

  const orders = await filterTaxableOrders(ordersResult.data);
  const products = productsResult.data;
  // "Show only taxable products": revenue leaves out non-taxable items.
  const taxableOnly = await taxableOnlyOn();
  const taxableById = new Map<string, boolean>(products.map((p) => [p.id as string, p.taxable === true]));
  const revenueOf = (o: (typeof orders)[number]) =>
    (o.estimated_total ?? 0) - (taxableOnly ? nonTaxableSubtotal((o.items ?? []) as never, taxableById) : 0);

  return NextResponse.json({
    totalOrders: orders.length,
    totalRevenue: orders.filter((o) => o.status === "completed").reduce((sum, o) => sum + revenueOf(o), 0),
    pendingOrders: orders.filter((o) => o.status === "pending").length,
    preOrderOrders: orders.filter((o) => o.status === "pre-order").length,
    holdPreOrderOrders: orders.filter((o) => o.status === "hold pre-order").length,
    processingOrders: orders.filter((o) => o.status === "processing").length,
    confirmedOrders: orders.filter((o) => o.status === "confirmed").length,
    shippedOrders: orders.filter((o) => o.status === "shipped").length,
    completedOrders: orders.filter((o) => o.status === "completed").length,
    cancelledOrders: orders.filter((o) => o.status === "cancelled").length,
    refundedOrders: orders.filter((o) => o.status === "refunded").length,
    activeProducts: products.filter((p) => p.status === "active").length,
  }, { headers: { "Cache-Control": "no-store" } });
}
