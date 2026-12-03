import { supabase } from "@/lib/supabase";
import { taxableValues } from "@/lib/taxable-only";
import { isSaleActive } from "@/lib/sale";
import type { StoreProduct } from "@/lib/store-types";

const FIELDS =
  "id, slug, name, price, sale_price, sale_start, sale_end, stock, image, main_image, gallery_images, social_image, pre_order, sneak_peek, bundle_only, status, brand_id, brands, category_ids, max_purchase_enabled, max_purchase_limit";

function mapProduct(p: Record<string, unknown>): StoreProduct {
  return {
    id: p.id as string,
    slug: (p.slug as string | null) || (p.name as string).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    name: p.name as string,
    price: p.price as number,
    sale_price: Number(p.sale_price),
    pre_order: (p.pre_order as boolean) ?? false,
    sneak_peek: (p.sneak_peek as boolean) ?? false,
    bundle_only: (p.bundle_only as boolean) ?? false,
    stock: (p.stock as number) ?? 0,
    max_purchase_enabled: (p.max_purchase_enabled as boolean) ?? false,
    max_purchase_limit: (p.max_purchase_limit as number | null) ?? null,
    image: (p.main_image as string | null) ?? (p.image as string),
    gallery_images: ((p.gallery_images as string[] | null) ?? []).filter(Boolean),
    social_image: (p.social_image as string | null) ?? null,
    status: p.status as "active" | "inactive",
    brand_id: (p.brand_id as string | null) ?? null,
    brand_name: (p.brands as string | null) ?? null,
    category_ids: (p.category_ids as string[] | null) ?? [],
  };
}

/**
 * Active products whose sale is running right now. A product only counts if it
 * has a sale price AND both a sale start and sale end date.
 */
export async function getSaleProducts(limit?: number): Promise<StoreProduct[]> {
  const { data } = await supabase
    .from("products")
    .select(FIELDS)
    .eq("status", "active")
    .in("taxable", await taxableValues())
    .gt("sale_price", 0)
    .not("sale_start", "is", null)
    .not("sale_end", "is", null)
    .order("sort_order", { ascending: true });
  const rows = (data ?? []).filter((p) => isSaleActive(p as Record<string, unknown>));
  const products = rows.map(mapProduct);
  return limit ? products.slice(0, limit) : products;
}
