"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { cx } from "./cx";

type ToastTone = "success" | "danger" | "warning" | "info";
type ToastItem = { id: number; tone: ToastTone; message: string };

type ToastApi = {
  show: (message: string, tone?: ToastTone) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  warning: (message: string) => void;
  info: (message: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

const STYLE: Record<ToastTone, { box: string; icon: string }> = {
  success: { box: "border-success/40", icon: "check_circle" },
  danger: { box: "border-danger/40", icon: "error" },
  warning: { box: "border-warning/40", icon: "warning" },
  info: { box: "border-info/40", icon: "info" },
};
const ICON_COLOR: Record<ToastTone, string> = { success: "text-success", danger: "text-danger", warning: "text-warning", info: "text-info" };

/** Mount once (the admin shell does). Toasts auto-dismiss; errors stay longer. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setItems((l) => l.filter((t) => t.id !== id)), []);

  const show = useCallback(
    (message: string, tone: ToastTone = "info") => {
      const id = nextId.current++;
      setItems((l) => [...l.slice(-3), { id, tone, message }]);
      setTimeout(() => dismiss(id), tone === "danger" ? 7000 : 4000);
    },
    [dismiss]
  );

  const api = useMemo<ToastApi>(
    () => ({
      show,
      success: (m) => show(m, "success"),
      error: (m) => show(m, "danger"),
      warning: (m) => show(m, "warning"),
      info: (m) => show(m, "info"),
    }),
    [show]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[100] flex flex-col items-center gap-2 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:items-end sm:pr-6 max-lg:bottom-16"
      >
        {items.map((t) => (
          <div
            key={t.id}
            role={t.tone === "danger" ? "alert" : "status"}
            className={cx("pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-lg border bg-panel px-3.5 py-3 text-[14px] text-fg shadow-xl animate-fade-in", STYLE[t.tone].box)}
          >
            <span className={cx("material-symbols-outlined mt-px text-[18px]", ICON_COLOR[t.tone])} aria-hidden>{STYLE[t.tone].icon}</span>
            <p className="min-w-0 flex-1">{t.message}</p>
            <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss notification" className="ui-focus -mr-1 -mt-0.5 flex h-7 w-7 items-center justify-center rounded text-accent/60 hover:text-fg">
              <span className="material-symbols-outlined text-[16px]" aria-hidden>close</span>
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    // Outside the admin shell: fall back to nothing rather than crash.
    return { show() {}, success() {}, error() {}, warning() {}, info() {} };
  }
  return ctx;
}
