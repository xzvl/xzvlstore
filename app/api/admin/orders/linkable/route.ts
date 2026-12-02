import { NextRequest, NextResponse } from "next/server";
import { ensureItemIds, ordersOfCustomer } from "@/lib/sub-orders-server";

export const dynamic = "force-dynamic";

// POST { customer_id?, email?, exclude? }
// → the customer's other orders (all but `exclude`, the one being edited), with the data the order
// form needs to link their items into a batch, and to show which of THIS order's items other
// orders' batches carry. Items from before this feature get an item_id here (that's all it writes).
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const customerId = typeof body?.customer_id === "string" && body.customer_id ? body.customer_id : null;
  const email = typeof body?.email === "string" && body.email.trim() ? body.email.trim() : null;
  const exclude = typeof body?.exclude === "string" ? body.exclude : "";
  if (!customerId && !email) return NextResponse.json({ orders: [] });

  try {
    const all = (await ordersOfCustomer(customerId, email)).filter((o) => o.id !== exclude);
    const withIds = await ensureItemIds(all);
    const paidAt = (o: { payment_date: string | null; created_at: string }) => new Date(o.payment_date ?? o.created_at).getTime();
    withIds.sort((a, b) => paidAt(b) - paidAt(a));
    return NextResponse.json(
      {
        orders: withIds.map((o) => ({
          id: o.id,
          order_number: o.order_number,
          status: o.status,
          name: o.name,
          items: o.items,
          sub_orders: Array.isArray(o.sub_orders) ? o.sub_orders : [],
          delivery_method: o.delivery_method,
          tracking_number: o.tracking_number,
          shipping_fee: o.shipping_fee,
        })),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
