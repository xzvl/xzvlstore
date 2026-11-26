"use client";

import Link from "next/link";
import { cx } from "./cx";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "destructive";
export type ButtonSize = "sm" | "md";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-primary text-white hover:bg-primary/90 active:bg-primary/80 shadow-sm",
  secondary: "bg-fg/[0.08] text-fg hover:bg-fg/[0.12] active:bg-fg/[0.16]",
  outline: "border border-line/60 text-fg hover:bg-fg/[0.05] active:bg-fg/[0.08]",
  ghost: "text-accent hover:text-fg hover:bg-fg/[0.06] active:bg-fg/[0.1]",
  destructive: "bg-danger text-white hover:bg-danger/90 active:bg-danger/80 shadow-sm",
};

// 44px tall on touch screens, compact on pointer devices.
const SIZE: Record<ButtonSize, string> = {
  sm: "h-10 sm:h-8 px-3 text-[13px] gap-1.5",
  md: "h-11 sm:h-9 px-4 text-[14px] gap-2",
};

export const buttonClass = (variant: ButtonVariant = "primary", size: ButtonSize = "md", extra?: string) =>
  cx(
    "ui-focus inline-flex items-center justify-center rounded-md font-medium whitespace-nowrap select-none",
    "transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none",
    VARIANT[variant],
    SIZE[size],
    extra
  );

type Common = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Material Symbols icon name shown before the label. */
  icon?: string;
  loading?: boolean;
  /** Stretch to the full width (e.g. primary actions on mobile). */
  block?: boolean;
  className?: string;
  children?: React.ReactNode;
};

type ButtonProps = Common & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof Common> & { href?: undefined };
type LinkProps = Common & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof Common> & { href: string };

export function Button(props: ButtonProps | LinkProps) {
  const { variant = "primary", size = "md", icon, loading, block, className, children, ...rest } = props;
  const cls = buttonClass(variant, size, cx(block && "w-full", className));
  const content = (
    <>
      {loading ? (
        <span className="material-symbols-outlined animate-spin text-[16px]" aria-hidden>progress_activity</span>
      ) : icon ? (
        <span className="material-symbols-outlined text-[16px]" aria-hidden>{icon}</span>
      ) : null}
      {children}
    </>
  );
  if (typeof rest.href === "string") {
    const { href, ...anchor } = rest as Omit<LinkProps, keyof Common>;
    return <Link href={href} className={cls} {...anchor}>{content}</Link>;
  }
  const { type = "button", disabled, ...btn } = rest as Omit<ButtonProps, keyof Common>;
  // Loading blocks clicks too, which prevents duplicate submissions.
  return (
    <button type={type} className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...btn}>
      {content}
    </button>
  );
}

export function IconButton({
  icon,
  label,
  variant = "ghost",
  className,
  ...rest
}: {
  icon: string;
  /** Accessible name — also shown as the tooltip. */
  label: string;
  variant?: ButtonVariant;
  className?: string;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children" | "aria-label">) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={cx(
        "ui-focus inline-flex h-11 w-11 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-md transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none",
        VARIANT[variant],
        className
      )}
      {...rest}
    >
      <span className="material-symbols-outlined text-[18px]" aria-hidden>{icon}</span>
    </button>
  );
}
