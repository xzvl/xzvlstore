import type { Metadata } from "next";
import { getSaleProducts } from "@/lib/sale-products";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ProductCard from "@/components/ProductCard";
import BlockedBanner from "@/components/BlockedBanner";

export const dynamic = "force-dynamic";

const SOCIAL_IMAGE = "/assets/new-releases-v2.webp";
const DESCRIPTION = "Beyblade X products on sale right now. Grab them before the sale ends.";

export const metadata: Metadata = {
  title: "Sale",
  description: DESCRIPTION,
  openGraph: {
    title: "Sale - xzvl.store",
    description: DESCRIPTION,
    images: [{ url: SOCIAL_IMAGE }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Sale - xzvl.store",
    description: DESCRIPTION,
    images: [SOCIAL_IMAGE],
  },
};

export default async function SaleCollectionPage() {
  const products = await getSaleProducts();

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
              Sale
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
              <span className="material-symbols-outlined text-[64px] text-line/30 mb-6">sell</span>
              <p className="font-inter font-bold text-[18px] text-fg/40 uppercase mb-2">No sales right now</p>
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
