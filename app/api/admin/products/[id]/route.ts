import { taxableValues } from "@/lib/taxable-only";
import { NextRequest, NextResponse, after } from "next/server";
import { supabase } from "@/lib/supabase";
import { isAvailable, notifyWaitlist } from "@/lib/waitlist-notify";
import { revalidateStorefront } from "@/lib/revalidate";
import { disableBundlesWithProduct } from "@/lib/bundles";
import { normalizeShippingFields } from "@/lib/shipping";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { data, error } = await supabase.from("products").select("*").eq("id", id).in("taxable", await taxableValues()).single();
  if (error) return NextResponse.json({ error: error.message }, { status: 404 });
  return NextResponse.json(data);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };

  if (body.name !== undefined) updates.name = body.name;
  if (body.slug !== undefined) updates.slug = body.slug || null;
  if (body.description !== undefined) updates.description = body.description || null;
  if (body.sku !== undefined) updates.sku = body.sku || null;
  if (body.price !== undefined) updates.price = Number(body.price);
  if (body.sale_price !== undefined) updates.sale_price = body.sale_price ? Number(body.sale_price) : null;
  if (body.sale_start !== undefined) updates.sale_start = body.sale_start || null;
  if (body.sale_end !== undefined) updates.sale_end = body.sale_end || null;
  if (body.cost !== undefined) updates.cost = Number(body.cost);
  if (body.stock !== undefined) updates.stock = Number(body.stock);
  if (body.brands !== undefined) updates.brands = body.brands || null;
  if (body.status !== undefined) updates.status = body.status;
  if (body.pre_order !== undefined) updates.pre_order = Boolean(body.pre_order);
  if (body.pre_order_note !== undefined) updates.pre_order_note = body.pre_order_note || null;
  if (body.down_payment_required !== undefined) updates.down_payment_required = Boolean(body.down_payment_required);
  if (body.down_payment_price !== undefined) updates.down_payment_price = body.down_payment_price ? Number(body.down_payment_price) : null;
  // A down payment only applies to pre-orders.
  if (updates.pre_order === false) updates.down_payment_required = false;
  if (body.sneak_peek !== undefined) updates.sneak_peek = Boolean(body.sneak_peek);
  if (body.sneak_peek_note !== undefined) updates.sneak_peek_note = body.sneak_peek_note || null;
  if (body.bundle_only !== undefined) updates.bundle_only = Boolean(body.bundle_only);
  if (body.taxable !== undefined) updates.taxable = Boolean(body.taxable);
  if (body.include_in_totals !== undefined) updates.include_in_totals = Boolean(body.include_in_totals);
  if (body.max_purchase_enabled !== undefined) updates.max_purchase_enabled = Boolean(body.max_purchase_enabled);
  if (body.max_purchase_limit !== undefined) updates.max_purchase_limit = body.max_purchase_limit ? Number(body.max_purchase_limit) : null;
  if (body.new_arrival !== undefined) {
    updates.new_arrival = Boolean(body.new_arrival);
    if (body.new_arrival_until !== undefined) {
      updates.new_arrival_until = body.new_arrival_until || null;
    } else if (updates.new_arrival) {
      const until = new Date();
      until.setDate(until.getDate() + 14);
      updates.new_arrival_until = until.toISOString();
    } else {
      updates.new_arrival_until = null;
    }
  } else if (body.new_arrival_until !== undefined) {
    updates.new_arrival_until = body.new_arrival_until || null;
  }
  if (body.brand_id !== undefined) updates.brand_id = body.brand_id || null;
  if (body.category_ids !== undefined) updates.category_ids = body.category_ids;
  if (body.tag_ids !== undefined) updates.tag_ids = body.tag_ids;
  if (body.main_image !== undefined) {
    updates.main_image = body.main_image || null;
    updates.image = body.main_image ?? "";
  }
  if (body.gallery_images !== undefined) updates.gallery_images = body.gallery_images;
  if (body.social_image !== undefined) updates.social_image = body.social_image || null;
  if (body.sort_order !== undefined) updates.sort_order = Number(body.sort_order);
  if (body.pouch_size !== undefined || body.weight !== undefined) Object.assign(updates, normalizeShippingFields(body));

  // Sneak Peek and Pre-Order are mutually exclusive. A request may only touch
  // one of the two flags, so check the result against the stored row.
  if (updates.sneak_peek === true || updates.pre_order === true) {
    const { data: current } = await supabase
      .from("products")
      .select("pre_order, sneak_peek")
      .eq("id", id)
      .single();
    const sneakPeek = (updates.sneak_peek as boolean | undefined) ?? current?.sneak_peek ?? false;
    const preOrder = (updates.pre_order as boolean | undefined) ?? current?.pre_order ?? false;
    if (sneakPeek && preOrder) {
      return NextResponse.json(
        { error: "A Sneak Peek product cannot also be a Pre-Order. Turn one off first." },
        { status: 400 }
      );
    }
  }

  // Snapshot availability first, so the waitlist is only emailed on the
  // unavailable → available transition.
  const { data: before } = await supabase
    .from("products")
    .select("status, sneak_peek, pre_order, stock")
    .eq("id", id)
    .single();

  const { data, error } = await supabase
    .from("products")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  // A product that becomes a pre-order or sneak peek disables the bundles it's in.
  if (data.pre_order || data.sneak_peek) await disableBundlesWithProduct(id);
  if (before && !isAvailable(before) && isAvailable(data)) {
    // After the response, so the admin isn't kept waiting on Resend.
    after(() => notifyWaitlist(data).catch((err) => console.error("[waitlist] notify failed:", err)));
  }
  revalidateStorefront();
  return NextResponse.json(data);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidateStorefront();
  return NextResponse.json({ success: true });
}
