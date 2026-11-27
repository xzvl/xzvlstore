"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSiteContent } from "@/components/SiteContentProvider";
import { ActionMenu, Button, ToastProvider, cx } from "@/components/admin/ui";

type NavItem = { href: string; label: string; icon: string };

const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "Overview",
    items: [
      { href: "/admin", label: "Dashboard", icon: "space_dashboard" },
      { href: "/admin/analytics", label: "Analytics", icon: "monitoring" },
    ],
  },
  {
    group: "Sales",
    items: [
      { href: "/admin/pos", label: "Point of Sale", icon: "point_of_sale" },
      { href: "/admin/orders", label: "Orders", icon: "receipt_long" },
      { href: "/admin/customers", label: "Customers", icon: "group" },
    ],
  },
  {
    group: "Catalog",
    items: [
      { href: "/admin/products", label: "Products", icon: "inventory_2" },
      { href: "/admin/bundle-products", label: "Bundle Products", icon: "package_2" },
      { href: "/admin/taxonomy", label: "Taxonomy", icon: "account_tree" },
    ],
  },
  {
    group: "Finance",
    items: [
      { href: "/admin/ledger", label: "Ledger", icon: "account_balance_wallet" },
      { href: "/admin/bir", label: "BIR Tax", icon: "request_quote" },
    ],
  },
  {
    group: "Settings",
    items: [{ href: "/admin/content", label: "Site Content", icon: "web" }],
  },
  {
    group: "Pages",
    items: [
      { href: "/admin/content/privacy-policy", label: "Privacy Policy", icon: "shield_person" },
      { href: "/admin/content/return-policy", label: "Refund Policy", icon: "assignment_return" },
      { href: "/admin/content/terms", label: "Terms & Conditions", icon: "gavel" },
      { href: "/admin/content/how-to-use", label: "How to Use", icon: "menu_book" },
      { href: "/admin/content/faqs", label: "FAQs", icon: "help" },
    ],
  },
];

const ALL_ITEMS = NAV.flatMap((g) => g.items);

// Primary destinations pinned to the phone bottom bar (everything else is under "Menu").
const BOTTOM_NAV: NavItem[] = [
  { href: "/admin", label: "Home", icon: "space_dashboard" },
  { href: "/admin/orders", label: "Orders", icon: "receipt_long" },
  { href: "/admin/pos", label: "POS", icon: "point_of_sale" },
  { href: "/admin/products", label: "Products", icon: "inventory_2" },
];

// Trailing breadcrumb for create / edit sub-pages.
function subPageLabel(pathname: string, base: string | undefined): string | null {
  if (!base || pathname === base) return null;
  const rest = pathname.slice(base.length).split("/").filter(Boolean);
  if (rest[0] === "new") return "New";
  return rest.length ? "Edit" : null;
}
const COLLAPSED_KEY = "admin-sidebar-collapsed";

function isActive(pathname: string, href: string) {
  // /admin/content has sibling page editors under it, so it only owns its own URL.
  return href === "/admin" || href === "/admin/content" ? pathname === href : pathname.startsWith(href);
}

function Brand({ compact = false }: { compact?: boolean }) {
  const { branding, colors } = useSiteContent();
  // /admin is pinned to Colors → Default mode (ForceThemeMode), never the
  // visitor's own toggle, so the favicon variant is picked from that setting.
  const favicon = (colors.defaultMode === "dark" && branding.faviconUrlDark) || branding.faviconUrl;

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      {favicon ? (
        <span className="relative w-8 h-8 rounded-lg overflow-hidden flex-shrink-0">
          <Image src={favicon} alt="xzvl.store" fill sizes="32px" className="object-cover" />
        </span>
      ) : (
        <span className="w-8 h-8 rounded-lg bg-primary text-white flex items-center justify-center font-bold text-[14px] flex-shrink-0 shadow-sm shadow-primary/30">
          X
        </span>
      )}
      {!compact && (
        <div className="min-w-0 leading-tight">
          <p className="text-[13px] font-semibold text-fg truncate">xzvl.store</p>
          <p className="text-[11px] text-accent/60 truncate">Back office</p>
        </div>
      )}
    </div>
  );
}

