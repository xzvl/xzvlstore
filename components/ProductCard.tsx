"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "@/lib/cart-context";
import type { StoreProduct } from "@/lib/store-types";
import { sizedImageUrl } from "@/lib/image-sizes";

export default function ProductCard({
  product,
  useSocialImage = false,
  sneakPeekLabel = "Coming Soon",
  socialWithMainHover = false,
}: {
  product: StoreProduct;
  useSocialImage?: boolean;
  /** Show the social image by default and swap to the main image on hover. */
  socialWithMainHover?: boolean;
  /** Text of the disabled button shown for sneak-peek products. */
  sneakPeekLabel?: string;
}) {
  const [adding, setAdding] = useState(false);
  const [stockLimited, setStockLimited] = useState(false);
  const { addItem, isBlocked } = useCart();
  const router = useRouter();

  const social = useSocialImage || socialWithMainHover;
  const mainImage = social ? product.social_image ?? product.image : product.image;
  const hoverImage = socialWithMainHover
    ? product.social_image
      ? product.image
      : product.gallery_images[0]
    : useSocialImage
    ? null
    : product.gallery_images[0];
  const unavailable = product.sneak_peek || product.bundle_only;
  const off =
    product.sale_price && product.price > 0
      ? Math.round(((product.price - product.sale_price) / product.price) * 100)
      : 0;

  function handleAddToCart(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (unavailable || isBlocked) return;
    if (product.pre_order) {
      router.push(`/pre-order?product=${product.slug}`);
      return;
    }
    const ok = addItem({
      id: product.id,
      slug: product.slug,
      name: product.name,
      price: product.price,
      sale_price: product.sale_price,
      image: product.image,
      stock: product.stock,
      max_purchase_limit: product.max_purchase_enabled ? product.max_purchase_limit ?? null : null,
    });
    if (!ok) {
      setStockLimited(true);
      setTimeout(() => setStockLimited(false), 2000);
      return;
    }
    setAdding(true);
    setTimeout(() => setAdding(false), 1200);
  }

  const badge =
    "rounded-full px-2.5 py-1 text-[10px] font-bold leading-none backdrop-blur-md";

  return (
    <div className="group flex flex-col h-full">
      {/* Image tile */}
      <div className="relative">
        <Link
          href={`/product/${product.slug}`}
          className="block relative aspect-square rounded-card overflow-hidden bg-white ring-1 ring-line/15 group-hover:ring-primary/40 group-hover:shadow-[0_18px_40px_-18px_rgb(var(--c-primary)/0.5)] transition-all duration-300"
        >
          {mainImage ? (
            <Image
              src={sizedImageUrl(mainImage, "thumbnail") ?? mainImage}
              alt={product.name}
              fill
              className="object-contain transition-transform duration-500 group-hover:scale-[1.04]"
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
              onError={(e) => {
                if (e.currentTarget.src !== mainImage) e.currentTarget.src = mainImage;
              }}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-panel">
              <span className="material-symbols-outlined text-[48px] text-line/30">sports_esports</span>
            </div>
          )}
          {hoverImage && (
            <Image
              src={sizedImageUrl(hoverImage, "thumbnail") ?? hoverImage}
              alt=""
              fill
              className="object-contain bg-white opacity-0 group-hover:opacity-100 transition-opacity duration-300"
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
              onError={(e) => {
                if (e.currentTarget.src !== hoverImage) e.currentTarget.src = hoverImage;
              }}
            />
          )}

          {/* Badges */}
          <div className="absolute top-2.5 left-2.5 flex flex-col items-start gap-1">
            {product.pre_order && <span className={`${badge} bg-primary text-white`}>Pre-order</span>}
            {product.sneak_peek && <span className={`${badge} bg-sky-500 text-white`}>Sneak peek</span>}
            {product.bundle_only && <span className={`${badge} bg-violet-500 text-white`}>Bundle only</span>}
          </div>
          {off > 0 && (
            <span className={`${badge} absolute top-2.5 right-2.5 bg-black/80 text-white`}>−{off}%</span>
          )}
        </Link>

        {/* Quick add — floating round button on the tile */}
        {!unavailable && (
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={isBlocked}
            aria-label={product.pre_order ? "Pre-order" : stockLimited ? "Limit reached" : "Add to cart"}
            className={`absolute bottom-2.5 right-2.5 grid place-items-center w-11 h-11 rounded-full shadow-lg active:scale-90 transition-all disabled:opacity-40 disabled:cursor-not-allowed md:opacity-0 md:translate-y-1 md:group-hover:opacity-100 md:group-hover:translate-y-0 md:focus-visible:opacity-100 ${
              stockLimited
                ? "bg-red-500 text-white"
                : adding
                ? "bg-green-500 text-white animate-pop"
                : "bg-primary text-white hover:brightness-110"
            }`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 22 }}>
              {stockLimited ? "block" : adding ? "check" : product.pre_order ? "schedule" : "add_shopping_cart"}
            </span>
          </button>
        )}
      </div>

      {/* Info */}
      <div className="flex flex-col gap-1 pt-3 px-1 flex-1">
        <Link href={`/product/${product.slug}`} className="block">
          <h3 className="!font-inter !tracking-normal !font-semibold text-[14px] leading-snug text-fg line-clamp-2 group-hover:text-primary transition-colors">
            {product.name}
          </h3>
        </Link>
        <div className="flex items-baseline gap-2 mt-auto pt-0.5">
          {product.sale_price ? (
            <>
              <span className="text-[16px] font-bold text-primary tabular-nums">₱{product.sale_price.toLocaleString()}</span>
              <span className="text-[12px] text-fg/35 line-through tabular-nums">₱{product.price.toLocaleString()}</span>
            </>
          ) : (
            <span className="text-[16px] font-bold text-fg tabular-nums">₱{product.price.toLocaleString()}</span>
          )}
        </div>
        {product.sneak_peek && <p className="text-[12px] text-fg/45">{sneakPeekLabel}</p>}
        {isBlocked && !unavailable && <p className="text-[12px] text-red-400">Account blocked</p>}
        {stockLimited && <p className="text-[12px] text-red-400">Limit reached</p>}
      </div>
    </div>
  );
}
