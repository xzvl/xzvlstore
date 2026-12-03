"use client";

import { useRef, useState, useCallback } from "react";
import type { StoreProduct } from "@/lib/store-types";
import ProductCard from "@/components/ProductCard";

// Phone/small-tablet swipe rail: ~2.3 cards visible so the next one peeks in,
// with a progress pill below.
export default function MobileProductCarousel({
  products,
  socialWithMainHover = false,
}: {
  products: StoreProduct[];
  socialWithMainHover?: boolean;
}) {
  const n = products.length;
  const [progress, setProgress] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  const onScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setProgress(max > 0 ? el.scrollLeft / max : 0);
  }, []);

  if (n === 0) return null;

  return (
    <div className="md:hidden">
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="flex overflow-x-auto snap-x snap-mandatory gap-3 -mx-4 px-4 pb-2 scrollbar-none scroll-pl-4"
      >
        {products.map((p) => (
          <div key={p.id} className="snap-start flex-shrink-0 w-[43%] min-[480px]:w-[30%]">
            <ProductCard product={p} socialWithMainHover={socialWithMainHover} />
          </div>
        ))}
      </div>

      <div className="mx-auto mt-4 h-1 w-24 rounded-full bg-fg/10 overflow-hidden" aria-hidden>
        <div
          className="h-full w-1/3 rounded-full bg-primary transition-transform duration-150"
          style={{ transform: `translateX(${progress * 200}%)` }}
        />
      </div>
    </div>
  );
}
