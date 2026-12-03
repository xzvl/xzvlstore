import { taxableValues } from "@/lib/taxable-only";
import Link from "next/link";
import { activeSalePrice } from "@/lib/sale";
import Image from "next/image";
import { supabase } from "@/lib/supabase";
import { getSiteContent } from "@/lib/get-site-content";
import type { StoreProduct } from "@/lib/store-types";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import HeroSlider from "@/components/HeroSlider";
import ProductCard from "@/components/ProductCard";
import ProductTeaserCarousel from "@/components/ProductTeaserCarousel";
import MobileProductCarousel from "@/components/MobileProductCarousel";
import BundleCard from "@/components/BundleCard";
import { getStoreBundles } from "@/lib/bundles";
import { getSaleProducts } from "@/lib/sale-products";

// ─── Data helpers ─────────────────────────────────────────────────────────────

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

async function getProductsByBrand(slug: string, limit: number): Promise<StoreProduct[]> {
  const { data: brand } = await supabase
    .from("taxonomy")
    .select("id")
    .eq("slug", slug)
    .eq("type", "brand")
    .single();
  if (!brand) return [];

  const { data } = await supabase
    .from("products")
    .select(FIELDS)
    .eq("brand_id", brand.id)
    .eq("status", "active")
    .in("taxable", await taxableValues())
    .or("stock.gt.0,sneak_peek.eq.true")
    .order("sort_order", { ascending: true })
    .limit(limit);
  return (data ?? []).map(mapProduct);
}

async function getNewReleases(limit: number): Promise<StoreProduct[]> {
  const nowIso = new Date().toISOString();
  const { data } = await supabase
    .from("products")
    .select(FIELDS)
    .eq("status", "active")
    .in("taxable", await taxableValues())
    .eq("new_arrival", true)
    .or(`new_arrival_until.is.null,new_arrival_until.gt.${nowIso}`)
    .or("stock.gt.0,pre_order.eq.true,sneak_peek.eq.true")
    .order("sort_order", { ascending: true })
    .limit(limit);
  return (data ?? []).map(mapProduct);
}

async function getPreOrders(): Promise<StoreProduct[]> {
  const { data } = await supabase
    .from("products")
    .select(FIELDS)
    .eq("pre_order", true)
    .eq("status", "active")
    .in("taxable", await taxableValues())
    .order("sort_order", { ascending: true });
  return (data ?? []).map(mapProduct);
}

async function getSneakPeeks(): Promise<StoreProduct[]> {
  const { data } = await supabase
    .from("products")
    .select(FIELDS)
    .eq("sneak_peek", true)
    .eq("status", "active")
    .in("taxable", await taxableValues())
    .order("sort_order", { ascending: true });
  return (data ?? []).map(mapProduct);
}

// ─── Section components ───────────────────────────────────────────────────────

const WRAP = "max-w-[1440px] mx-auto px-4 md:px-8 lg:px-12";

function SectionHeader({
  tag,
  title,
  href,
  linkLabel = "View all",
}: {
  tag: string;
  title: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="flex items-end justify-between gap-4 mb-5 md:mb-8">
      <div>
        <p className="text-[13px] font-semibold text-primary mb-1">{tag.replace(/^\/\/\s*/, "")}</p>
        <h2 className="font-display font-extrabold text-[30px] md:text-[44px] leading-[1.05] text-fg">{title}</h2>
      </div>
      {href && (
        <Link
          href={href}
          className="flex items-center gap-1.5 rounded-full bg-fg/[0.07] hover:bg-primary hover:text-white pl-4 pr-3 py-2 text-[13px] font-semibold text-fg/80 transition-colors shrink-0"
        >
          {linkLabel}
          <span className="material-symbols-outlined text-[18px]">arrow_outward</span>
        </Link>
      )}
    </div>
  );
}

