"use client";

import { useState, useEffect, useCallback, useRef, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import type { HeroSlide } from "@/lib/site-content";
import { channels } from "@/lib/theme";

// A slide's dark and light colors as CSS variables. Inside a .hero-colors
// element, --hero-bg / --hero-fg resolve to the pair for the current mode
// (globals.css), so the server-rendered slider never needs to know the mode.
function slideVars(s: HeroSlide) {
  return {
    "--hero-bg-dark": channels(s.colors.dark.background),
    "--hero-fg-dark": channels(s.colors.dark.text),
    "--hero-bg-light": channels(s.colors.light.background),
    "--hero-fg-light": channels(s.colors.light.text),
  } as CSSProperties;
}

const bg = (alpha = 1) => `rgb(var(--hero-bg) / ${alpha})`;
const fg = (alpha = 1) => `rgb(var(--hero-fg) / ${alpha})`;
const INTERVAL = 6000;

// Inset, rounded "stage" hero. Phone: product art on top, copy below, swipeable.
// Tablet/desktop: copy left, art right, with progress-pill pagination.
export default function HeroSlider({ slides }: { slides: HeroSlide[] }) {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = slides.length;

  const goTo = useCallback((i: number) => setCurrent(((i % count) + count) % count), [count]);

  useEffect(() => {
    if (count < 2 || paused) return;
    const id = setTimeout(() => goTo(current + 1), INTERVAL);
    return () => clearTimeout(id);
  }, [current, count, paused, goTo]);

  if (count === 0) return null;
  const slide = slides[current];

  return (
    <section className="px-3 md:px-6 pt-2 md:pt-3">
      <div
        className="hero-colors relative max-w-[1440px] mx-auto overflow-hidden rounded-[28px] md:rounded-[40px] h-[660px] md:h-[640px] lg:h-[700px] ring-1 ring-fg/10"
        style={{ ...slideVars(slide), backgroundColor: bg() }}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={(e) => {
          touchX.current = e.touches[0].clientX;
          setPaused(true);
        }}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - (touchX.current ?? 0);
          if (Math.abs(dx) > 48) goTo(current + (dx < 0 ? 1 : -1));
          touchX.current = null;
          setPaused(false);
        }}
      >
        {/* Per-slide background */}
        {slides.map((s, i) => (
          <div
            key={s.id}
            aria-hidden
            className="hero-colors absolute inset-0 pointer-events-none transition-opacity duration-700"
            style={{ ...slideVars(s), opacity: i === current ? 1 : 0, backgroundColor: bg() }}
          >
            {s.background && (
              <>
                <Image src={s.background} alt="" fill sizes="100vw" className="object-cover" priority={i === 0} />
                <div
                  className="absolute inset-0"
                  style={{ background: `linear-gradient(to top, ${bg(0.95)}, ${bg(0.55)} 55%, ${bg(0.2)})` }}
                />
              </>
            )}
          </div>
        ))}
        {/* Aurora glow */}
        <div
          aria-hidden
          className="absolute -top-1/4 left-[-10%] w-[70%] aspect-square rounded-full pointer-events-none blur-[120px] opacity-40 bg-primary/40"
        />
        <div
          aria-hidden
          className="absolute -bottom-1/3 right-[-10%] w-[55%] aspect-square rounded-full pointer-events-none blur-[140px] opacity-25 bg-accent/50"
        />

        <div className="relative grid md:grid-cols-[1.05fr_1fr] items-center gap-2 md:gap-8 px-6 md:px-14 lg:px-20 pt-8 pb-24 md:py-20 h-full">
          {/* Art — first on phones */}
          <div className="relative order-1 md:order-2 h-[240px] sm:h-[290px] md:h-[520px] lg:h-[580px]">
            {slides.map((s, i) => (
              <div
                key={s.id}
                aria-hidden={i !== current}
                className="absolute inset-0 transition-all duration-700 ease-out"
                style={{
                  opacity: i === current ? 1 : 0,
                  transform: i === current ? "none" : "scale(0.94) translateY(12px)",
                }}
              >
                {s.image && (
                  <Image
                    src={s.image}
                    alt={s.titleWhite}
                    fill
                    sizes="(max-width: 768px) 90vw, 50vw"
                    className="object-contain drop-shadow-[0_30px_50px_rgba(0,0,0,0.35)]"
                    priority={i === 0}
                  />
                )}
              </div>
            ))}
          </div>

          {/* Copy */}
          <div key={current} className="order-2 md:order-1 animate-fade-up max-w-xl">
            {slide.tag && (
              <p
                className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-semibold mb-4 md:mb-6 backdrop-blur-md"
                style={{ backgroundColor: fg(0.1), color: fg(0.85) }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                {slide.tag.replace(/^\/\/\s*/, "")}
              </p>
            )}
            <h1
              className="font-display font-extrabold leading-[0.95] !tracking-[-0.035em] line-clamp-3 md:line-clamp-none"
              style={{ fontSize: "clamp(2.5rem, 7vw, 5.75rem)", color: fg() }}
            >
              {slide.titleWhite}
              {slide.titleWhite && slide.titleRed && <br />}
              <span className="text-primary">{slide.titleRed}</span>
            </h1>
            {slide.description && (
              <p className="mt-4 md:mt-6 text-[15px] md:text-[17px] leading-relaxed max-w-md line-clamp-3 md:line-clamp-none" style={{ color: fg(0.7) }}>
                {slide.description}
              </p>
            )}
            {slide.buttonLabel && (
              <div className="mt-6 md:mt-8 flex items-center gap-3">
                <Link
                  href={slide.buttonLink}
                  className="group inline-flex items-center gap-2 rounded-full bg-primary text-white pl-6 pr-2 py-2 text-[15px] font-semibold hover:brightness-110 active:scale-95 transition-all shadow-[0_12px_30px_-10px_rgb(var(--c-primary)/0.8)]"
                >
                  {slide.buttonLabel}
                  <span className="grid place-items-center w-9 h-9 rounded-full bg-white/20 group-hover:translate-x-0.5 transition-transform">
                    <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                  </span>
                </Link>
              </div>
            )}
          </div>
        </div>

        {count > 1 && (
          <div className="absolute bottom-5 md:bottom-8 inset-x-6 md:inset-x-14 lg:inset-x-20 flex items-center justify-between gap-4">
            {/* Progress pills */}
            <div className="flex items-center gap-2" role="tablist" aria-label="Slides">
              {slides.map((s, i) => (
                <button
                  key={s.id}
                  role="tab"
                  aria-selected={i === current}
                  onClick={() => goTo(i)}
                  aria-label={`Go to slide ${i + 1}`}
                  className="relative h-1.5 rounded-full overflow-hidden transition-all duration-500"
                  style={{ width: i === current ? 44 : 14, backgroundColor: fg(0.22) }}
                >
                  {i === current && (
                    <span
                      key={`${current}-${paused}`}
                      className="absolute inset-y-0 left-0 bg-primary rounded-full"
                      style={{
                        width: "100%",
                        animation: paused ? undefined : `hero-fill ${INTERVAL}ms linear both`,
                      }}
                    />
                  )}
                </button>
              ))}
            </div>

            <div className="hidden md:flex gap-2">
              {(["chevron_left", "chevron_right"] as const).map((icon, k) => (
                <button
                  key={icon}
                  onClick={() => goTo(current + (k === 0 ? -1 : 1))}
                  aria-label={k === 0 ? "Previous slide" : "Next slide"}
                  className="grid place-items-center w-11 h-11 rounded-full backdrop-blur-md hover:!bg-primary hover:!text-white active:scale-90 transition-all"
                  style={{ backgroundColor: fg(0.12), color: fg(0.85) }}
                >
                  <span className="material-symbols-outlined text-[20px]">{icon}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <style>{`@keyframes hero-fill{from{transform:translateX(-100%)}to{transform:none}}`}</style>
    </section>
  );
}
