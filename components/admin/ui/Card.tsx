import { cx } from "./cx";

export function Card({ children, className, padded = true }: { children: React.ReactNode; className?: string; padded?: boolean }) {
  return <section className={cx("rounded-lg border border-line/30 bg-panel shadow-sm", padded && "p-4 sm:p-5", className)}>{children}</section>;
}

export function CardHeader({ title, description, actions, className }: { title: string; description?: string; actions?: React.ReactNode; className?: string }) {
  return (
    <div className={cx("mb-4 flex items-start justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 className="ui-card-title">{title}</h2>
        {description && <p className="ui-helper mt-0.5">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

/** A single metric: label, value, optional icon / hint. */
export function StatCard({
  label,
  value,
  icon,
  hint,
  tone = "neutral",
  className,
}: {
  label: string;
  value: React.ReactNode;
  icon?: string;
  hint?: React.ReactNode;
  tone?: "neutral" | "success" | "danger" | "warning" | "info";
  className?: string;
}) {
  const color = { neutral: "text-fg", success: "text-success", danger: "text-danger", warning: "text-warning", info: "text-info" }[tone];
  return (
    <div className={cx("rounded-lg border border-line/30 bg-panel p-4 shadow-sm", className)}>
      <div className="flex items-center gap-1.5 text-[13px] text-accent/70">
        {icon && <span className="material-symbols-outlined text-[16px]" aria-hidden>{icon}</span>}
        {label}
      </div>
      <p className={cx("mt-1.5 text-[24px] font-semibold leading-tight tracking-tight tabular-nums", color)}>{value}</p>
      {hint && <p className="ui-helper mt-1">{hint}</p>}
    </div>
  );
}
