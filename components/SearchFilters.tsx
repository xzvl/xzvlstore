"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Taxonomy } from "@/lib/supabase";

type CurrentParams = {
  q?: string;
  category?: string;
  brand?: string;
  minPrice?: string;
  maxPrice?: string;
};

type Draft = { cats: string[]; brands: string[]; min: string; max: string };

const PRICE_PRESETS: { label: string; min: string; max: string }[] = [
  { label: "Under ₱500", min: "", max: "500" },
  { label: "₱500–1,000", min: "500", max: "1000" },
  { label: "₱1,000–2,000", min: "1000", max: "2000" },
  { label: "₱2,000+", min: "2000", max: "" },
];

const chip = (on: boolean) =>
  `inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-[14px] font-medium transition-all active:scale-95 ${
    on ? "bg-primary text-white" : "bg-fg/[0.07] text-fg/80 hover:bg-fg/[0.12]"
  }`;

// Phone/tablet: a compact "Filters" button + removable active chips; the full
// controls open in a bottom sheet (apply once). Desktop (lg+): live sidebar.
export default function SearchFilters({
  categories,
  brands,
  currentParams,
}: {
  categories: Taxonomy[];
  brands: Taxonomy[];
  currentParams: CurrentParams;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [sheetOpen, setSheetOpen] = useState(false);

  const selectedCategories = currentParams.category?.split(",").filter(Boolean) ?? [];
  const selectedBrands = currentParams.brand?.split(",").filter(Boolean) ?? [];
  const minPrice = currentParams.minPrice ?? "";
  const maxPrice = currentParams.maxPrice ?? "";

  const [draft, setDraft] = useState<Draft>({ cats: selectedCategories, brands: selectedBrands, min: minPrice, max: maxPrice });

  function navigate(updates: Record<string, string | null>) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(currentParams)) {
      if (value) params.set(key, value);
    }
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === "") params.delete(key);
      else params.set(key, value);
    }
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }

  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const join = (l: string[]) => (l.length ? l.join(",") : null);

  const activeCount =
    selectedCategories.length + selectedBrands.length + (minPrice || maxPrice ? 1 : 0);
  const clearAll = () => navigate({ category: null, brand: null, minPrice: null, maxPrice: null });

  // Lock page scroll + Esc to close while the sheet is open.
  useEffect(() => {
    if (!sheetOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheetOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [sheetOpen]);

  function openSheet() {
    setDraft({ cats: selectedCategories, brands: selectedBrands, min: minPrice, max: maxPrice });
    setSheetOpen(true);
  }

  function applyDraft() {
    navigate({
      category: join(draft.cats),
      brand: join(draft.brands),
      minPrice: draft.min || null,
      maxPrice: draft.max || null,
    });
    setSheetOpen(false);
  }

  const nameOf = (list: Taxonomy[], id: string) => list.find((t) => t.id === id)?.name ?? id;
  const priceLabel =
    minPrice && maxPrice ? `₱${minPrice}–₱${maxPrice}` : minPrice ? `₱${minPrice}+` : maxPrice ? `Under ₱${maxPrice}` : "";

  // ── Shared control groups (mode = live on desktop, draft in the sheet) ──
  function renderGroups(live: boolean) {
    const cats = live ? selectedCategories : draft.cats;
    const brs = live ? selectedBrands : draft.brands;
    const min = live ? minPrice : draft.min;
    const max = live ? maxPrice : draft.max;
    const setPrice = (mn: string, mx: string) =>
      live ? navigate({ minPrice: mn || null, maxPrice: mx || null }) : setDraft((d) => ({ ...d, min: mn, max: mx }));

    return (
      <div className="space-y-7">
        {categories.length > 0 && (
          <section>
            <h3 className="text-[13px] font-semibold text-fg/50 mb-3">Category</h3>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => {
                const on = cats.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      live
                        ? navigate({ category: join(toggle(selectedCategories, c.id)) })
                        : setDraft((d) => ({ ...d, cats: toggle(d.cats, c.id) }))
                    }
                    className={chip(on)}
                  >
                    {on && <span className="material-symbols-outlined text-[16px]">check</span>}
                    {c.name}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {brands.length > 0 && (
          <section>
            <h3 className="text-[13px] font-semibold text-fg/50 mb-3">Brand</h3>
            <div className="flex flex-wrap gap-2">
              {brands.map((b) => {
                const on = brs.includes(b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      live
                        ? navigate({ brand: join(toggle(selectedBrands, b.id)) })
                        : setDraft((d) => ({ ...d, brands: toggle(d.brands, b.id) }))
                    }
                    className={chip(on)}
                  >
                    {on && <span className="material-symbols-outlined text-[16px]">check</span>}
                    {b.name}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <section>
          <h3 className="text-[13px] font-semibold text-fg/50 mb-3">Price</h3>
          <div className="flex flex-wrap gap-2 mb-3">
            {PRICE_PRESETS.map((p) => {
              const on = min === p.min && max === p.max;
              return (
                <button key={p.label} type="button" aria-pressed={on} onClick={() => setPrice(on ? "" : p.min, on ? "" : p.max)} className={chip(on)}>
                  {p.label}
                </button>
              );
            })}
          </div>
          <form
            key={`${min}-${max}`}
            onSubmit={(e) => {
              e.preventDefault();
              const f = e.currentTarget;
              setPrice(
                (f.elements.namedItem("minPrice") as HTMLInputElement).value,
                (f.elements.namedItem("maxPrice") as HTMLInputElement).value,
              );
            }}
            className="flex items-center gap-2"
          >
            <input
              name="minPrice"
              type="number"
              inputMode="numeric"
              min={0}
              defaultValue={min}
              onChange={live ? undefined : (e) => setDraft((d) => ({ ...d, min: e.target.value }))}
              placeholder="Min ₱"
              className="w-full rounded-2xl bg-panel border border-line/40 px-4 py-3 text-[15px] text-fg outline-none focus:border-primary"
            />
            <span className="text-fg/30">–</span>
            <input
              name="maxPrice"
              type="number"
              inputMode="numeric"
              min={0}
              defaultValue={max}
              onChange={live ? undefined : (e) => setDraft((d) => ({ ...d, max: e.target.value }))}
              placeholder="Max ₱"
              className="w-full rounded-2xl bg-panel border border-line/40 px-4 py-3 text-[15px] text-fg outline-none focus:border-primary"
            />
            {live && (
              <button type="submit" className="shrink-0 rounded-full bg-fg/[0.07] hover:bg-primary hover:text-white px-4 py-3 text-[14px] font-semibold transition-colors">
                Go
              </button>
            )}
          </form>
        </section>
      </div>
    );
  }

  return (
    <>
      {/* ───── Phone / tablet: compact bar ───── */}
      <div className="lg:hidden sticky top-[68px] md:top-[84px] z-30 -mx-4 md:-mx-8 px-4 md:px-8 py-2 bg-canvas/85 backdrop-blur-xl">
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={openSheet}
            className={`shrink-0 inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[14px] font-semibold active:scale-95 transition-all ${
              activeCount ? "bg-primary text-white" : "bg-fg text-canvas"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">tune</span>
            Filters
            {activeCount > 0 && (
              <span className="grid place-items-center min-w-5 h-5 px-1 rounded-full bg-white/25 text-[11px] font-bold">{activeCount}</span>
            )}
          </button>

          {selectedCategories.map((id) => (
            <button key={`c${id}`} type="button" onClick={() => navigate({ category: join(selectedCategories.filter((x) => x !== id)) })} className="shrink-0 inline-flex items-center gap-1 rounded-full bg-primary/15 text-primary px-3.5 py-2.5 text-[13px] font-semibold">
              {nameOf(categories, id)}
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          ))}
          {selectedBrands.map((id) => (
            <button key={`b${id}`} type="button" onClick={() => navigate({ brand: join(selectedBrands.filter((x) => x !== id)) })} className="shrink-0 inline-flex items-center gap-1 rounded-full bg-primary/15 text-primary px-3.5 py-2.5 text-[13px] font-semibold">
              {nameOf(brands, id)}
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          ))}
          {priceLabel && (
            <button type="button" onClick={() => navigate({ minPrice: null, maxPrice: null })} className="shrink-0 inline-flex items-center gap-1 rounded-full bg-primary/15 text-primary px-3.5 py-2.5 text-[13px] font-semibold">
              {priceLabel}
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          )}
          {activeCount > 0 && (
            <button type="button" onClick={clearAll} className="shrink-0 px-2 py-2.5 text-[13px] font-medium text-fg/55 hover:text-primary">
              Clear all
            </button>
          )}
        </div>
      </div>

      {/* Bottom sheet */}
      {sheetOpen && (
        <div className="lg:hidden fixed inset-0 z-[130]" role="dialog" aria-modal="true" aria-label="Filters">
          <button type="button" aria-label="Close filters" onClick={() => setSheetOpen(false)} className="absolute inset-0 bg-black/55 backdrop-blur-sm animate-fade-in" />
          <div className="absolute inset-x-0 bottom-0 md:inset-x-auto md:right-6 md:bottom-6 md:w-[480px] max-h-[88dvh] flex flex-col rounded-t-[28px] md:rounded-[28px] bg-canvas ring-1 ring-line/20 shadow-2xl animate-sheet-up">
            <div className="shrink-0 pt-3 px-5 pb-3 border-b border-line/15">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-fg/20 md:hidden" />
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[22px] font-bold text-fg">Filters</h2>
                <button type="button" onClick={() => setSheetOpen(false)} aria-label="Close" className="grid place-items-center w-10 h-10 rounded-full hover:bg-fg/10">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">
              {renderGroups(false)}
            </div>
            <div className="shrink-0 flex items-center gap-3 px-5 pt-3 pb-[calc(16px+env(safe-area-inset-bottom))] border-t border-line/15">
              <button
                type="button"
                onClick={() => setDraft({ cats: [], brands: [], min: "", max: "" })}
                className="rounded-full px-5 py-3.5 text-[15px] font-semibold text-fg/70 hover:bg-fg/10"
              >
                Reset
              </button>
              <button type="button" onClick={applyDraft} className="flex-1 rounded-full bg-primary text-white py-3.5 text-[15px] font-semibold hover:brightness-110 active:scale-[0.98] transition-all">
                Show results
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───── Desktop: live sidebar ───── */}
      <aside className="hidden lg:block w-64 shrink-0">
        <div className="sticky top-28 rounded-[24px] bg-panel ring-1 ring-line/15 p-5">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-[18px] font-bold text-fg">Filters</h2>
            {activeCount > 0 && (
              <button type="button" onClick={clearAll} className="text-[13px] font-semibold text-primary hover:underline">
                Clear all
              </button>
            )}
          </div>
          {renderGroups(true)}
        </div>
      </aside>
    </>
  );
}
