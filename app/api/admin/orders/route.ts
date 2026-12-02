import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { adjustStock, DEDUCTING_STATUSES } from "@/lib/stock";
import { attachItemImages } from "@/lib/orders";
import { filterTaxableOrders } from "@/lib/taxable-only";
import { validateLinks } from "@/lib/sub-orders-server";

// Explicit, in addition to reading req.url below, so this never gets cached
// at the edge regardless of how Next.js's automatic static analysis reads it.
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");

  let query = supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (status && status !== "all") {
    query = query.eq("status", status);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const enriched = await attachItemImages(await filterTaxableOrders(data ?? []));
  return NextResponse.json(enriched, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const {
    name, email, phone, location, facebook = null,
    status = "pending", items = [],
    discount = 0, delivery_method = null, payment_method = null, tracking_number = null,
    shipping_fee = null,
    official_receipt = null, down_payment = 0,
    estimated_total, customer_id = null, notes = null, created_at = null, payment_date = null,
    billing_address_1 = "", billing_address_2 = "",
    billing_city = "", billing_state = "", billing_postcode = "",
    billing_region = "Philippines", billing_phone = "",
    shipping_address_1 = "", shipping_address_2 = "",
    shipping_city = "", shipping_state = "", shipping_postcode = "",
    shipping_region = "Philippines", shipping_phone = "",
    sub_orders = [],
  } = body;
  const hasSubOrders = Array.isArray(sub_orders) && sub_orders.length > 0;

  if (!name) return NextResponse.json({ error: "Name is required." }, { status: 400 });

  if (hasSubOrders) {
    const linkError = await validateLinks("", { customer_id: customer_id || null, email: email || null }, sub_orders);
    if (linkError) return NextResponse.json({ error: linkError }, { status: 400 });
  }

  const total = estimated_total ??
    (items as { subtotal: number }[]).reduce((sum, it) => sum + (Number(it.subtotal) || 0), 0) - (Number(discount) || 0);

  const { data, error } = await supabase
    .from("orders")
    .insert({
      name, email: email || "", phone: phone || "", location: location || "", facebook: facebook || null,
      status, estimated_total: Math.max(0, total), items,
      discount: Number(discount) || 0, delivery_method, payment_method, tracking_number,
      shipping_fee: delivery_method === "Pickup" && !hasSubOrders ? null : (shipping_fee === null || shipping_fee === "" ? null : Number(shipping_fee)),
      official_receipt, down_payment: Number(down_payment) || 0,
      customer_id: customer_id || null, notes: notes || null,
      ...(created_at ? { created_at } : {}),
      ...(payment_date ? { payment_date } : {}),
      billing_address_1, billing_address_2, billing_city, billing_state,
      billing_postcode, billing_region, billing_phone,
      shipping_address_1, shipping_address_2, shipping_city, shipping_state,
      shipping_postcode, shipping_region, shipping_phone,
      ...(hasSubOrders ? { sub_orders } : {}),
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (DEDUCTING_STATUSES.has(status)) {
    await adjustStock(items as { product_id?: string | null; qty: number }[], -1);
  }

  return NextResponse.json(data, { status: 201 });
}
