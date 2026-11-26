"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { cx } from "./cx";

export type ActionMenuItem = {
  label: string;
  icon?: string;
  onClick?: () => void;
  href?: string;
  destructive?: boolean;
  disabled?: boolean;
};

/**
 * "⋯" dropdown for secondary / destructive actions. Keyboard: Enter/Space or
 * ArrowDown opens, arrows move, Escape closes and returns focus to the trigger.
 */
export function ActionMenu({
  items,
  label = "More actions",
  icon = "more_horiz",
  align = "right",
}: {
  items: ActionMenuItem[];
  label?: string;
  icon?: string;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    rootRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])')?.focus();
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const onMenuKey = (e: React.KeyboardEvent) => {
    const els = Array.from(rootRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? []);
    const i = els.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") { e.preventDefault(); els[(i + 1) % els.length]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); els[(i - 1 + els.length) % els.length]?.focus(); }
    else if (e.key === "Escape") { e.preventDefault(); setOpen(false); triggerRef.current?.focus(); }
    else if (e.key === "Tab") setOpen(false);
  };

  const itemCls = (it: ActionMenuItem) =>
    cx(
      "ui-focus flex min-h-10 w-full items-center gap-2.5 rounded px-2.5 text-left text-[14px] transition-colors disabled:opacity-50",
      it.destructive ? "text-danger hover:bg-danger/10" : "text-fg hover:bg-fg/[0.06]"
    );

  return (
    <div ref={rootRef} className="relative inline-block" onKeyDown={open ? onMenuKey : undefined}>
      <button
        ref={triggerRef}
        type="button"
        title={label}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((o) => !o)}
        className="ui-focus inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-accent transition-colors hover:bg-fg/[0.06] hover:text-fg sm:h-8 sm:w-8"
      >
        <span className="material-symbols-outlined text-[18px]" aria-hidden>{icon}</span>
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={label}
          className={cx(
            "absolute z-40 mt-1 min-w-48 rounded-lg border border-line/40 bg-panel p-1 shadow-xl animate-fade-in",
            align === "right" ? "right-0" : "left-0"
          )}
        >
          {items.map((it, i) =>
            it.href ? (
              <Link key={i} href={it.href} role="menuitem" className={itemCls(it)} onClick={() => setOpen(false)}>
                {it.icon && <span className="material-symbols-outlined text-[18px]" aria-hidden>{it.icon}</span>}
                {it.label}
              </Link>
            ) : (
              <button
                key={i}
                type="button"
                role="menuitem"
                disabled={it.disabled}
                className={itemCls(it)}
                onClick={() => { setOpen(false); it.onClick?.(); }}
              >
                {it.icon && <span className="material-symbols-outlined text-[18px]" aria-hidden>{it.icon}</span>}
                {it.label}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}
