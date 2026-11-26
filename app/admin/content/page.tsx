"use client";

import { useEffect, useState } from "react";
import type { SiteContent } from "@/lib/site-content";
import BrandingTab from "./_BrandingTab";
import HeaderTab from "./_HeaderTab";
import HeroTab from "./_HeroTab";
import FooterTab from "./_FooterTab";
import ImageOptimizationTab from "./_ImageOptimizationTab";
import PosTab from "./_PosTab";
import MaintenanceTab from "./_MaintenanceTab";
import ColorsTab from "./_ColorsTab";
import PaymentTab from "./_PaymentTab";
import ShippingTab from "./_ShippingTab";
import EmailTab from "./_EmailTab";
import { Alert, Button, PageHeader, SkeletonRows, useToast } from "@/components/admin/ui";

const TABS = [
  { key: "branding", label: "Branding", icon: "image" },
  { key: "pos", label: "Point of sale", icon: "point_of_sale" },
  { key: "payment", label: "Payment", icon: "payments" },
  { key: "shipping", label: "Shipping", icon: "local_shipping" },
  { key: "header", label: "Header", icon: "web_asset" },
  { key: "hero", label: "Hero", icon: "slideshow" },
  { key: "footer", label: "Footer", icon: "vertical_align_bottom" },
  { key: "images", label: "Images", icon: "photo_library" },
  { key: "email", label: "Email", icon: "mail" },
  { key: "colors", label: "Colors", icon: "palette" },
  { key: "maintenance", label: "Maintenance", icon: "construction" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

function ClearCacheButton() {
  const [clearing, setClearing] = useState(false);
  const toast = useToast();

  async function clearCache() {
    setClearing(true);
    try {
      const res = await fetch("/api/admin/revalidate", { method: "POST" });
      if (!res.ok) throw new Error();
      toast.success("Cache cleared. Pages will rebuild on their next visit.");
    } catch {
      toast.error("Failed to clear the cache.");
    } finally {
      setClearing(false);
    }
  }

  return (
    <Button
      variant="outline"
      icon="cleaning_services"
      loading={clearing}
      onClick={clearCache}
      title="Purge the cached storefront pages (Vercel) so they re-fetch the latest data from Supabase"
    >
      Clear cache
    </Button>
  );
}

export default function AdminContentPage() {
  const [content, setContent] = useState<(SiteContent & { maintenanceForced: boolean }) | null>(null);
  const [active, setActive] = useState<TabKey>("branding");
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    fetch("/api/admin/site-content", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then(setContent)
      .catch(() => setLoadError(true));
  }, []);

  function onTabKey(e: React.KeyboardEvent, i: number) {
    let n = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % TABS.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = TABS.length - 1;
    if (n < 0) return;
    e.preventDefault();
    setActive(TABS[n].key);
    document.getElementById(`content-tab-${TABS[n].key}`)?.focus();
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-5xl">
        <PageHeader title="Site content" />
        <Alert tone="danger" title="Failed to load site content.">Reload the page to try again.</Alert>
      </div>
    );
  }

  if (!content) {
    return <SkeletonRows />;
  }

  return (
    <div className="mx-auto min-w-0 max-w-5xl">
      <PageHeader
        title="Site content"
        description="Edit the storefront's logo, menus, homepage hero, footer and colors. Saving refreshes the live pages automatically."
        actions={
          <>
            <ClearCacheButton />
            <Button variant="outline" icon="open_in_new" href="/" target="_blank" rel="noopener">
              Preview site
            </Button>
          </>
        }
      />

      <div className="flex flex-col items-start gap-4 lg:flex-row lg:gap-6">
        <div
          role="tablist"
          aria-label="Site content sections"
          className="flex w-full min-w-0 gap-1 overflow-x-auto overscroll-x-contain border-b border-line/30 pb-2 scrollbar-none lg:w-48 lg:flex-shrink-0 lg:flex-col lg:overflow-visible lg:border-b-0 lg:border-r lg:pb-0 lg:pr-4"
        >
          {TABS.map((t, i) => {
            const on = active === t.key;
            return (
              <button
                key={t.key}
                id={`content-tab-${t.key}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls="content-tabpanel"
                tabIndex={on ? 0 : -1}
                onClick={() => setActive(t.key)}
                onKeyDown={(e) => onTabKey(e, i)}
                className={`ui-focus flex h-11 flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-md border-b-2 px-3 text-[14px] font-medium transition-colors lg:w-full lg:rounded-l-none lg:border-b-0 lg:border-l-2 ${
                  on
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-transparent text-accent/80 hover:bg-fg/[0.05] hover:text-fg"
                }`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden>{t.icon}</span>
                {t.label}
              </button>
            );
          })}
        </div>

        <div id="content-tabpanel" role="tabpanel" aria-labelledby={`content-tab-${active}`} className="w-full min-w-0 flex-1">
          {active === "branding" && (
            <BrandingTab initial={content.branding} onSaved={(branding) => setContent((c) => c && { ...c, branding })} />
          )}
          {active === "header" && (
            <HeaderTab initial={content.header} onSaved={(header) => setContent((c) => c && { ...c, header })} />
          )}
          {active === "hero" && (
            <HeroTab initial={content.hero} onSaved={(hero) => setContent((c) => c && { ...c, hero })} />
          )}
          {active === "footer" && (
            <FooterTab initial={content.footer} onSaved={(footer) => setContent((c) => c && { ...c, footer })} />
          )}
          {active === "pos" && (
            <PosTab initial={content.pos} onSaved={(pos) => setContent((c) => c && { ...c, pos })} />
          )}
          {active === "payment" && (
            <PaymentTab initial={content.payment} onSaved={(payment) => setContent((c) => c && { ...c, payment })} />
          )}
          {active === "shipping" && (
            <ShippingTab initial={content.shipping} onSaved={(shipping) => setContent((c) => c && { ...c, shipping })} />
          )}
          {active === "images" && <ImageOptimizationTab />}
          {active === "email" && (
            <EmailTab
              initial={content.email}
              websiteEmail={content.branding.websiteEmail}
              onSaved={(email) => setContent((c) => c && { ...c, email })}
            />
          )}
          {active === "colors" && (
            <ColorsTab initial={content.colors} onSaved={(colors) => setContent((c) => c && { ...c, colors })} />
          )}
          {active === "maintenance" && (
            <MaintenanceTab
              initial={content.maintenance}
              forced={content.maintenanceForced}
              onSaved={(maintenance) => setContent((c) => c && { ...c, maintenance })}
            />
          )}
        </div>
      </div>
    </div>
  );
}
