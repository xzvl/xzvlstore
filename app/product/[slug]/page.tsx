import { taxableValues } from "@/lib/taxable-only";
import { notFound } from "next/navigation";
import { activeSalePrice } from "@/lib/sale";
import Link from "next/link";
import type { Metadata } from "next";
import { supabase } from "@/lib/supabase";
import { downPaymentPerUnit, type StoreProduct } from "@/lib/store-types";
import { getStoreBundles } from "@/lib/bundles";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ProductCard from "@/components/ProductCard";
import BlockedBanner from "@/components/BlockedBanner";
import AddToCartButton from "./AddToCartButton";
import ProductImages from "./ProductImages";
import { HeartButton, WaitlistButton } from "./ProductActions";
import ShareButtons from "./ShareButtons";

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
    pre_order_note: (p.pre_order_note as string | null) ?? null,
    down_payment_required: (p.down_payment_required as boolean | null) ?? false,
    down_payment_price: p.down_payment_price != null ? Number(p.down_payment_price) : null,
    sneak_peek: (p.sneak_peek as boolean) ?? false,
    bundle_only: (p.bundle_only as boolean) ?? false,
    sneak_peek_note: (p.sneak_peek_note as string | null) ?? null,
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
    tag_ids: (p.tag_ids as string[] | null) ?? [],
    description: (p.description as string | null) ?? null,
  };
}

async function getTaxonomyTerms(ids: string[]): Promise<{ id: string; type: string; name: string; slug: string }[]> {
  if (ids.length === 0) return [];
  const { data } = await supabase
    .from("taxonomy")
    .select("id, type, name, slug")
    .in("id", ids);
  return data ?? [];
}

async function getRecommended(brandId: string | null, excludeId: string): Promise<StoreProduct[]> {
  let query = supabase
    .from("products")
    .select(FIELDS)
    .eq("status", "active")
    .in("taxable", await taxableValues())
    .gt("stock", 0)
    .neq("id", excludeId)
    .order("sort_order", { ascending: true })
    .limit(6);

  if (brandId) {
    query = query.eq("brand_id", brandId);
  }

  const { data } = await query;
  return (data ?? []).map(mapProduct);
}

const PRODUCT_SELECT =
  "id, slug, name, sku, description, price, sale_price, sale_start, sale_end, stock, image, main_image, gallery_images, social_image, pre_order, pre_order_note, down_payment_required, down_payment_price, sneak_peek, sneak_peek_note, bundle_only, status, brand_id, brands, category_ids, tag_ids, max_purchase_enabled, max_purchase_limit";

const nameToSlug = (s: string) =>
  s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const DEFAULT_DESCRIPTION = "Shop authentic Beyblade X products at xzvl.store. Shipping available nationwide (Philippines).";

const HTML_ENTITIES: Record<string, string> = {
  "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&apos;": "'",
};

