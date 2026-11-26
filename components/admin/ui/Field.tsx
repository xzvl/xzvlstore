"use client";

import { useId } from "react";
import { cx } from "./cx";

export const inputClass =
  "ui-focus block w-full h-11 sm:h-9 rounded-md border border-line/60 bg-fg/[0.04] px-3 text-[14px] text-fg tabular-nums " +
  "placeholder:text-accent/40 transition-colors hover:border-line focus:border-primary disabled:opacity-50 disabled:cursor-not-allowed " +
  "aria-[invalid=true]:border-danger";

export const textareaClass = inputClass.replace("h-11 sm:h-9", "min-h-24 py-2 h-auto");

type Aria = { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean; "aria-required"?: boolean };

/**
 * Label above the control, required marker, helper text and an error message
 * directly below. The control receives its id/aria wiring via the render prop;
 * or use the ready-made Input / Select / Textarea below.
 */
export function FormField({
  label,
  required,
  helper,
  error,
  className,
  children,
}: {
  label: string;
  required?: boolean;
  helper?: string;
  error?: string;
  className?: string;
  children: (a: Aria) => React.ReactNode;
}) {
  const id = useId();
  const descId = error || helper ? `${id}-desc` : undefined;
  return (
    <div className={cx("min-w-0", className)}>
      <label htmlFor={id} className="ui-label mb-1.5 block">
        {label}
        {required && <span className="text-danger ml-0.5" aria-hidden>*</span>}
      </label>
      {children({ id, "aria-describedby": descId, "aria-invalid": error ? true : undefined, "aria-required": required || undefined })}
      {(error || helper) && (
        <p id={descId} role={error ? "alert" : undefined} className={cx("mt-1.5 flex items-start gap-1 text-[12px]", error ? "text-danger" : "text-accent/60")}>
          {error && <span className="material-symbols-outlined mt-px text-[14px]" aria-hidden>error</span>}
          {error || helper}
        </p>
      )}
    </div>
  );
}

type Base = { label: string; required?: boolean; helper?: string; error?: string; wrapperClassName?: string };

export function Input({ label, required, helper, error, wrapperClassName, className, ...rest }: Base & Omit<React.InputHTMLAttributes<HTMLInputElement>, "required">) {
  return (
    <FormField label={label} required={required} helper={helper} error={error} className={wrapperClassName}>
      {(a) => <input {...a} className={cx(inputClass, className)} {...rest} />}
    </FormField>
  );
}

export function Select({ label, required, helper, error, wrapperClassName, className, children, ...rest }: Base & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "required">) {
  return (
    <FormField label={label} required={required} helper={helper} error={error} className={wrapperClassName}>
      {(a) => <select {...a} className={cx(inputClass, "pr-8", className)} {...rest}>{children}</select>}
    </FormField>
  );
}

export function Textarea({ label, required, helper, error, wrapperClassName, className, ...rest }: Base & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "required">) {
  return (
    <FormField label={label} required={required} helper={helper} error={error} className={wrapperClassName}>
      {(a) => <textarea {...a} className={cx(textareaClass, className)} {...rest} />}
    </FormField>
  );
}

/** Search box with a leading icon and a clear button. Its label is visually hidden. */
export function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
  label = "Search",
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  label?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cx("relative min-w-0", className)}>
      <label htmlFor={id} className="sr-only">{label}</label>
      <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-accent/50" aria-hidden>search</span>
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cx(inputClass, "pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden")}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="ui-focus absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-accent/60 hover:text-fg"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden>close</span>
        </button>
      )}
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled,
  className,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cx("flex items-start justify-between gap-4", className)}>
      <div className="min-w-0">
        <span id={`${id}-l`} className="ui-label block">{label}</span>
        {description && <p className="ui-helper mt-0.5">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-l`}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(
          "ui-focus relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50",
          checked ? "bg-primary" : "bg-line"
        )}
      >
        <span className={cx("inline-block h-5 w-5 rounded-full bg-white shadow transition-transform", checked ? "translate-x-[22px]" : "translate-x-0.5")} />
      </button>
    </div>
  );
}

export function Checkbox({ label, className, ...rest }: { label: string; className?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  const id = useId();
  return (
    <div className={cx("flex min-h-8 items-center gap-2.5", className)}>
      <input id={id} type="checkbox" className="ui-focus h-4 w-4 rounded border-line accent-[rgb(var(--c-primary))]" {...rest} />
      <label htmlFor={id} className="text-[14px] text-fg">{label}</label>
    </div>
  );
}

/** Groups related fields; one column on phones, two from `sm`. */
export function FormGrid({ children, cols = 2, className }: { children: React.ReactNode; cols?: 1 | 2 | 3; className?: string }) {
  return (
    <div className={cx("grid grid-cols-1 gap-4", cols === 2 && "sm:grid-cols-2", cols === 3 && "sm:grid-cols-2 lg:grid-cols-3", className)}>
      {children}
    </div>
  );
}
