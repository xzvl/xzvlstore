import { taxableValues } from "@/lib/taxable-only";
import type { Metadata } from "next";
import { activeSalePrice } from "@/lib/sale";
import { supabase } from "@/lib/supabase";
import type { StoreProduct } from "@/lib/store-types";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ProductCard from "@/components/ProductCard";
import BlockedBanner from "@/components/BlockedBanner";

const FIELDS =
  "id, slug, name, price, sale_price, sale_start, sale_end, stock, image, main_image, gallery_images, social_image, pre_order, status, brand_id, brands, category_ids, max_purchase_enabled, max_purchase_limit";

function mapProduct(p: Record<string, unknown>): StoreProduct {
  return {
    id: p.id as string,
    slug: (p.slug as string | null) || (p.name as string).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    name: p.name as string,
    price: p.price as number,
    sale_price: activeSalePrice(p),
    pre_order: (p.pre_order as boolean) ?? false,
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

async function getPreOrderProducts(): Promise<StoreProduct[]> {
  const { data } = await supabase
    .from("products")
    .select(FIELDS)
    .eq("pre_order", true)
    .eq("status", "active")
    .in("taxable", await taxableValues())
    .order("sort_order", { ascending: true });
  return (data ?? []).map(mapProduct);
}

const SOCIAL_IMAGE = "/assets/new-releases-v2.webp";

export const metadata: Metadata = {
  title: "Pre-Order",
  description: "Pre-order the latest Beyblade X releases before they sell out. Lock in your price today and get your Beyblade delivered on release day.",
  openGraph: {
    title: "Pre-Order - xzvl.store",
    description: "Pre-order the latest Beyblade X releases before they sell out. Lock in your price today and get your Beyblade delivered on release day.",
    images: [{ url: SOCIAL_IMAGE }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Pre-Order - xzvl.store",
    description: "Pre-order the latest Beyblade X releases before they sell out. Lock in your price today and get your Beyblade delivered on release day.",
    images: [SOCIAL_IMAGE],
  },
};

export default async function PreOrderCollectionPage() {
  const products = await getPreOrderProducts();

  return (
    <>
      <Header />
      <main className="bg-canvas min-h-screen">
        <div className="max-w-[1440px] mx-auto px-4 md:px-8 lg:px-12">
          <BlockedBanner className="mt-6 mb-0" />
        </div>
        {/* Hero */}
        <section className="relative bg-deep cyber-grid overflow-hidden border-b border-line/20">
          <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-primary" />
          <div className="max-w-[1440px] mx-auto px-6 md:px-20 py-16">
            <p className="font-mono text-[10px] tracking-[0.3em] uppercase text-primary mb-3">
              // Collection
            </p>
            <h1
              className="font-inter font-black uppercase leading-none tracking-tight text-fg"
              style={{ fontSize: "clamp(2.5rem, 6vw, 5rem)" }}
            >
              Pre-Order
            </h1>
            <p className="font-mono text-[12px] text-accent/40 mt-4">
              {products.length} {products.length === 1 ? "product" : "products"} found
            </p>
          </div>
        </section>

        {/* Products */}
        <section className="max-w-[1440px] mx-auto px-4 md:px-8 lg:px-12 py-12">
          {products.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <span className="material-symbols-outlined text-[64px] text-line/30 mb-6">
                inventory_2
              </span>
              <p className="font-inter font-bold text-[18px] text-fg/40 uppercase mb-2">
                No pre-orders yet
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
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} useSocialImage />
              ))}
            </div>
          )}
        </section>
      </main>
      <Footer />
    </>
  );
}
