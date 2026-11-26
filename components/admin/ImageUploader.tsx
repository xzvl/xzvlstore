"use client";

import { useId, useState } from "react";
import Image from "next/image";
import { sizedImageUrl } from "@/lib/image-sizes";
import { Button } from "@/components/admin/ui";
import MediaLibraryModal from "./MediaLibraryModal";

export default function ImageUploader({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (url: string) => void;
}) {
  const [showPicker, setShowPicker] = useState(false);
  const id = useId();

  return (
    <div role="group" aria-labelledby={`${id}-l`}>
      <span id={`${id}-l`} className="ui-label mb-1.5 block">{label}</span>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-md border border-line/40 bg-deep">
          {value ? (
            <Image
              src={sizedImageUrl(value, "thumbnail") ?? value}
              alt=""
              fill
              sizes="120px"
              className="object-contain"
              onError={(e) => {
                if (e.currentTarget.src !== value) e.currentTarget.src = value;
              }}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-accent/40">
              <span className="material-symbols-outlined text-[24px]" aria-hidden>image</span>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" icon={value ? "swap_horiz" : "upload"} onClick={() => setShowPicker(true)}>
            {value ? "Replace" : "Upload"}
          </Button>
          {value && (
            <Button variant="ghost" size="sm" icon="delete" onClick={() => onChange("")} aria-label={`Remove ${label}`}>
              Remove
            </Button>
          )}
        </div>
      </div>
      {hint && <p className="ui-helper mt-1.5">{hint}</p>}

      {showPicker && (
        <MediaLibraryModal
          onClose={() => setShowPicker(false)}
          onSelect={(urls) => {
            onChange(urls[0]);
            setShowPicker(false);
          }}
        />
      )}
    </div>
  );
}
