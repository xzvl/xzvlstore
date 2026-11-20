"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { sizedImageUrl } from "@/lib/image-sizes";

// Phone: full-bleed swipe gallery (scroll-snap) with a counter pill.
// Tablet/desktop: large stage with a thumbnail strip underneath.
export default function ProductImages({ images, name }: { images: string[]; name: string }) {
  const [selected, setSelected] = useState(0);
  const railRef = useRef<HTMLDivElement>(null);
  const thumbRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const main = images[selected] ?? images[0];

  function goTo(index: number) {
    const next = (index + images.length) % images.length;
    setSelected(next);
    thumbRefs.current[next]?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }

  function onRailScroll() {
    const el = railRef.current;
    if (!el) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== selected) setSelected(Math.max(0, Math.min(i, images.length - 1)));
  }

  return (
    <div className="flex flex-col gap-3 md:sticky md:top-24 md:self-start">
      {/* Phone swipe rail */}
      <div className="md:hidden relative -mx-4">
        <div
          ref={railRef}
          onScroll={onRailScroll}
          className="flex overflow-x-auto snap-x snap-mandatory scrollbar-none"
        >
          {images.map((img, i) => (
            <div key={i} className="snap-center shrink-0 w-full px-4">
              <div className="relative aspect-square rounded-[28px] overflow-hidden bg-white ring-1 ring-line/15">
                <Image
                  src={sizedImageUrl(img, "large") ?? img}
                  alt={`${name} view ${i + 1}`}
                  fill
                  sizes="100vw"
                  className="object-contain p-3"
                  priority={i === 0}
                  onError={(e) => {
                    if (e.currentTarget.src !== img) e.currentTarget.src = img;
                  }}
                />
              </div>
            </div>
          ))}
        </div>
        {images.length > 1 && (
          <span className="absolute bottom-3 right-7 rounded-full bg-black/60 backdrop-blur-md px-3 py-1 text-[12px] font-semibold text-white tabular-nums">
            {selected + 1} / {images.length}
          </span>
        )}
      </div>

      {/* Tablet+ stage */}
      <div className="hidden md:block relative aspect-square rounded-[32px] overflow-hidden bg-white ring-1 ring-line/15">
        <Image
          key={main}
          src={sizedImageUrl(main, "large") ?? main}
          alt={name}
          fill
          sizes="50vw"
          className="object-contain p-6 animate-fade-in"
          priority
          onError={(e) => {
            if (e.currentTarget.src !== main) e.currentTarget.src = main;
          }}
        />
        {images.length > 1 &&
          (["chevron_left", "chevron_right"] as const).map((icon, k) => (
            <button
              key={icon}
              type="button"
              onClick={() => goTo(selected + (k === 0 ? -1 : 1))}
              aria-label={k === 0 ? "Previous image" : "Next image"}
              className={`absolute top-1/2 -translate-y-1/2 ${k === 0 ? "left-4" : "right-4"} grid place-items-center w-11 h-11 rounded-full glass text-fg hover:bg-primary hover:text-white active:scale-90 transition-all`}
            >
              <span className="material-symbols-outlined text-[22px]">{icon}</span>
            </button>
          ))}
      </div>

      {/* Thumbnails (tablet+) */}
      {images.length > 1 && (
        <div className="hidden md:flex gap-2 overflow-x-auto scrollbar-none scroll-smooth">
          {images.map((img, i) => (
            <button
              key={i}
              ref={(el) => {
                thumbRefs.current[i] = el;
              }}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Show image ${i + 1}`}
              className={`shrink-0 w-20 h-20 lg:w-24 lg:h-24 rounded-2xl overflow-hidden bg-white transition-all ${
                i === selected ? "ring-2 ring-primary" : "ring-1 ring-line/25 opacity-70 hover:opacity-100"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sizedImageUrl(img, "thumbnail") ?? img}
                alt=""
                className="w-full h-full object-contain p-1.5"
                onError={(e) => {
                  if (e.currentTarget.src !== img) e.currentTarget.src = img;
                }}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
