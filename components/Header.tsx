"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart-context";
import { useSiteContent } from "@/components/SiteContentProvider";
import { useThemeMode } from "@/lib/use-theme-mode";
import SearchBar from "@/components/SearchBar";
import ThemeToggle from "@/components/ThemeToggle";

// Phone: slim top bar (logo, theme, cart) — navigation lives in MobileTabBar.
// Tablet/desktop: floating glass pill with centered nav and an expanding search.
export default function Header() {
  const { count } = useCart();
  const { branding, header } = useSiteContent();
  const navLinks = header.navLinks;
  const pathname = usePathname() ?? "/";
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const mode = useThemeMode();
  const logo = (mode === "dark" && branding.logoImageUrlDark) || branding.logoImageUrl;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => setSearchOpen(false), [pathname]);

  const iconBtn =
    "relative grid place-items-center w-10 h-10 rounded-full text-header-fg/70 hover:text-header-fg hover:bg-header-fg/10 active:scale-90 transition-all";

  return (
    <header className="sticky top-0 z-50 px-3 md:px-6 pt-2 md:pt-3">
      <div
        className={`max-w-[1440px] mx-auto h-14 md:h-16 flex items-center gap-2 md:gap-6 rounded-full pl-4 md:pl-6 pr-2 border transition-all duration-300 backdrop-blur-xl backdrop-saturate-150 ${
          scrolled
            ? "bg-header/80 border-header-fg/10 shadow-[0_10px_40px_-12px_rgba(0,0,0,0.45)]"
            : "bg-header/50 border-transparent"
        }`}
      >
        {/* Logo */}
        <Link href="/" className="font-display font-extrabold text-[20px] shrink-0 tracking-tight" aria-label="xzvl.store home">
          {logo ? (
            <span className="relative block h-7 md:h-9 w-32">
              <Image src={logo} alt="xzvl.store" fill sizes="128px" className="object-contain object-left" priority />
            </span>
          ) : (
            <>
              <span className="text-header-fg">xzvl</span>
              <span className="text-primary">.</span>
              <span className="text-header-fg">store</span>
            </>
          )}
        </Link>

        {/* Center nav (tablet+) */}
        <nav className="hidden md:flex items-center gap-1 flex-1 justify-center" aria-label="Main">
          {navLinks.map((link, i) => {
            const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link
                key={`${link.href}-${i}`}
                href={link.href}
                className={`rounded-full px-3 lg:px-4 py-2 text-[14px] font-medium transition-colors ${
                  active
                    ? "bg-header-fg/10 text-header-fg"
                    : "text-header-fg/60 hover:text-header-fg hover:bg-header-fg/5"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-0.5 ml-auto md:ml-0">
          <button
            onClick={() => setSearchOpen((v) => !v)}
            className={`${iconBtn} hidden md:grid`}
            aria-label="Search"
            aria-expanded={searchOpen}
            type="button"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 22 }}>
              {searchOpen ? "close" : "search"}
            </span>
          </button>
          <ThemeToggle className={iconBtn} />
          <Link href="/account" className={`${iconBtn} hidden md:grid`} aria-label="Account">
            <span className="material-symbols-outlined" style={{ fontSize: 22 }}>person</span>
          </Link>
          <Link
            href="/cart"
            className="relative flex items-center gap-2 h-10 rounded-full bg-primary text-white pl-3 pr-3 md:pr-4 hover:brightness-110 active:scale-95 transition-all"
            aria-label={`Cart, ${count} items`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 20 }}>shopping_bag</span>
            <span className="text-[13px] font-semibold tabular-nums">{count}</span>
          </Link>
        </div>
      </div>

      {/* Search drop-down (tablet+; phones use the tab-bar sheet) */}
      {searchOpen && (
        <div className="hidden md:block max-w-[720px] mx-auto mt-2 animate-fade-up">
          <div className="glass rounded-full p-1 shadow-2xl">
            <SearchBar autoFocus onSubmit={() => setSearchOpen(false)} />
          </div>
        </div>
      )}
    </header>
  );
}
