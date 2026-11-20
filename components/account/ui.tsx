"use client";

import Image from "next/image";
import type { Order } from "@/lib/supabase";
import { sizedImageUrl } from "@/lib/image-sizes";

export const STATUS_COLORS: Record<string, string> = {
  pending: "text-yellow-400 border-yellow-400/30 bg-yellow-400/10",
  "pre-order": "text-purple-400 border-purple-400/30 bg-purple-400/10",
  "hold pre-order": "text-fuchsia-400 border-fuchsia-400/30 bg-fuchsia-400/10",
  processing: "text-orange-400 border-orange-400/30 bg-orange-400/10",
  confirmed: "text-blue-400 border-blue-400/30 bg-blue-400/10",
  shipped: "text-cyan-400 border-cyan-400/30 bg-cyan-400/10",
  completed: "text-emerald-400 border-emerald-400/30 bg-emerald-400/10",
  cancelled: "text-accent/60 border-accent/20 bg-accent/5",
  refunded: "text-accent/60 border-accent/20 bg-accent/5",
};

export const CLOSED: Order["status"][] = ["completed", "cancelled", "refunded"];

export const INPUT = "w-full bg-panel border border-line/40 text-fg text-[14px] px-4 py-3 rounded-ctl focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/15 transition-all placeholder:text-fg/30";
export const LABEL = "block text-[13px] font-medium text-fg/70 mb-2";
export const CARD = "bg-panel ring-1 ring-line/20 rounded-card";
export const PRIMARY_BTN = "inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-primary text-white text-[14px] font-semibold hover:brightness-110 active:scale-95 transition-all disabled:opacity-50 shadow-[0_10px_24px_-10px_rgb(var(--c-primary)/0.8)]";
export const GHOST_BTN = "inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-fg/[0.07] text-[13px] font-semibold text-fg/80 hover:bg-primary hover:text-white transition-colors";

