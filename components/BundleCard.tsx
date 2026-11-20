"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useCart } from "@/lib/cart-context";
import { bundleCartId, bundleCartPrices, bundleImage, bundlePurchaseLimit, percentOff, type ResolvedBundle } from "@/lib/bundle-types";
import { sizedImageUrl } from "@/lib/image-sizes";

const FALLBACK_IMAGE = "/assets/favicon.webp";

export default function BundleCard({ bundle }: { bundle: ResolvedBundle }) {
  const [adding, setAdding] = useState(false);
  const [stockLimited, setStockLimited] = useState(false);
  const { addItem, isBlocked } = useCart();

  const image = bundleImage(bundle);
  const { price, sale_price } = bundleCartPrices(bundle);
  const pay = sale_price ?? price;
  const savings = price - pay;
  const off = percentOff({ regular_total: price, discount: savings });

  function handleAddToCart() {
    if (isBlocked) return;
    const ok = addItem({
      id: bundleCartId(bundle.id),
      slug: "",
      name: bundle.name,
      price,
      sale_price,
      image: image ?? FALLBACK_IMAGE,
      stock: bundle.stock,
      max_purchase_limit: bundlePurchaseLimit(bundle),
      bundle: {
        id: bundle.id,
        items: bundle.components.map((c) => ({
          product_id: c.product_id, name: c.name, qty: c.qty, unit_price: c.unit_price,
        })),
      },
    });
    if (!ok) {
      setStockLimited(true);
      setTimeout(() => setStockLimited(false), 2000);
      return;
    }
    setAdding(true);
    setTimeout(() => setAdding(false), 1200);
  }

  return (
    <div className="group flex flex-col h-full rounded-card bg-panel ring-1 ring-line/20 hover:ring-primary/40 overflow-hidden transition-all duration-300 hover:shadow-[0_18px_40px_-18px_rgb(var(--c-primary)/0.5)]">
      {/* Image */}
      <Link href={`/bundle/${bundle.id}`} className="relative block aspect-[4/3] bg-white overflow-hidden">
        {image ? (
          <Image
            src={sizedImageUrl(image, "medium") ?? image}
            alt={bundle.name}
            fill
            className="object-contain p-3 transition-transform duration-500 group-hover:scale-[1.04]"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            onError={(e) => { if (e.currentTarget.src !== image) e.currentTarget.src = image; }}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-panel">
            <span className="material-symbols-outlined text-[48px] text-line/30">package_2</span>
          </div>
        )}
        <span className="absolute top-3 left-3 rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold leading-none text-white">
          Bundle
        </span>
        {off > 0 && (
          <span className="absolute top-3 right-3 rounded-full bg-green-600 px-2.5 py-1 text-[10px] font-bold leading-none text-white">
            Save {off}%
          </span>
        )}
      </Link>

      {/* Info */}
      <div className="flex flex-col gap-3 p-4 flex-1">
        <Link href={`/bundle/${bundle.id}`}>
          <h3 className="!font-inter !tracking-normal !font-semibold text-[15px] leading-snug text-fg line-clamp-2 hover:text-primary transition-colors">
            {bundle.name}
          </h3>
        </Link>

        <ul className="flex flex-wrap gap-1.5">
          {bundle.components.slice(0, 4).map((c) => (
            <li key={c.product_id} className="max-w-full truncate rounded-full bg-fg/[0.06] px-2.5 py-1 text-[11px] text-fg/70">
              <span className="font-semibold text-fg">{c.qty}×</span> {c.name}
            </li>
          ))}
          {bundle.components.length > 4 && (
            <li className="rounded-full bg-fg/[0.06] px-2.5 py-1 text-[11px] text-fg/70">+{bundle.components.length - 4} more</li>
          )}
        </ul>

        <div className="mt-auto flex items-end justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-[20px] font-bold text-primary tabular-nums">₱{pay.toLocaleString()}</span>
              {savings > 0 && (
                <span className="text-[12px] text-fg/35 line-through tabular-nums">₱{price.toLocaleString()}</span>
              )}
            </div>
            {savings > 0 && <p className="text-[12px] font-medium text-green-500">You save ₱{savings.toLocaleString()}</p>}
          </div>
          <button
            onClick={handleAddToCart}
            disabled={isBlocked}
            aria-label="Add bundle to cart"
            className={`shrink-0 grid place-items-center w-11 h-11 rounded-full active:scale-90 transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
              stockLimited ? "bg-red-500 text-white" : adding ? "bg-green-500 text-white animate-pop" : "bg-primary text-white hover:brightness-110"
            }`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 22 }}>
              {stockLimited ? "block" : adding ? "check" : "add_shopping_cart"}
            </span>
          </button>
        </div>
        {isBlocked && <p className="text-[12px] text-red-400 -mt-1">Account blocked</p>}
        {stockLimited && <p className="text-[12px] text-red-400 -mt-1">Limit reached</p>}
      </div>
    </div>
  );
}
