import { cx } from "./cx";

export function EmptyState({
  icon = "inbox",
  title,
  description,
  action,
  className,
}: {
  icon?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("flex flex-col items-center rounded-lg border border-dashed border-line/40 px-6 py-12 text-center", className)}>
      <span className="material-symbols-outlined mb-3 text-[32px] text-accent/40" aria-hidden>{icon}</span>
      <p className="text-[16px] font-semibold text-fg">{title}</p>
      {description && <p className="ui-helper mt-1 max-w-sm text-[14px]">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", description, onRetry }: { title?: string; description?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-lg border border-danger/30 bg-danger/[0.06] px-6 py-10 text-center">
      <span className="material-symbols-outlined mb-3 text-[32px] text-danger" aria-hidden>error</span>
      <p className="text-[16px] font-semibold text-fg">{title}</p>
      {description && <p className="ui-helper mt-1 max-w-sm text-[14px]">{description}</p>}
      {onRetry && (
        <button type="button" onClick={onRetry} className="ui-focus mt-4 h-10 rounded-md border border-line/60 px-3 text-[13px] font-medium hover:bg-fg/[0.05] sm:h-8">
          Try again
        </button>
      )}
    </div>
  );
}

/** Inline alert banner for page / section level messages. */
export function Alert({ tone = "info", title, children, className }: { tone?: "info" | "success" | "warning" | "danger"; title?: string; children?: React.ReactNode; className?: string }) {
  const t = {
    info: ["border-info/30 bg-info/[0.07] text-info", "info"],
    success: ["border-success/30 bg-success/[0.07] text-success", "check_circle"],
    warning: ["border-warning/30 bg-warning/[0.07] text-warning", "warning"],
    danger: ["border-danger/30 bg-danger/[0.07] text-danger", "error"],
  }[tone];
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cx("flex items-start gap-2.5 rounded-md border px-3 py-2.5", t[0], className)}>
      <span className="material-symbols-outlined mt-px text-[18px]" aria-hidden>{t[1]}</span>
      <div className="min-w-0 text-[14px] text-fg">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className={cx(title && "text-[13px] text-accent/80")}>{children}</div>}
      </div>
    </div>
  );
}
