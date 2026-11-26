"use client";

import { useEffect, useId, useRef } from "react";
import { cx } from "./cx";
import { Button, IconButton } from "./Button";

// Page scroll is locked while at least one modal is open.
let scrollLocks = 0;
const lockScroll = () => { if (scrollLocks++ === 0) document.documentElement.style.overflow = "hidden"; };
const unlockScroll = () => { if (scrollLocks > 0 && --scrollLocks === 0) document.documentElement.style.overflow = ""; };

/**
 * Modal / drawer built on the native <dialog>: the browser provides the focus
 * trap, inert background and Escape-to-close. Layout:
 *  - `dialog`: centered on tablet+, bottom sheet on phones
 *  - `drawer`: right-hand panel on tablet+, full-height sheet on phones
 * `dirty` asks for confirmation before closing via Escape / backdrop / ✕.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  variant = "dialog",
  size = "md",
  dirty = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  /** Action row — primary action last (right), secondary beside it. */
  footer?: React.ReactNode;
  variant?: "dialog" | "drawer";
  size?: "sm" | "md" | "lg" | "xl";
  dirty?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  // Open/close the native dialog; hold one scroll lock for as long as it is open
  // (released on close or unmount, so stacked modals don't unlock each other).
  useEffect(() => {
    const d = ref.current;
    if (!d || !open) return;
    if (!d.open) d.showModal();
    lockScroll();
    return () => {
      unlockScroll();
      if (d.open) d.close();
    };
  }, [open]);

  const requestClose = () => {
    if (dirty && !window.confirm("You have unsaved changes. Discard them?")) return;
    onClose();
  };

  const width = { sm: "sm:max-w-sm", md: "sm:max-w-lg", lg: "sm:max-w-2xl", xl: "sm:max-w-4xl" }[size];

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) requestClose();
      }}
      className={cx(
        "ui-dialog m-0 flex-col overflow-hidden border border-line/40 bg-panel p-0 text-fg shadow-2xl open:flex",
        "backdrop:bg-black/60 backdrop:backdrop-blur-[2px]",
        // phones: bottom sheet / full-height sheet
        "fixed inset-x-0 bottom-0 top-auto w-full max-w-none rounded-t-xl max-h-[92dvh]",
        variant === "dialog"
          ? cx("sm:inset-auto sm:left-1/2 sm:top-1/2 sm:bottom-auto sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:max-h-[85dvh]", width)
          : "h-[92dvh] sm:inset-y-0 sm:left-auto sm:right-0 sm:h-dvh sm:max-h-none sm:w-full sm:max-w-xl sm:rounded-none sm:border-y-0 sm:border-r-0"
      )}
    >
      <div className="flex items-start justify-between gap-3 border-b border-line/30 px-4 py-3 sm:px-5 sm:py-4">
        <div className="min-w-0">
          <h2 id={titleId} className="ui-section-title">{title}</h2>
          {description && <p id={descId} className="ui-helper mt-0.5 text-[14px]">{description}</p>}
        </div>
        <IconButton icon="close" label="Close" onClick={requestClose} className="-mr-2" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">{children}</div>
      {footer && (
        <div className="flex flex-col-reverse gap-2 border-t border-line/30 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-end sm:px-5">
          {footer}
        </div>
      )}
    </dialog>
  );
}

/** Short yes/no confirmation. Use `destructive` for deletes and other irreversible actions. */
export function ConfirmDialog({
  open,
  onCancel,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  loading = false,
}: {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
}) {
  return (
    <Modal
      open={open}
      onClose={loading ? () => {} : onCancel}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onCancel} disabled={loading} className="max-sm:w-full">{cancelLabel}</Button>
          <Button variant={destructive ? "destructive" : "primary"} onClick={onConfirm} loading={loading} className="max-sm:w-full">{confirmLabel}</Button>
        </>
      }
    >
      {description && <p className="text-[14px] text-accent/80">{description}</p>}
    </Modal>
  );
}
