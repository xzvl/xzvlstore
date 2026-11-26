"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { sizedImageUrl } from "@/lib/image-sizes";
import { Button, EmptyState, ErrorState, Modal, Skeleton, useToast } from "@/components/admin/ui";

type MediaRow = { base: string; originalUrl: string | null };

export default function MediaLibraryModal({
  multiple = false,
  onClose,
  onSelect,
}: {
  /** false (default) = clicking an image selects it immediately and closes. true = checkbox grid + a confirm button. */
  multiple?: boolean;
  onClose: () => void;
  onSelect: (urls: string[]) => void;
}) {
  const [rows, setRows] = useState<MediaRow[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  function load() {
    setLoadError(false);
    setRows(null);
    fetch("/api/admin/image-optimizer", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((json) => setRows(json.rows))
      .catch(() => setLoadError(true));
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, []);

  async function handleFiles(files: FileList) {
    setUploading(true);
    let failed = 0;
    for (const file of Array.from(files)) {
      const fd = new FormData();
      fd.append("file", file);
      try {
        const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
        const json = await res.json();
        if (!res.ok) {
          failed++;
          continue;
        }
        if (!multiple) {
          onSelect([json.url]);
          return;
        }
        setRows((prev) => [{ base: json.url, originalUrl: json.url }, ...(prev ?? [])]);
        setSelected((prev) => new Set(prev).add(json.url));
      } catch {
        failed++; // skip this file, keep going
      }
    }
    setUploading(false);
    if (failed) toast.error(`${failed} upload${failed === 1 ? "" : "s"} failed.`);
  }

  function pick(url: string) {
    if (!multiple) {
      onSelect([url]);
      return;
    }
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(url)) next.delete(url);
      else next.add(url);
      return next;
    });
  }

  const uploadButton = (
    <Button variant="outline" icon="upload" loading={uploading} onClick={() => fileRef.current?.click()} block>
      {uploading ? "Uploading…" : "Upload new image"}
    </Button>
  );

  return (
    <Modal
      open
      onClose={onClose}
      variant="dialog"
      size="xl"
      title={multiple ? "Media library: select images" : "Media library"}
      description={multiple ? "Choose one or more images, then add them." : "Choose an image, or upload a new one."}
      footer={
        multiple ? (
          <>
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button disabled={selected.size === 0} onClick={() => onSelect(Array.from(selected))}>
              Add selected ({selected.size})
            </Button>
          </>
        ) : undefined
      }
    >
      <div className="mb-4">
        {uploadButton}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple={multiple}
          className="hidden"
          aria-label="Choose image files to upload"
          onChange={(e) => {
            if (e.target.files?.length) handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {loadError ? (
        <ErrorState title="Failed to load the media library." onRetry={load} />
      ) : !rows ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-2" aria-busy="true" aria-label="Loading images">
          {Array.from({ length: 12 }).map((_, i) => (
            <Skeleton key={i} className="aspect-square w-full rounded-md" />
          ))}
        </div>
      ) : rows.filter((r) => r.originalUrl).length === 0 ? (
        <EmptyState icon="photo_library" title="No images yet" description="Upload an image above to get started." />
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-2">
          {rows.map((row) => {
            if (!row.originalUrl) return null;
            const url = row.originalUrl;
            const isSelected = selected.has(url);
            return (
              <li key={row.base}>
                <button
                  type="button"
                  onClick={() => pick(url)}
                  aria-pressed={multiple ? isSelected : undefined}
                  aria-label={`${multiple ? (isSelected ? "Deselect" : "Select") : "Use"} image ${url.split("/").pop()?.split("?")[0] ?? ""}`}
                  className={`ui-focus relative block aspect-square w-full overflow-hidden rounded-md border-2 bg-deep transition-colors ${
                    isSelected ? "border-primary" : "border-line/30 hover:border-accent/50"
                  }`}
                >
                  <Image
                    src={sizedImageUrl(url, "thumbnail") ?? url}
                    alt=""
                    fill
                    sizes="120px"
                    className="object-cover"
                    onError={(e) => {
                      if (e.currentTarget.src !== url) e.currentTarget.src = url;
                    }}
                  />
                  {multiple && (
                    <span
                      className={`absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded border ${
                        isSelected ? "border-primary bg-primary" : "border-white/60 bg-black/50"
                      }`}
                      aria-hidden
                    >
                      {isSelected && <span className="material-symbols-outlined text-[16px] text-white">check</span>}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
