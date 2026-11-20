"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useCart, type CartItem as CartLine } from "@/lib/cart-context";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BlockedBanner from "@/components/BlockedBanner";
import { matchArea, useAreas, useShippingQuote } from "@/components/AreaFields";
import { supabaseClient } from "@/lib/supabase-client";
import { Skeleton } from "@/components/Skeleton";

export default function CartPage() {
  const { items, removeItem, updateQty, total, count, revalidateCart } = useCart();

  useEffect(() => {
    revalidateCart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <Header />
      <main className="bg-canvas min-h-screen">
        <div className="max-w-[1440px] mx-auto px-4 md:px-8 lg:px-12 py-12">
          {/* Page title */}
          <div className="mb-10">
            <p className="font-mono text-[10px] tracking-[0.25em] uppercase text-primary mb-1.5">
              // Shopping Cart
            </p>
            <h1 className="font-inter font-black text-[32px] md:text-[40px] uppercase leading-none text-fg">
              Your Cart
              {count > 0 && (
                <span className="text-accent/30 text-[0.6em] ml-4">
                  ({count} {count === 1 ? "item" : "items"})
                </span>
              )}
            </h1>
          </div>

          <BlockedBanner />

          {items.length === 0 ? (
            <EmptyCart />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Items */}
              <div className="lg:col-span-2 space-y-3">
                {items.map((item) => (
                  <CartItem
                    key={item.id}
                    item={item}
                    onQtyChange={(qty) => updateQty(item.id, qty)}
                    onRemove={() => removeItem(item.id)}
                  />
                ))}
              </div>

              {/* Summary */}
              <div className="lg:col-span-1">
                <OrderSummary total={total} count={count} />
              </div>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}

function EmptyCart() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <span className="material-symbols-outlined text-[64px] text-line/40 mb-6">
        shopping_cart
      </span>
      <p className="font-inter font-bold text-[20px] text-fg/60 mb-2 uppercase">
        Your cart is empty
      </p>
      <p className="font-mono text-[12px] text-accent/30 mb-8">
        Add some products to get started.
      </p>
      <Link
        href="/collection/new-releases"
        className="inline-flex items-center gap-3 px-8 py-3 rounded-full bg-primary text-white font-mono text-[11px] tracking-[0.2em] uppercase hover:brightness-110 transition-all"
      >
        <span className="material-symbols-outlined text-[16px]">storefront</span>
        Browse Products
      </Link>
    </div>
  );
}

function CartItem({
  item,
  onQtyChange,
  onRemove,
}: {
  item: CartLine;
  onQtyChange: (qty: number) => void;
  onRemove: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const unitPrice = item.sale_price ?? item.price;
  const subtotal = unitPrice * item.qty;
  const href = item.bundle ? `/bundle/${item.bundle.id}` : `/product/${item.slug}`;

  const purchaseLimitBinding =
    item.max_purchase_limit != null &&
    (item.stock == null || item.max_purchase_limit <= item.stock);
  const cap = purchaseLimitBinding ? item.max_purchase_limit! : item.stock;
  const atMax = cap != null && item.qty >= cap;

  function handleIncrement() {
    if (atMax) {
      setError(purchaseLimitBinding ? `Max ${cap} per customer` : `Max stock is ${cap}`);
      setTimeout(() => setError(null), 3000);
      return;
    }
    onQtyChange(item.qty + 1);
  }

  return (
    <div className="flex gap-4 bg-panel border border-line/25 p-4 rounded-2xl">
      {/* Image */}
      <Link href={href} className="shrink-0">
        <div className="relative w-20 h-20 bg-canvas border border-line/20 overflow-hidden rounded-2xl">
          <Image
            src={item.image}
            alt={item.name}
            fill
            sizes="80px"
            className="object-contain p-1"
          />
        </div>
      </Link>

      {/* Info */}
      <div className="flex-1 min-w-0 flex flex-col justify-between">
        <div>
          <Link href={href}>
            <h3 className="font-inter font-bold text-[13px] text-fg leading-snug hover:text-primary transition-colors line-clamp-2">
              {item.bundle && (
                <span className="inline-block bg-primary px-1.5 py-px mr-1.5 font-mono text-[9px] text-white tracking-widest uppercase align-middle">
                  Bundle
                </span>
              )}
              {item.name}
            </h3>
          </Link>
          {item.bundle && (
            <ul className="mt-1 space-y-0.5">
              {item.bundle.items.map((b) => (
                <li key={b.product_id} className="font-mono text-[10px] text-accent/50 truncate">
                  {b.qty}× {b.name}
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-mono text-[12px] text-primary">
              ₱{unitPrice.toLocaleString()}
            </span>
            {item.sale_price && (
              <span className="font-mono text-[10px] text-fg/25 line-through">
                ₱{item.price.toLocaleString()}
              </span>
            )}
            {item.bundle && item.sale_price != null && item.price > item.sale_price && (
              <span className="font-mono text-[10px] text-green-500">
                Save ₱{(item.price - item.sale_price).toLocaleString()}
              </span>
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-col gap-1 mt-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center border border-line/40 rounded-2xl">
              <button
                onClick={() => onQtyChange(item.qty - 1)}
                className="w-8 h-8 flex items-center justify-center text-fg/40 hover:text-primary transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">remove</span>
              </button>
              <span className="w-8 text-center font-mono text-[13px] text-fg">
                {item.qty}
              </span>
              <button
                onClick={handleIncrement}
                disabled={atMax}
                className="w-8 h-8 flex items-center justify-center text-fg/40 hover:text-primary transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined text-[16px]">add</span>
              </button>
            </div>
            <button
              onClick={onRemove}
              className="font-mono text-[10px] tracking-widest uppercase text-fg/25 hover:text-primary transition-colors"
            >
              Remove
            </button>
          </div>
          {error && (
            <p className="font-mono text-[10px] text-red-400">{error}</p>
          )}
        </div>
      </div>

      {/* Subtotal */}
      <div className="shrink-0 text-right flex flex-col justify-between">
        <span className="font-inter font-black text-[16px] text-fg">
          ₱{subtotal.toLocaleString()}
        </span>
      </div>
    </div>
  );
}

/**
 * J&T estimate to a logged-in customer's saved billing address, the address
 * checkout starts with. Guests (or no saved city) get no quote.
 */
function useCartShipping(total: number) {
  const { items } = useCart();
  const [address, setAddress] = useState<{ state: string; city: string } | null>(null);

  useEffect(() => {
    supabaseClient.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      const res = await fetch("/api/account/profile", {
        headers: { Authorization: `Bearer ${data.session.access_token}` },
      });
      if (!res.ok) return;
      const profile = await res.json();
      if (profile.billing_state && profile.billing_city) {
        setAddress({ state: profile.billing_state, city: profile.billing_city });
      }
    });
  }, []);

  const provinces = useAreas(address ? undefined : null);
  const province = address ? matchArea(provinces.areas, address.state) : undefined;
  const cities = useAreas(province?.id ?? null);
  const city = address ? matchArea(cities.areas, address.city) : undefined;

  // Bundles ship as their individual products, same as checkout.
  const quoteItems = items.flatMap((item) =>
    item.bundle
      ? item.bundle.items.map((b) => ({ product_id: b.product_id, qty: b.qty * item.qty }))
      : [{ product_id: item.id, qty: item.qty }]
  );
  const quote = useShippingQuote({
    enabled: !!(province && city),
    provinceId: province?.id ?? "",
    cityId: city?.id ?? "",
    items: quoteItems,
    goodsValue: total,
  });
  return { quote, place: province && city ? `${city.name}, ${province.name}` : null };
}

function OrderSummary({ total, count }: { total: number; count: number }) {
  const { isBlocked } = useCart();
  const shipping = useCartShipping(total);
  const fee = shipping.quote.quote?.fee ?? null;
  return (
    <div className="sticky top-20 bg-panel border border-line/25 p-6 space-y-5 rounded-2xl">
      <h2 className="font-inter font-bold text-[16px] uppercase text-fg">
        Order Summary
      </h2>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[12px] text-accent/50">Subtotal ({count} items)</span>
          <span className="font-mono text-[13px] text-fg">₱{total.toLocaleString()}</span>
        </div>
        <div>
          <div className="flex items-center justify-between">
            <span className="font-mono text-[12px] text-accent/50">
              Shipping{shipping.place && <span className="text-accent/30"> · J&amp;T</span>}
            </span>
            {shipping.quote.loading ? (
              <Skeleton className="h-4 w-14" />
            ) : fee != null ? (
              <span className="font-mono text-[12px] text-fg">₱{fee.toLocaleString()}</span>
            ) : (
              <span className="font-mono text-[12px] text-accent/50 italic">TBA</span>
            )}
          </div>
          {shipping.place && fee != null && (
            <p className="font-mono text-[10px] text-accent/40 mt-1">To {shipping.place}</p>
          )}
        </div>
      </div>

      <div className="h-px bg-line/30" />

      <div className="flex items-center justify-between">
        <span className="font-mono text-[12px] uppercase text-fg">Estimated Total</span>
        <span className="font-inter font-black text-[22px] text-primary">
          ₱{(total + (fee ?? 0)).toLocaleString()}
        </span>
      </div>

      {isBlocked ? (
        <button
          disabled
          className="flex items-center justify-center gap-3 w-full py-4 bg-panel border border-red-500/40 text-red-400/70 font-mono text-[11px] tracking-[0.2em] uppercase cursor-not-allowed rounded-2xl"
        >
          <span className="material-symbols-outlined text-[16px]">gpp_bad</span>
          Account Blocked
        </button>
      ) : (
        <Link
          href="/checkout"
          className="flex items-center justify-center gap-3 w-full py-4 rounded-full bg-primary text-white font-mono text-[11px] tracking-[0.2em] uppercase hover:brightness-110 active:scale-[0.98] transition-all"
        >
          <span className="material-symbols-outlined text-[16px]">lock</span>
          Proceed to Checkout
        </Link>
      )}

      <Link
        href="/collection/new-releases"
        className="flex items-center justify-center gap-2 w-full py-3 border border-line/40 font-mono text-[10px] tracking-widest uppercase text-fg/40 hover:text-primary hover:border-primary transition-all rounded-2xl"
      >
        Continue Shopping
      </Link>

      <p className="font-mono text-[10px] text-accent/25 text-center leading-relaxed">
        {fee != null
          ? "J&T estimate to your saved address — you can change it at checkout."
          : "Shipping fee will be confirmed upon order processing."}
      </p>
    </div>
  );
}
