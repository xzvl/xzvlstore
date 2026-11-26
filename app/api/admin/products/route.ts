import { taxableValues } from "@/lib/taxable-only";
import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { revalidateStorefront } from "@/lib/revalidate";
import { normalizeShippingFields } from "@/lib/shipping";

export async function GET() {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .in("taxable", await taxableValues())
    .order("sort_order", { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const {
    name,
    slug,
    description,
    sku,
    price,
    sale_price,
    sale_start,
    sale_end,
    cost,
    stock,
    brands,
    status = "active",
    pre_order = false,
    pre_order_note,
    down_payment_required = false,
    down_payment_price,
    sneak_peek = false,
    sneak_peek_note,
    bundle_only = false,
    taxable = false,
    include_in_totals = true,
    max_purchase_enabled = false,
    max_purchase_limit,
    new_arrival = false,
    new_arrival_until,
    brand_id,
    category_ids,
    tag_ids,
    main_image,
    gallery_images,
    social_image,
  } = body;
  const shippingFields = normalizeShippingFields(body);

  if (!name) {
    return NextResponse.json({ error: "Name is required." }, { status: 400 });
  }

  if (sneak_peek && pre_order) {
    return NextResponse.json({ error: "A Sneak Peek product cannot also be a Pre-Order." }, { status: 400 });
  }

  const { data: maxData } = await supabase
    .from("products")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .single();

  const sort_order = (maxData?.sort_order ?? 0) + 1;
  const id = `prod-${Date.now()}`;

  let newArrivalUntil: string | null = new_arrival_until || null;
  if (new_arrival && !newArrivalUntil) {
    const until = new Date();
    until.setDate(until.getDate() + 14);
    newArrivalUntil = until.toISOString();
  }

  const { data, error } = await supabase
    .from("products")
    .insert({
      id,
      name,
      slug: slug || null,
      description: description || null,
      sku: sku || null,
      price: Number(price ?? 0),
      sale_price: sale_price ? Number(sale_price) : null,
      sale_start: sale_price && sale_start ? sale_start : null,
      sale_end: sale_price && sale_end ? sale_end : null,
      cost: Number(cost ?? 0),
      stock: Number(stock ?? 0),
      brands: brands || null,
      image: main_image ?? "",
      main_image: main_image ?? null,
      gallery_images: gallery_images ?? [],
      social_image: social_image ?? null,
      brand_id: brand_id || null,
      category_ids: category_ids ?? [],
      tag_ids: tag_ids ?? [],
      pre_order: Boolean(pre_order),
      pre_order_note: pre_order_note || null,
      down_payment_required: Boolean(pre_order) && Boolean(down_payment_required),
      down_payment_price: down_payment_price ? Number(down_payment_price) : null,
      sneak_peek: Boolean(sneak_peek),
      sneak_peek_note: sneak_peek_note || null,
      bundle_only: Boolean(bundle_only),
      taxable: Boolean(taxable),
      include_in_totals: Boolean(include_in_totals),
      max_purchase_enabled: Boolean(max_purchase_enabled),
      max_purchase_limit: max_purchase_limit ? Number(max_purchase_limit) : null,
      new_arrival: Boolean(new_arrival),
      new_arrival_until: newArrivalUntil,
      ...shippingFields,
      status,
      sort_order,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidateStorefront();
  return NextResponse.json(data, { status: 201 });
}