function NavList({
  pathname,
  collapsed = false,
  onNavigate,
  }: {
    pathname: string;
    collapsed?: boolean;
    onNavigate?: () => void;
  }) {
  return (
    <nav className="flex flex-col gap-5 px-3 py-4 flex-1 overflow-y-auto">
      {NAV.map((g) => (
        <div key={g.group} className="space-y-0.5">
          {collapsed ? (
            <div className="mx-2 mb-2 border-t border-line/30 first:hidden" />
          ) : (
            <p className="px-2.5 pb-1.5 text-[10px] font-medium uppercase tracking-wider text-accent/50">{g.group}</p>
          )}
          {g.items.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                className={`ui-focus group relative flex items-center gap-3 rounded-md py-2.5 lg:py-2 text-[14px] lg:text-[13px] transition-colors ${
                  collapsed ? "justify-center px-2" : "px-2.5"
                } ${active ? "bg-primary/10 text-fg font-medium" : "text-accent/80 hover:text-fg hover:bg-fg/[0.04]"}`}
              >
                {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-primary" />}
                <span
                  className={`material-symbols-outlined text-[18px] ${active ? "text-primary" : "text-accent/60 group-hover:text-fg"}`}
                >
                  {item.icon}
                </span>
                {!collapsed && item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function SidebarFooter({ collapsed = false, onLogout }: { collapsed?: boolean; onLogout: () => void }) {
  const row = `ui-focus flex items-center gap-3 rounded-md py-2.5 lg:py-2 text-[14px] lg:text-[13px] text-accent/80 hover:text-fg hover:bg-fg/[0.04] transition-colors w-full text-left ${
    collapsed ? "justify-center px-2" : "px-2.5"
  }`;
  return (
    <div className="px-3 py-3 border-t border-line/30 space-y-0.5">
      <Link href="/" target="_blank" title={collapsed ? "View store" : undefined} className={row}>
        <span className="material-symbols-outlined text-[18px] text-accent/60">open_in_new</span>
        {!collapsed && "View store"}
      </Link>
      <button onClick={onLogout} title={collapsed ? "Log out" : undefined} className={row}>
        <span className="material-symbols-outlined text-[18px] text-accent/60">logout</span>
        {!collapsed && "Log out"}
      </button>
      {!collapsed && (
        <div className="flex items-center gap-2.5 mt-2 px-2.5 py-2 rounded-md bg-fg/[0.03] border border-line/30">
          <span className="w-7 h-7 rounded-full bg-primary/15 text-primary text-[12px] font-semibold flex items-center justify-center flex-shrink-0">
            A
          </span>
          <div className="min-w-0 leading-tight">
            <p className="text-[12px] font-medium text-fg truncate">Administrator</p>
            <p className="text-[11px] text-accent/60 truncate">Full access</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSED_KEY) === "1");
    } catch {}
  }, []);

  // Drawer: close on Escape, lock page scroll while open.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("keydown", onKey);
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = prev;
    };
  }, [menuOpen]);

  const toggleCollapsed = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSED_KEY, c ? "0" : "1");
      } catch {}
      return !c;
    });

  const logout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    router.push("/admin/login");
  };

  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  const current = ALL_ITEMS.filter((i) => isActive(pathname, i.href)).at(-1);
  const subLabel = subPageLabel(pathname, current?.href);
  const today = new Date().toLocaleDateString("en-PH", {
    weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Manila",
  });

  return (
    <ToastProvider>
    <a
      href="#admin-main"
      className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-[14px] focus:text-white"
    >
      Skip to content
    </a>
    <div className="min-h-dvh lg:h-screen lg:overflow-hidden bg-deep flex flex-col lg:flex-row">
      {/* Mobile drawer */}
      {menuOpen && (
        <>
          <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] lg:hidden" onClick={() => setMenuOpen(false)} />
          <aside role="dialog" aria-modal="true" aria-label="Navigation menu" className="fixed top-0 left-0 z-50 h-dvh w-72 max-w-[85vw] bg-canvas border-r border-line/40 flex flex-col lg:hidden shadow-2xl pb-[env(safe-area-inset-bottom)]">
            <div className="flex items-center justify-between h-14 px-4 border-b border-line/30">
              <Brand />
              <button
                onClick={() => setMenuOpen(false)}
                className="ui-focus w-11 h-11 -mr-2 rounded-md flex items-center justify-center text-accent/70 hover:text-fg hover:bg-fg/[0.05] transition-colors"
                aria-label="Close menu"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <NavList pathname={pathname} onNavigate={() => setMenuOpen(false)} />
            <SidebarFooter onLogout={logout} />
          </aside>
        </>
      )}

      {/* Desktop sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col ${collapsed ? "w-[68px]" : "w-60"} flex-shrink-0 lg:h-full bg-canvas border-r border-line/40 transition-[width] duration-200`}
      >
        <div className={`flex items-center h-14 border-b border-line/30 ${collapsed ? "justify-center px-2" : "px-4"}`}>
          <Brand compact={collapsed} />
        </div>
        <NavList pathname={pathname} collapsed={collapsed} />
        <SidebarFooter collapsed={collapsed} onLogout={logout} />
      </aside>

      <div className="flex-1 min-w-0 flex flex-col lg:h-full">
        {/* Top bar */}
        <header className="sticky top-0 z-30 h-14 flex-shrink-0 flex items-center gap-2 sm:gap-3 px-3 sm:px-4 md:px-6 bg-canvas/90 backdrop-blur border-b border-line/30">
          <button
            onClick={() => setMenuOpen(true)}
            className="ui-focus lg:hidden w-11 h-11 -ml-2 rounded-md flex items-center justify-center text-accent/70 hover:text-fg hover:bg-fg/[0.05] transition-colors"
            aria-label="Open menu"
            aria-expanded={menuOpen}
          >
            <span className="material-symbols-outlined text-[20px]">menu</span>
          </button>
          <button
            onClick={toggleCollapsed}
            className="ui-focus hidden lg:flex w-8 h-8 -ml-2 rounded-md items-center justify-center text-accent/70 hover:text-fg hover:bg-fg/[0.05] transition-colors"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <span className="material-symbols-outlined text-[20px]">{collapsed ? "left_panel_open" : "left_panel_close"}</span>
          </button>
          <div className="lg:hidden">
            <Brand compact />
          </div>
          <nav className="flex items-center gap-1.5 text-[14px] min-w-0" aria-label="Breadcrumb">
            <Link href="/admin" className="ui-focus rounded text-accent/60 hover:text-fg transition-colors hidden sm:inline">
              Admin
            </Link>
            {current && (
              <>
                <span className="material-symbols-outlined text-[16px] text-accent/40 hidden sm:inline" aria-hidden>chevron_right</span>
                {subLabel ? (
                  <Link href={current.href} className="ui-focus rounded text-accent/70 hover:text-fg transition-colors truncate">
                    {current.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="text-fg font-medium truncate">{current.label}</span>
                )}
              </>
            )}
            {subLabel && (
              <>
                <span className="material-symbols-outlined text-[16px] text-accent/40" aria-hidden>chevron_right</span>
                <span aria-current="page" className="text-fg font-medium">{subLabel}</span>
              </>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden md:inline-flex items-center gap-1.5 text-[12px] text-accent/60 px-2.5 h-8 rounded-md border border-line/30 tabular-nums">
              <span className="material-symbols-outlined text-[15px]" aria-hidden>calendar_today</span>
              {today}
            </span>
            <Button href="/admin/orders/new" size="sm" icon="add" className="max-sm:hidden">
              New order
            </Button>
            <ActionMenu
              label="Account menu"
              icon="account_circle"
              items={[
                { label: "View store", icon: "open_in_new", href: "/" },
                { label: "New order", icon: "add_shopping_cart", href: "/admin/orders/new" },
                { label: "Log out", icon: "logout", onClick: logout, destructive: true },
              ]}
            />
          </div>
        </header>

        <main
          id="admin-main"
          tabIndex={-1}
          className="flex-1 min-w-0 p-4 md:p-6 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-6 lg:overflow-y-auto focus:outline-none"
        >
          <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        </main>
      </div>

      {/* Phone bottom navigation */}
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line/40 bg-canvas/95 backdrop-blur pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {BOTTOM_NAV.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cx(
                "ui-focus flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
                active ? "text-primary" : "text-accent/70 active:text-fg"
              )}
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden>
                {item.icon}
              </span>
              {item.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="ui-focus flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-accent/70 transition-colors active:text-fg"
        >
          <span className="material-symbols-outlined text-[22px]" aria-hidden>menu</span>
          Menu
        </button>
      </nav>
    </div>
    </ToastProvider>
  );
}