function ProductGrid({
  products,
  socialWithMainHover = false,
}: {
  products: StoreProduct[];
  socialWithMainHover?: boolean;
}) {
  if (products.length === 0) return null;
  return (
    <>
      <MobileProductCarousel products={products} socialWithMainHover={socialWithMainHover} />
      {/* Tablet+: grid */}
      <div className="hidden md:grid md:grid-cols-3 lg:grid-cols-5 gap-x-4 gap-y-8">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} socialWithMainHover={socialWithMainHover} />
        ))}
      </div>
    </>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

const SERIES = [
  { slug: "bx", label: "BX Series", sub: "Basic Line", tint: "from-[#0369a1]/35", image: "/assets/bx.webp", span: "col-span-2 lg:row-span-2" },
  { slug: "ux", label: "UX Series", sub: "Unique Line", tint: "from-[#ca8a04]/35", image: "/assets/ux.webp", span: "" },
  { slug: "cx", label: "CX Series", sub: "Custom Line", tint: "from-primary/40", image: "/assets/cx.webp", span: "" },
  { slug: "collabs", label: "Collabs", sub: "Special editions", tint: "from-[#7c3aed]/35", image: "/assets/collabs.webp", span: "col-span-2" },
];

const BRANDS = [
  {
    slug: "takara-tomy",
    name: "Takara Tomy",
    sub: "Official Japanese manufacturer",
    desc: "The original creator of Beyblade. Authentic Japanese products for competitive and casual play.",
    tag: "TT",
  },
  {
    slug: "hasbro",
    name: "Hasbro",
    sub: "Official Western manufacturer",
    desc: "Hasbro's official Beyblade lineup featuring unique designs and exclusive regional releases.",
    tag: "HB",
  },
];

const PERKS = [
  { icon: "verified", title: "100% authentic", text: "Official Takara Tomy & Hasbro" },
  { icon: "local_shipping", title: "Nationwide shipping", text: "Anywhere in the Philippines" },
  { icon: "lock", title: "Secure checkout", text: "GCash, bank & more" },
  { icon: "forum", title: "Real support", text: "Chat us on Messenger" },
];

