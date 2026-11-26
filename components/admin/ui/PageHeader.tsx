import Link from "next/link";
import { cx } from "./cx";

/**
 * Standard page header: optional back link, title + description on the left,
 * the primary action(s) on the right (stacked under the title on phones).
 */
export function PageHeader({
  title,
  description,
  back,
  actions,
  className,
}: {
  title: string;
  description?: string;
  back?: { href: string; label: string };
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cx("mb-5 sm:mb-6", className)}>
      {back && (
        <Link href={back.href} className="ui-focus -ml-1 mb-2 inline-flex min-h-8 items-center gap-1 rounded px-1 text-[13px] text-accent/70 transition-colors hover:text-fg">
          <span className="material-symbols-outlined text-[16px]" aria-hidden>arrow_back</span>
          {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h1 className="ui-page-title">{title}</h1>
          {description && <p className="ui-helper mt-1 max-w-2xl text-[14px]">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 sm:shrink-0">{actions}</div>}
      </div>
    </header>
  );
}

/** Search / filter / sort controls that sit above a table or list. */
export function PageToolbar({ children, trailing, className }: { children: React.ReactNode; trailing?: React.ReactNode; className?: string }) {
  return (
    <div className={cx("mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center", className)}>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">{children}</div>
      {trailing && <div className="flex items-center gap-2 sm:ml-auto">{trailing}</div>}
    </div>
  );
}
