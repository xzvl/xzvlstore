import { cx } from "./cx";

export type Tone = "success" | "warning" | "danger" | "info" | "neutral" | "primary";

const TONE: Record<Tone, string> = {
  success: "bg-success/10 text-success border-success/30",
  warning: "bg-warning/10 text-warning border-warning/30",
  danger: "bg-danger/10 text-danger border-danger/30",
  info: "bg-info/10 text-info border-info/30",
  primary: "bg-primary/10 text-primary border-primary/30",
  neutral: "bg-fg/[0.06] text-accent border-line/40",
};

const ICON: Record<Tone, string> = {
  success: "check_circle",
  warning: "schedule",
  danger: "error",
  info: "info",
  primary: "circle",
  neutral: "radio_button_unchecked",
};

/** A status pill. Always shows an icon + text so it never relies on color alone. */
export function StatusBadge({ tone = "neutral", children, icon, className }: { tone?: Tone; children: React.ReactNode; icon?: string | false; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[12px] font-medium leading-4", TONE[tone], className)}>
      {icon !== false && <span className="material-symbols-outlined text-[13px]" aria-hidden>{icon ?? ICON[tone]}</span>}
      {children}
    </span>
  );
}
