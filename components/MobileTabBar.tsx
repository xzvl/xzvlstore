"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart-context";
import SearchBar from "@/components/SearchBar";

// App-style bottom navigation for phones (hidden from md up, where the header
// carries navigation). Floating glass pill with an active "bubble", plus a
// bottom sheet for search.
const TABS = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/collection/all", label: "Shop", icon: "grid_view" },
  { href: "#search", label: "Search", icon: "search" },
  { href: "/cart", label: "Cart", icon: "shopping_bag" },
  { href: "/account", label: "Account", icon: "person" },
] as const;

export default function MobileTabBar() {
  const pathname = usePathname() ?? "/";
  const { count } = useCart();
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => setSearchOpen(false), [pathname]);

  if (["/admin", "/checkout", "/product/"].some((p) => pathname.startsWith(p))) return null;

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

  return (
    <>
      {searchOpen && (
        <div className="md:hidden fixed inset-0 z-[120]">
          <button
            type="button"
            aria-label="Close search"
            onClick={() => setSearchOpen(false)}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-fade-in"
          />
          <div className="absolute inset-x-0 bottom-0 glass rounded-t-[28px] px-4 pt-3 pb-[calc(24px+env(safe-area-inset-bottom))] animate-sheet-up">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-fg/20" />
            <p className="font-display text-[20px] font-bold text-fg mb-3">What are you looking for?</p>
            <SearchBar autoFocus onSubmit={() => setSearchOpen(false)} />
          </div>
        </div>
      )}

      <nav
        aria-label="Primary"
        className="md:hidden fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-[110] glass rounded-[26px] shadow-[0_12px_40px_-8px_rgba(0,0,0,0.5)]"
      >
        <ul className="grid grid-cols-5 p-1.5">
          {TABS.map((t) => {
            const active = t.href === "#search" ? searchOpen : !searchOpen && isActive(t.href);
            const inner = (
              <span
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-[20px] py-2 transition-all duration-300 ${
                  active ? "bg-primary text-white" : "text-fg/60"
                }`}
              >
                <span
                  className="material-symbols-outlined"
                  style={{
                    fontSize: 22,
                    fontVariationSettings: `"FILL" ${active ? 1 : 0}, "wght" 500`,
                  }}
                >
                  {t.icon}
                </span>
                <span className="text-[10px] font-semibold leading-none">{t.label}</span>
                {t.href === "/cart" && count > 0 && (
                  <span
                    key={count}
                    className="absolute top-1 left-1/2 ml-2 min-w-[16px] h-4 px-1 rounded-full bg-fg text-canvas text-[9px] font-bold flex items-center justify-center animate-pop"
                  >
                    {count > 9 ? "9+" : count}
                  </span>
                )}
              </span>
            );
            return (
              <li key={t.label}>
                {t.href === "#search" ? (
                  <button type="button" onClick={() => setSearchOpen((v) => !v)} className="w-full" aria-label="Search">
                    {inner}
                  </button>
                ) : (
                  <Link href={t.href} className="block" aria-current={active ? "page" : undefined}>
                    {inner}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