export default async function HomePage() {
  const [siteContent, newReleases, saleProducts, bundles, preOrders, sneakPeeks, ttProducts, hasbroProducts] = await Promise.all([
    getSiteContent(),
    getNewReleases(5),
    getSaleProducts(5),
    getStoreBundles(),
    getPreOrders(),
    getSneakPeeks(),
    getProductsByBrand("takara-tomy", 5),
    getProductsByBrand("hasbro", 5),
  ]);

  return (
    <>
      <Header />
      <main className="bg-canvas">

        {/* ── Hero ── */}
        <HeroSlider slides={siteContent.hero.slides} />

        {/* ── Trust strip ── */}
        <section className={`${WRAP} pt-4 md:pt-6`}>
          <ul className="flex md:grid md:grid-cols-4 gap-3 overflow-x-auto scrollbar-none -mx-4 px-4 md:mx-0 md:px-0 snap-x">
            {PERKS.map((p) => (
              <li
                key={p.title}
                className="snap-start shrink-0 w-[68%] sm:w-[44%] md:w-auto flex items-center gap-3 rounded-[20px] bg-panel ring-1 ring-line/15 px-4 py-3.5"
              >
                <span className="grid place-items-center w-11 h-11 rounded-full bg-primary/15 text-primary shrink-0">
                  <span className="material-symbols-outlined text-[22px]">{p.icon}</span>
                </span>
                <span className="min-w-0">
                  <span className="block text-[14px] font-semibold text-fg leading-tight">{p.title}</span>
                  <span className="block text-[12px] text-fg/50 truncate">{p.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* ── New Releases ── */}
        {newReleases.length > 0 && (
          <section className={`${WRAP} pt-14 md:pt-24 reveal`}>
            <SectionHeader tag="Latest drops" title="New arrivals" href="/collection/new-releases" />
            <ProductGrid products={newReleases} />
          </section>
        )}

        {/* ── Bundles ── */}
        {bundles.length > 0 && (
          <section className={`${WRAP} pt-14 md:pt-24 reveal`}>
            <SectionHeader
              tag="Save more"
              title="Bundle deals"
              href={bundles.length > 4 ? "/bundles" : undefined}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {bundles.slice(0, 4).map((b) => (
                <BundleCard key={b.id} bundle={b} />
              ))}
            </div>
          </section>
        )}

        {/* ── Pre-Order ── */}
        {preOrders.length > 0 && (
          <section className="mt-14 md:mt-24 reveal px-3 md:px-6">
            <div className="max-w-[1440px] mx-auto rounded-[28px] md:rounded-[40px] bg-deep ring-1 ring-line/15 py-10 md:py-14 px-4 md:px-12 cyber-grid">
              <SectionHeader tag="Available now" title="Pre-order" href="/pre-order" linkLabel="Order form" />
              <ProductTeaserCarousel products={preOrders} kind="pre-order" />
            </div>
          </section>
        )}

        {/* ── Shop by Series — bento ── */}
        <section className={`${WRAP} pt-14 md:pt-24 reveal`}>
          <SectionHeader tag="Browse series" title="Shop by series" />
          <div className="grid grid-cols-2 lg:grid-cols-4 lg:grid-rows-2 gap-3 md:gap-4 lg:h-[560px]">
            {SERIES.map((s) => (
              <Link
                key={s.slug}
                href={`/collection/${s.slug}`}
                className={`group relative overflow-hidden rounded-[24px] md:rounded-[32px] ring-1 ring-line/20 bg-panel bg-gradient-to-b ${s.tint} to-transparent aspect-[4/5] lg:aspect-auto ${s.span} ${s.slug === "bx" || s.slug === "collabs" ? "!aspect-[2/1] lg:!aspect-auto" : ""}`}
              >
                <Image
                  src={s.image}
                  alt=""
                  fill
                  sizes="(max-width: 768px) 50vw, 33vw"
                  className="object-cover object-right opacity-40 group-hover:opacity-70 group-hover:scale-105 transition-all duration-700 mix-blend-luminosity"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                <div className="relative h-full p-4 md:p-6 flex flex-col justify-between">
                  <span className="self-start rounded-full bg-white/15 backdrop-blur-md px-3 py-1 text-[11px] font-semibold text-white">
                    {s.sub}
                  </span>
                  <div className="flex items-end justify-between gap-2">
                    <h3 className={`font-display font-extrabold text-white leading-none ${s.slug === "bx" ? "text-[32px] lg:text-[56px]" : "text-[24px] md:text-[34px]"}`}>
                      {s.label}
                    </h3>
                    <span className="grid place-items-center w-10 h-10 md:w-12 md:h-12 rounded-full bg-white text-black group-hover:bg-primary group-hover:text-white group-hover:rotate-45 transition-all duration-300 shrink-0">
                      <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* ── On Sale ── */}
        {saleProducts.length > 0 && (
          <section className={`${WRAP} pt-14 md:pt-24 reveal`}>
            <SectionHeader tag="Limited time" title="On sale" href="/collection/sale" />
            <ProductGrid products={saleProducts} socialWithMainHover />
          </section>
        )}

        {/* ── Sneak Peek ── */}
        {sneakPeeks.length > 0 && (
          <section className="mt-14 md:mt-24 reveal px-3 md:px-6">
            <div className="max-w-[1440px] mx-auto rounded-[28px] md:rounded-[40px] bg-deep ring-1 ring-line/15 py-10 md:py-14 px-4 md:px-12 cyber-grid">
              <SectionHeader tag="Coming soon" title="Sneak peek" href="/collection/sneak-peek" />
              <ProductTeaserCarousel products={sneakPeeks} kind="sneak-peek" />
            </div>
          </section>
        )}

        {/* ── Shop by Brand ── */}
        <section className={`${WRAP} pt-14 md:pt-24 reveal`}>
          <SectionHeader tag="Official brands" title="Shop by brand" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
            {BRANDS.map((brand) => (
              <Link
                key={brand.slug}
                href={`/collection/${brand.slug}`}
                className="group relative overflow-hidden rounded-[28px] md:rounded-[36px] bg-panel ring-1 ring-line/20 hover:ring-primary/50 transition-all cyber-grid min-h-[220px] md:min-h-[280px]"
              >
                <span className="absolute -right-2 -top-6 font-display font-extrabold text-[140px] md:text-[200px] leading-none text-fg/[0.05] select-none group-hover:text-primary/15 transition-colors duration-500">
                  {brand.tag}
                </span>
                <div className="relative p-6 md:p-9 flex flex-col justify-between h-full min-h-[220px] md:min-h-[280px]">
                  <p className="text-[13px] font-semibold text-primary">{brand.sub}</p>
                  <div>
                    <h3 className="font-display font-extrabold text-[34px] md:text-[48px] leading-none text-fg mb-3">{brand.name}</h3>
                    <div className="flex items-end justify-between gap-4">
                      <p className="text-[14px] text-fg/60 max-w-sm leading-relaxed">{brand.desc}</p>
                      <span className="grid place-items-center w-12 h-12 rounded-full bg-fg text-canvas group-hover:bg-primary group-hover:text-white group-hover:rotate-45 transition-all duration-300 shrink-0">
                        <span className="material-symbols-outlined text-[22px]">arrow_forward</span>
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* ── Takara Tomy ── */}
        {ttProducts.length > 0 && (
          <section className={`${WRAP} pt-14 md:pt-24 reveal`}>
            <SectionHeader tag="Official TT" title="Takara Tomy" href="/collection/takara-tomy" />
            <ProductGrid products={ttProducts} />
          </section>
        )}

        {/* ── Hasbro ── */}
        {hasbroProducts.length > 0 && (
          <section className={`${WRAP} pt-14 md:pt-24 reveal`}>
            <SectionHeader tag="Official HB" title="Hasbro" href="/collection/hasbro" />
            <ProductGrid products={hasbroProducts} />
          </section>
        )}

        {/* ── CTA ── */}
        <section className="mt-14 md:mt-24 px-3 md:px-6 reveal">
          <div className="max-w-[1440px] mx-auto relative overflow-hidden rounded-[28px] md:rounded-[40px] bg-primary text-white px-6 md:px-16 py-14 md:py-24 text-center">
            <div aria-hidden className="absolute -top-1/2 left-1/2 -translate-x-1/2 w-[80%] aspect-square rounded-full bg-white/15 blur-[100px]" />
            <div className="relative">
              <p className="inline-block rounded-full bg-white/20 px-4 py-1.5 text-[13px] font-semibold mb-5">
                Don&apos;t miss out
              </p>
              <h2
                className="font-display font-extrabold leading-[1] !tracking-[-0.035em] mb-5"
                style={{ fontSize: "clamp(2.25rem, 6vw, 4.5rem)" }}
              >
                Secure your blade
                <br />
                before it&apos;s gone
              </h2>
              <p className="text-[15px] md:text-[17px] text-white/80 max-w-md mx-auto mb-8 leading-relaxed">
                Pre-order the latest Beyblade releases and get them delivered anywhere in the Philippines. Limited
                stocks only.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link
                  href="/pre-order"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-white text-black px-8 py-4 text-[15px] font-semibold hover:scale-[1.03] active:scale-95 transition-transform"
                >
                  <span className="material-symbols-outlined text-[20px]">bolt</span>
                  Pre-order now
                </Link>
                <Link
                  href="/collection/all"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-white/15 backdrop-blur-md ring-1 ring-white/30 px-8 py-4 text-[15px] font-semibold hover:bg-white/25 active:scale-95 transition-all"
                >
                  Browse catalog
                </Link>
              </div>
            </div>
          </div>
        </section>

      </main>
      <Footer />
    </>
  );
}
