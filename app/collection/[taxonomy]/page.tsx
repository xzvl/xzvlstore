import { taxableValues } from "@/lib/taxable-only";
import { cache } from "react";
import { activeSalePrice } from "@/lib/sale";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { supabase } from "@/lib/supabase";
import type { Taxonomy } from "@/lib/supabase";
import type { StoreProduct } from "@/lib/store-types";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ProductCard from "@/components/ProductCard";
import SearchFilters from "@/components/SearchFilters";
import BlockedBanner from "@/components/BlockedBanner";

const FIELDS =
  "id, slug, name, price, sale_price, sale_start, sale_end, stock, image, main_image, gallery_images, social_image, pre_order, sneak_peek, bundle_only, status, brand_id, brands, category_ids, max_purchase_enabled, max_purchase_limit";

function mapProduct(p: Record<string, unknown>): StoreProduct {
  return {
    id: p.id as string,
    slug: (p.slug as string | null) || (p.name as string).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    name: p.name as string,
    price: p.price as number,
    sale_price: activeSalePrice(p),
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

type CollectionFilters = {
  category?: string;
  brand?: string;
  minPrice?: string;
  maxPrice?: string;
};

const getTaxonomyAndProducts = cache(async function getTaxonomyAndProducts(
  slug: string,
  filters: CollectionFilters = {}
): Promise<{
  name: string;
  type: string;
  products: StoreProduct[];
} | null> {
  if (slug === "all") {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let query: any = supabase
      .from("products")
      .select(FIELDS)
      .eq("status", "active")
    .in("taxable", await taxableValues())
      .or("stock.gt.0,pre_order.eq.true,sneak_peek.eq.true");

    const categoryIds = filters.category?.split(",").filter(Boolean) ?? [];
    if (categoryIds.length > 0) query = query.overlaps("category_ids", categoryIds);

    const brandIds = filters.brand?.split(",").filter(Boolean) ?? [];
    if (brandIds.length > 0) query = query.in("brand_id", brandIds);

    const min = filters.minPrice ? Number(filters.minPrice) : undefined;
    const max = filters.maxPrice ? Number(filters.maxPrice) : undefined;
    if (min !== undefined && !Number.isNaN(min)) query = query.gte("price", min);
    if (max !== undefined && !Number.isNaN(max)) query = query.lte("price", max);

    query = query.order("sort_order", { ascending: true });

    const { data } = await query;
    return { name: "All Products", type: "all", products: (data ?? []).map(mapProduct) };
  }

  if (slug === "new-releases") {
    const nowIso = new Date().toISOString();
    const { data } = await supabase
      .from("products")
      .select(FIELDS)
      .eq("status", "active")
    .in("taxable", await taxableValues())
      .eq("new_arrival", true)
      .or(`new_arrival_until.is.null,new_arrival_until.gt.${nowIso}`)
      .or("stock.gt.0,pre_order.eq.true,sneak_peek.eq.true")
      .order("sort_order", { ascending: true });
    return { name: "New Arrivals", type: "new-releases", products: (data ?? []).map(mapProduct) };
  }

  const { data: taxonomy } = await supabase
    .from("taxonomy")
    .select("id, type, name, description, slug")
    .eq("slug", slug)
    .single();

  if (!taxonomy) return null;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query: any = supabase
    .from("products")
    .select(FIELDS)
    .eq("status", "active")
    .in("taxable", await taxableValues())
    .or("stock.gt.0,sneak_peek.eq.true")
    .order("sort_order", { ascending: true });

  if (taxonomy.type === "brand") {
    query = query.eq("brand_id", taxonomy.id);
  } else if (taxonomy.type === "category") {
    query = query.contains("category_ids", [taxonomy.id]);
  } else if (taxonomy.type === "tag") {
    query = query.contains("tag_ids", [taxonomy.id]);
  }

  const { data } = await query;
  return {
    name: taxonomy.name,
    type: taxonomy.type,
    products: (data ?? []).map(mapProduct),
  };
});

function parseFilters(sp: Record<string, string | string[] | undefined>): CollectionFilters {
  return {
    category: typeof sp.category === "string" ? sp.category : undefined,
    brand: typeof sp.brand === "string" ? sp.brand : undefined,
    minPrice: typeof sp.minPrice === "string" ? sp.minPrice : undefined,
    maxPrice: typeof sp.maxPrice === "string" ? sp.maxPrice : undefined,
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ taxonomy: string }>;
}): Promise<Metadata> {
  const { taxonomy: slug } = await params;
  const result = await getTaxonomyAndProducts(slug);
  if (!result) return {};
  return { title: result.name };
}

export default async function CollectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ taxonomy: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { taxonomy: slug } = await params;
  const filters = parseFilters(await searchParams);
  const [result, taxonomyRows] = await Promise.all([
    getTaxonomyAndProducts(slug, filters),
    slug === "all"
      ? supabase.from("taxonomy").select("id, type, name, description, slug, created_at").order("name", { ascending: true })
      : Promise.resolve({ data: null }),
  ]);

  if (!result) notFound();

  const { name, products } = result;
  const categories = ((taxonomyRows.data ?? []) as Taxonomy[]).filter((t) => t.type === "category");
  const brands = ((taxonomyRows.data ?? []) as Taxonomy[]).filter((t) => t.type === "brand");

  return (
    <>
      <Header />
      <main className="bg-canvas min-h-screen">
        <div className="max-w-[1440px] mx-auto px-4 md:px-16">
          <BlockedBanner className="mt-6 mb-0" />
        </div>
        {/* Hero */}
        <section className="px-3 md:px-6 pt-2 md:pt-3">
          <div className="relative max-w-[1440px] mx-auto overflow-hidden rounded-[28px] md:rounded-[40px] bg-deep ring-1 ring-line/15 cyber-grid px-6 md:px-14 py-10 md:py-16">
            <p className="inline-block rounded-full bg-primary/15 text-primary px-3.5 py-1.5 text-[12px] font-semibold mb-4">
              Collection
            </p>
            <h1
              className="font-display font-extrabold leading-[1] !tracking-[-0.035em] text-fg"
              style={{ fontSize: "clamp(2.25rem, 6vw, 4.75rem)" }}
            >
              {name}
            </h1>
            <p className="text-[15px] text-fg/55 mt-3">
              {products.length} {products.length === 1 ? "product" : "products"}
            </p>
          </div>
        </section>

        {/* Products */}
        <section className={`max-w-[1440px] mx-auto px-4 md:px-8 lg:px-12 py-8 md:py-12 ${slug === "all" ? "flex flex-col lg:flex-row gap-3 lg:gap-8" : ""}`}>
          {slug === "all" && (
            <SearchFilters categories={categories} brands={brands} currentParams={filters} />
          )}
          <div className={slug === "all" ? "flex-1 min-w-0" : undefined}>
            {products.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <span className="material-symbols-outlined text-[64px] text-line/30 mb-6">
                  inventory_2
                </span>
                <p className="font-inter font-bold text-[18px] text-fg/40 uppercase mb-2">
                  No products yet
                </p>
                <p className="font-mono text-[12px] text-accent/25 mb-8">
                  Check back soon or browse other collections.
                </p>
                <a
                  href="/collection/all"
                  className="inline-flex items-center gap-2 px-6 py-3 border border-line/40 font-mono text-[10px] tracking-widest uppercase text-fg/40 hover:text-primary hover:border-primary transition-all rounded-2xl"
                >
                  View All Products
                </a>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-x-3 gap-y-7 md:gap-x-4 md:gap-y-9">
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
