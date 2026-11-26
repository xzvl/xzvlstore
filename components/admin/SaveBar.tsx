"use client";

import { Button } from "./ui/Button";

/** Sticky save footer for the Site Content tabs: one primary action + inline status. */
export default function SaveBar({
  saving,
  message,
  error,
  onSave,
  label = "Save changes",
}: {
  saving: boolean;
  message: string;
  error: string;
  onSave: () => void;
  label?: string;
}) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-2 flex flex-col-reverse gap-2 border-t border-line/30 bg-canvas/95 px-4 py-3 backdrop-blur max-lg:bottom-[calc(3.5rem+env(safe-area-inset-bottom))] sm:flex-row sm:items-center md:-mx-6 md:px-6">
      <div role="status" aria-live="polite" className="min-w-0 text-[13px]">
        {message && (
          <span className="flex items-center gap-1.5 text-success">
            <span className="material-symbols-outlined text-[16px]" aria-hidden>check_circle</span>
            {message}
          </span>
        )}
        {error && (
          <span role="alert" className="flex items-center gap-1.5 text-danger">
            <span className="material-symbols-outlined text-[16px]" aria-hidden>error</span>
            {error}
          </span>
        )}
      </div>
      <Button onClick={onSave} loading={saving} icon="save" className="max-sm:w-full sm:ml-auto">
        {saving ? "Saving…" : label}
      </Button>
    </div>
  );
}