export const peso = (n: number) => `₱${n.toLocaleString()}`;
export const remainingOf = (o: Order) => Math.max(0, o.estimated_total - (o.down_payment ?? 0));
export const hasOpenDownPayment = (o: Order) => (o.down_payment ?? 0) > 0 && o.status !== "completed";

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-PH", {
    year: "numeric", month: "short", day: "numeric", timeZone: "Asia/Manila",
  });

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center text-[11px] font-semibold capitalize px-2.5 py-1 rounded-full border whitespace-nowrap ${STATUS_COLORS[status] ?? "text-accent/60 border-line/40"}`}>
      {status}
    </span>
  );
}

export function OrderTotalInline({ order }: { order: Order }) {
  if (!hasOpenDownPayment(order)) {
    return <span className="text-[13px] text-fg font-semibold tabular-nums">{peso(order.estimated_total)}</span>;
  }
  return (
    <div className="leading-tight text-right">
      <div className="flex items-center justify-end gap-1.5">
        <span className="text-[11px] text-accent/50 line-through tabular-nums">{peso(order.estimated_total)}</span>
        <span className="text-[13px] text-fg font-semibold tabular-nums">{peso(remainingOf(order))}</span>
      </div>
      <p className="text-[11px] text-accent/60 tabular-nums">DP {peso(order.down_payment ?? 0)} paid</p>
    </div>
  );
}

export function ItemThumb({ src, alt, size = 36 }: { src?: string | null; alt: string; size?: number }) {
  return (
    <div
      className="relative bg-deep ring-1 ring-line/20 overflow-hidden flex-shrink-0 rounded-xl"
      style={{ width: size, height: size }}
    >
      {src ? (
        <Image
          src={sizedImageUrl(src, "small") ?? src}
          alt={alt}
          fill
          sizes={`${size}px`}
          className="object-cover"
          onError={(e) => {
            if (e.currentTarget.src !== src) e.currentTarget.src = src;
          }}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <span className="material-symbols-outlined text-[16px] text-accent/40">image</span>
        </div>
      )}
    </div>
  );
}

export function Kpi({ label, icon, value, hint }: { label: string; icon: string; value: string; hint: string }) {
  return (
    <div className={`${CARD} p-5`}>
      <div className="flex items-center justify-between">
        <p className="text-[12px] font-medium text-accent/70">{label}</p>
        <span className="material-symbols-outlined text-[18px] text-accent/50">{icon}</span>
      </div>
      <p className="mt-3 font-display text-[26px] leading-none font-bold text-fg tabular-nums tracking-tight">{value}</p>
      <p className="mt-2 text-[11px] text-accent/60">{hint}</p>
    </div>
  );
}

export function CardHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-5 md:px-6 py-4 border-b border-line/15">
      <div className="min-w-0">
        <h2 className="font-display text-[17px] font-bold text-fg">{title}</h2>
        {subtitle && <p className="text-[12px] text-accent/60 mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

// ─── Order progress ───────────────────────────────────────────────────────────

const STEPS = [
  { key: "confirmed", label: "Confirmed", sub: "Order placed", icon: "check_circle" },
  { key: "processing", label: "Processing", sub: "Preparing items", icon: "inventory_2" },
  { key: "shipped", label: "Shipped", sub: "On its way", icon: "local_shipping" },
  { key: "completed", label: "Completed", sub: "Delivered", icon: "task_alt" },
] as const;

// Statuses outside the normal flow show one icon + message instead of the stepper.
const SPECIAL: Record<string, { icon: string; title: string; text: string; tone: string }> = {
  "pre-order": { icon: "schedule", title: "Pre-order", text: "Waiting for the item to arrive. We'll update you once it's in.", tone: "text-purple-400 bg-purple-400/10" },
  "hold pre-order": { icon: "pause_circle", title: "Hold pre-order", text: "This pre-order is on hold. Message us to continue.", tone: "text-fuchsia-400 bg-fuchsia-400/10" },
  cancelled: { icon: "cancel", title: "Cancelled", text: "This order was cancelled.", tone: "text-red-400 bg-red-400/10" },
  refunded: { icon: "undo", title: "Refunded", text: "This order was refunded.", tone: "text-fg/60 bg-fg/10" },
};

export function OrderProgress({ status }: { status: string }) {
  const special = SPECIAL[status];
  if (special) {
    return (
      <div className={`flex items-center gap-3 rounded-ctl px-4 py-3 ${special.tone}`}>
        <span className="material-symbols-outlined text-[28px]">{special.icon}</span>
        <div>
          <p className="text-[14px] font-semibold">{special.title}</p>
          <p className="text-[12px] text-fg/60">{special.text}</p>
        </div>
      </div>
    );
  }
  // "pending" = placed but not yet confirmed → no step reached, first step is next.
  const idx = STEPS.findIndex((s) => s.key === status);
  return (
    <ol className="grid grid-cols-4 gap-1" aria-label="Order progress">
      {STEPS.map((s, i) => {
        const done = i < idx || (i === idx && s.key === "completed");
        const current = i === idx && !done;
        const reached = i <= idx;
        return (
          <li key={s.key} className="relative flex flex-col items-center text-center px-1" aria-current={current ? "step" : undefined}>
            {i > 0 && (
              <span className={`absolute top-[18px] right-1/2 w-full h-0.5 -z-0 ${reached ? "bg-primary" : "bg-fg/10"}`} />
            )}
            <span
              className={`relative z-10 grid place-items-center w-9 h-9 rounded-full transition-colors ${
                done ? "bg-primary text-white"
                : current ? "bg-primary text-white ring-4 ring-primary/25"
                : "bg-panel ring-1 ring-line/40 text-fg/35"
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">{done ? "check" : s.icon}</span>
            </span>
            <span className={`mt-2 text-[12px] font-semibold leading-tight ${reached ? "text-fg" : "text-fg/40"}`}>{s.label}</span>
            <span className="hidden sm:block text-[11px] text-fg/40 leading-tight">{s.sub}</span>
          </li>
        );
      })}
    </ol>
  );
}
