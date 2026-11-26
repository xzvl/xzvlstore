"use client";

import { useEffect } from "react";
import { cx } from "./cx";

/**
 * Form footer that stays pinned to the bottom of the scrolling area. On phones
 * the buttons share the width and it clears the bottom navigation + safe area.
 * `dirty` shows an "Unsaved changes" hint and warns before the tab is closed.
 */
export function StickyActionBar({
  children,
  dirty = false,
  status,
  className,
}: {
  children: React.ReactNode;
  dirty?: boolean;
  /** Optional right-aligned status text (e.g. "Saved"). */
  status?: React.ReactNode;
  className?: string;
}) {
  useUnsavedChanges(dirty);
  return (
    <div
      className={cx(
        "sticky bottom-0 z-20 -mx-4 mt-6 border-t border-line/30 bg-canvas/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6",
        "max-lg:bottom-[calc(3.5rem+env(safe-area-inset-bottom))] max-lg:pb-3",
        className
      )}
    >
      <div className="mx-auto flex max-w-6xl flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
        {(dirty || status) && (
          <p className="ui-helper mr-auto flex items-center gap-1.5 max-sm:hidden" role="status">
            {dirty && (
              <>
                <span className="h-2 w-2 rounded-full bg-warning" aria-hidden />
                Unsaved changes
              </>
            )}
            {!dirty && status}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row [&>*]:max-sm:w-full">{children}</div>
      </div>
    </div>
  );
}

/** Warns before the tab is closed / reloaded while there are unsaved edits. */
export function useUnsavedChanges(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);
}