// Description is rich-text HTML; strip tags and return only the first sentence.
function firstSentence(html: string | null): string {
  if (!html) return "";
  const text = html
    .replace(/<\/(p|div|li|h[1-6]|br)>|<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&(nbsp|amp|lt|gt|quot|apos|#39);/g, (m) => HTML_ENTITIES[m] ?? m)
    .replace(/\s+/g, " ")
    .trim();
  const match = text.match(/^.*?[.!?](?=\s|$)/);
  return match ? match[0] : text;
}

async function getProductBySlug(slug: string): Promise<Record<string, unknown> | null> {
  // Primary lookup: stored slug column
  let { data } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("slug", slug)
    .in("taxable", await taxableValues())
    .maybeSingle();

  // Fallback: products where slug is not yet set — match by name-derived slug
  if (!data) {
    const { data: candidates } = await supabase
      .from("products")
      .select(PRODUCT_SELECT)
      .is("slug", null)
      .in("taxable", await taxableValues());

    data =
      (candidates ?? []).find(
        (p) => nameToSlug((p as Record<string, unknown>).name as string) === slug
      ) ?? null;
  }

  return data as Record<string, unknown> | null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getProductBySlug(slug);
  if (!data) return {};

  const title = data.name as string;
  const description = firstSentence(data.description as string | null) || DEFAULT_DESCRIPTION;
  const image = (data.social_image || data.main_image || data.image || null) as string | null;
  const url = `/product/${(data.slug as string | null) || nameToSlug(title)}`;
  const socialTitle = `${title} - xzvl.store`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: "xzvl.store",
      url,
      title: socialTitle,
      description,
      ...(image && { images: [{ url: image, alt: title }] }),
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      ...(image && { images: [image] }),
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const data = await getProductBySlug(slug);
  if (!data) notFound();

  const product = mapProduct(data as Record<string, unknown>);
  const allImages = [product.image, ...product.gallery_images];
  const recommended = await getRecommended(product.brand_id, product.id);
  // Bundles a bundle-only product can be bought through.
  const productBundles = product.bundle_only
    ? (await getStoreBundles()).filter((b) => b.components.some((c) => c.product_id === product.id))
    : [];

  const taxonomyTerms = await getTaxonomyTerms([
    ...product.category_ids,
    ...(product.tag_ids ?? []),
  ]);
  const categories = taxonomyTerms.filter((t) => t.type === "category");
  const tags = taxonomyTerms.filter((t) => t.type === "tag");

  const displayPrice = product.sale_price ?? product.price;
  const downPayment = downPaymentPerUnit(product);

  return (
    <>
      <Header />
      <main className="bg-canvas min-h-screen">
        {/* Breadcrumb */}
        <div className="max-w-[1440px] mx-auto px-4 md:px-8 lg:px-12 pt-4 md:pt-6">
          <BlockedBanner className="mb-6" />
          <div className="flex items-center gap-2 font-mono text-[10px] text-fg/30 tracking-widest uppercase">
            <Link href="/" className="hover:text-primary transition-colors">Home</Link>
            <span>/</span>
            {product.brand_name && (
              <>
                <Link href={`/collection/${product.brand_name.toLowerCase().replace(/\s+/g, '-')}`} className="hover:text-primary transition-colors">
                  {product.brand_name}
                </Link>
                <span>/</span>
              </>
            )}
            <span className="text-fg/60 truncate max-w-[200px]">{product.name}</span>
          </div>
        </div>

        {/* Product detail */}
        <section className="max-w-[1440px] mx-auto px-4 md:px-8 lg:px-12 py-6 md:py-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-10 lg:gap-16">

            {/* Left: Images */}
            <ProductImages images={allImages} name={product.name} />

            {/* Right: Info */}
            <div className="flex flex-col gap-6">
              {/* Brand + badges */}
              {(product.brand_name ||
                product.pre_order ||
                product.sneak_peek ||
                product.bundle_only) && (
                <div className="flex items-center gap-3">
                  {product.brand_name && (
                    <span className="font-mono text-[10px] tracking-[0.2em] uppercase text-accent/50">
                      {product.brand_name}
                    </span>
                  )}
                  {product.pre_order && (
                    <span className="bg-primary px-2 py-0.5 font-mono text-[9px] text-white tracking-widest uppercase">
                      Pre-Order
                    </span>
                  )}
                  {product.sneak_peek && (
                    <span className="bg-sky-500 px-2 py-0.5 font-mono text-[9px] text-white tracking-widest uppercase">
                      Sneak Peek
                    </span>
                  )}
                  {product.bundle_only && (
                    <span className="bg-violet-500 px-2 py-0.5 font-mono text-[9px] text-white tracking-widest uppercase">
                      Bundle Only
                    </span>
                  )}
                </div>
              )}

              {/* Name */}
              <h1 className="font-display font-extrabold text-[26px] md:text-[36px] text-fg leading-[1.1]">
                {product.name}
              </h1>

              {/* Price */}
              <div className="flex items-baseline gap-3">
                <span className="font-display font-extrabold text-[34px] md:text-[40px] text-primary tabular-nums">
                  ₱{displayPrice.toLocaleString()}
                </span>
                {product.sale_price && (
                  <span className="font-mono text-[16px] text-fg/30 line-through">
                    ₱{product.price.toLocaleString()}
                  </span>
                )}
              </div>

              {/* Pre-order down payment */}
              {downPayment > 0 && (
                <div className="flex items-center gap-3 border border-orange-400/30 bg-orange-400/5 px-4 py-3 rounded-2xl">
                  <span className="material-symbols-outlined text-[18px] text-orange-400/80">payments</span>
                  <div>
                    <p className="font-mono text-[10px] tracking-widest uppercase text-orange-400/70">Required Down Payment</p>
                    <p className="font-mono text-[12px] text-accent/70">
                      <span className="font-bold text-fg">₱{downPayment.toLocaleString()}</span> per unit, paid upfront to secure your pre-order
                    </p>
                  </div>
                </div>
              )}

              <div className="h-px bg-line/30" />

              {/* Stock info */}
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${
                  product.sneak_peek ? "bg-sky-400" : product.pre_order ? "bg-primary" : (product.stock ?? 0) > 0 ? "bg-green-500" : "bg-line"
                }`} />
                <span className="font-mono text-[11px] text-fg/50">
                  {product.sneak_peek
                    ? "Sneak peek — not available yet"
                    : product.pre_order
                    ? "Available for pre-order"
                    : (product.stock ?? 0) > 0
                    ? "In stock"
                    : "Out of stock"}
                </span>
                <div className="ml-auto">
                  <HeartButton productId={product.id} />
                </div>
              </div>

              {/* Add to cart */}
              <AddToCartButton product={product} />

              {/* Waitlist: sneak peeks and sold-out products */}
              {!product.bundle_only && (product.sneak_peek || (product.status === "active" && !product.pre_order )) && (
                <WaitlistButton
                  productId={product.id}
                  label={product.sneak_peek ? "Notify Me When Available" : "Add to Waitlist"}
                />
              )}

              {/* Bundle-only notice */}
              {product.bundle_only && !product.sneak_peek && (
                <div className="flex items-start gap-3 border border-violet-400/30 bg-violet-400/5 px-4 py-3 rounded-2xl">
                  <span className="material-symbols-outlined text-[18px] text-violet-400/80">package_2</span>
                  <div className="flex flex-col gap-1.5">
                    <p className="font-mono text-[10px] tracking-widest uppercase text-violet-400/70">Bundle Product Only</p>
                    <p className="font-mono text-[12px] text-accent/70 leading-relaxed">
                      This product can&apos;t be added to the cart on its own. It&apos;s only available as part of a bundle.
                    </p>
                    {productBundles.length > 0 ? (
                      <div className="flex flex-col gap-1">
                        <p className="font-mono text-[11px] text-accent/50">Available in:</p>
                        {productBundles.map((b) => (
                          <Link
                            key={b.id}
                            href={`/bundle/${b.id}`}
                            className="font-mono text-[12px] text-primary hover:underline"
                          >
                            {b.name} — ₱{b.price.toLocaleString()}
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <p className="font-mono text-[11px] text-accent/50">No bundle with this product is available right now.</p>
                    )}
                  </div>
                </div>
              )}

              {/* Pre-order note */}
              {product.pre_order && product.pre_order_note && (
                <div className="border border-orange-400/30 bg-orange-400/5 px-4 py-3 rounded-2xl">
                  <p className="font-mono text-[10px] tracking-widest uppercase text-orange-400/70 mb-1.5">Pre-Order Note</p>
                  <div
                    className="font-mono text-[12px] text-accent/70 leading-relaxed prose-invert [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_a]:text-primary [&_strong]:text-fg [&_p]:mb-1"
                    dangerouslySetInnerHTML={{ __html: product.pre_order_note }}
                  />
                </div>
              )}

              {/* Sneak peek note */}
              {product.sneak_peek && product.sneak_peek_note && (
                <div className="border border-sky-400/30 bg-sky-400/5 px-4 py-3 rounded-2xl">
                  <p className="font-mono text-[10px] tracking-widest uppercase text-sky-400/70 mb-1.5">Sneak Peek Note</p>
                  <div
                    className="font-mono text-[12px] text-accent/70 leading-relaxed prose-invert [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_a]:text-primary [&_strong]:text-fg [&_p]:mb-1"
                    dangerouslySetInnerHTML={{ __html: product.sneak_peek_note }}
                  />
                </div>
              )}

              <div className="h-px bg-line/30" />

              {/* SKU, brand, categories */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                {(data as { sku?: string }).sku && (
                  <p className="font-mono text-[10px] text-accent/30 tracking-widest">
                    SKU: {(data as { sku?: string }).sku}
                  </p>
                )}
                {product.brand_name && (
                  <p className="font-mono text-[10px] text-accent/30 tracking-widest">
                    Brand: {product.brand_name}
                  </p>
                )}
                {categories.length > 0 && (
                  <p className="font-mono text-[10px] text-accent/30 tracking-widest">
                    Categories:{" "}
                    {categories.map((c, i) => (
                      <span key={c.id}>
                        <Link href={`/collection/${c.slug}`} className="hover:text-primary transition-colors">
                          {c.name}
                        </Link>
                        {i < categories.length - 1 ? ", " : ""}
                      </span>
                    ))}
                  </p>
                )}
              </div>

              {/* Tags */}
              {tags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {tags.map((t) => (
                    <Link
                      key={t.id}
                      href={`/collection/${t.slug}`}
                      className="px-2 py-1 border border-line/40 font-mono text-[9px] tracking-widest uppercase text-fg/50 hover:border-primary hover:text-primary transition-colors rounded-2xl"
                    >
                      {t.name}
                    </Link>
                  ))}
                </div>
              )}

              {/* Description */}
              {product.description && (
                <div
                  className="prose prose-invert prose-sm max-w-none text-fg/70 prose-headings:text-fg prose-headings:font-inter prose-headings:uppercase prose-headings:tracking-wide prose-p:font-mono prose-p:text-[13px] prose-li:font-mono prose-li:text-[13px] prose-strong:text-fg"
                  dangerouslySetInnerHTML={{ __html: product.description }}
                />
              )}

              {/* Shipping note */}
              <div className="border border-line/20 p-4 space-y-2 rounded-2xl">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px] text-primary">local_shipping</span>
                  <span className="font-mono text-[11px] text-fg/50">Shipping available nationwide (Philippines)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px] text-primary">verified</span>
                  <span className="font-mono text-[11px] text-fg/50">100% authentic products</span>
                </div>
                <div className="pt-3 border-t border-line/20 flex items-center gap-2">
                  <span className="font-mono text-[10px] tracking-widest uppercase text-accent/40">Share</span>
                  <ShareButtons path={`/product/${product.slug}`} title={product.name} />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Recommended */}
        {recommended.length > 0 && (
          <section className="max-w-[1440px] mx-auto px-4 md:px-8 lg:px-12 py-12">
            <div className="mb-6">
              <p className="text-[13px] font-semibold text-primary mb-1">You may also like</p>
              <h2 className="font-display font-extrabold text-[28px] md:text-[36px] text-fg">Recommended</h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-3 gap-y-7">
              {recommended.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}
