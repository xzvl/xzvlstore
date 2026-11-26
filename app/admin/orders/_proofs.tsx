"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { OrderProofImage, OrderProofType } from "@/lib/supabase";
import { sizedImageUrl } from "@/lib/image-sizes";
import type { PaymentExtraction } from "@/lib/payment-proof";
import { Alert, Button, Card, CardHeader, ConfirmDialog, IconButton, Modal, cx } from "@/components/admin/ui";

const TYPES: { value: OrderProofType; label: string; active: string }[] = [
  { value: "payment", label: "Payment", active: "border-success/60 bg-success/10 text-success" },
  { value: "purchase", label: "Purchase", active: "border-info/60 bg-info/10 text-info" },
];

const typeLabel = (t: OrderProofType) => TYPES.find((x) => x.value === t)?.label ?? t;

function formatDate(iso: string) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-PH", {
    month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Manila",
  });
}

function TypeToggle({ value, onChange, label }: { value: OrderProofType; onChange: (t: OrderProofType) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex gap-1">
      {TYPES.map((t) => (
        <button
          key={t.value}
          type="button"
          aria-pressed={value === t.value}
          onClick={() => onChange(t.value)}
          className={cx(
            "ui-focus flex-1 rounded-md border px-3 text-[13px] font-medium transition-colors h-10 sm:h-8",
            value === t.value ? t.active : "border-line/50 text-accent/70 hover:text-fg hover:bg-fg/[0.05]"
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Proof of payment / proof of purchase screenshots for an order. Images upload
 * straight away; the list itself is saved with the rest of the order form.
 */
export default function OrderProofs({
  value,
  onChange,
  onPaymentRead,
}: {
  value: OrderProofImage[];
  onChange: (next: OrderProofImage[] | ((prev: OrderProofImage[]) => OrderProofImage[])) => void;
  /** Called with what OCR read off each uploaded payment screenshot. */
  onPaymentRead?: (extraction: PaymentExtraction | null, duplicate: boolean) => void;
}) {
  const [uploadType, setUploadType] = useState<OrderProofType>("payment");
  const [uploading, setUploading] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const upload = async (files: FileList | File[]) => {
    const images = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (images.length === 0) return;
    setFailed([]);
    setUploading((n) => n + images.length);
    const type = uploadType;
    await Promise.all(
      images.map(async (file) => {
        try {
          const fd = new FormData();
          fd.append("file", file);
          // Payment screenshots go through the same endpoint as /checkout and
          // /pre-order so they're read (OCR) and checked the same way.
          if (type !== "payment") fd.append("folder", "order-proofs");
          const res = await fetch(type === "payment" ? "/api/payment-proof" : "/api/admin/upload", { method: "POST", body: fd });
          const json = await res.json();
          if (!res.ok || !json.url) throw new Error();
          onChange((prev) => [...prev, { url: json.url, type, uploaded_at: new Date().toISOString() }]);
          if (type === "payment") onPaymentRead?.(json.extraction ?? null, !!json.duplicate);
        } catch {
          setFailed((prev) => [...prev, file.name]);
        } finally {
          setUploading((n) => n - 1);
        }
      })
    );
  };

  const setType = (i: number, type: OrderProofType) =>
    onChange((prev) => prev.map((p, idx) => (idx === i ? { ...p, type } : p)));

  const confirmRemove = () => {
    if (removing === null) return;
    const i = removing;
    onChange((prev) => prev.filter((_, idx) => idx !== i));
    setRemoving(null);
  };

  const counts = TYPES.map((t) => ({ ...t, count: value.filter((p) => p.type === t.value).length }));

  return (
    <Card>
      <CardHeader
        title="Proof of payment / purchase"
        actions={
          <p className="ui-helper flex gap-3">
            {counts.map((c) => (
              <span key={c.value}>{c.label}: <span className="font-semibold text-fg">{c.count}</span></span>
            ))}
          </p>
        }
      />
      <div className="space-y-4">
        {/* Upload */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="ui-label">Upload as</span>
            <div className="w-56 max-w-full"><TypeToggle value={uploadType} onChange={setUploadType} label="Upload as" /></div>
          </div>
          <div
            role="button"
            tabIndex={0}
            aria-label="Upload proof images"
            onClick={() => fileRef.current?.click()}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileRef.current?.click(); } }}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); upload(e.dataTransfer.files); }}
            className={cx(
              "ui-focus flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed px-3 py-6 text-center transition-colors",
              dragOver ? "border-primary bg-primary/5" : "border-line/50 hover:border-primary"
            )}
          >
            <span className={cx("material-symbols-outlined text-[24px] text-accent/50", uploading > 0 && "animate-spin")} aria-hidden>
              {uploading ? "progress_activity" : "add_photo_alternate"}
            </span>
            <span className="text-[13px] text-accent/70" role="status">
              {uploading ? `Uploading ${uploading} image${uploading === 1 ? "" : "s"}${uploadType === "payment" ? " and reading payment details" : ""}…` : "Tap or drop images here — you can pick several at once"}
            </span>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => { if (e.target.files) upload(e.target.files); e.target.value = ""; }}
            />
          </div>
          {failed.length > 0 && <Alert tone="danger">Couldn&apos;t upload: {failed.join(", ")}</Alert>}
        </div>

        {/* Images */}
        {value.length === 0 ? (
          <p className="ui-helper">No images yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
            {value.map((p, i) => (
              <div key={`${p.url}-${i}`} className="overflow-hidden rounded-md border border-line/30 bg-deep">
                <button
                  type="button"
                  onClick={() => setViewing(i)}
                  className="ui-focus group relative block aspect-square w-full bg-canvas"
                  aria-label={`View ${typeLabel(p.type)} image ${i + 1} full size`}
                >
                  <Image
                    src={sizedImageUrl(p.url, "thumbnail") ?? p.url}
                    alt={typeLabel(p.type)}
                    fill
                    sizes="200px"
                    className="object-cover"
                    onError={(e) => { if (e.currentTarget.src !== p.url) e.currentTarget.src = p.url; }}
                  />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                    <span className="material-symbols-outlined text-[22px] text-white" aria-hidden>zoom_in</span>
                  </span>
                </button>
                <div className="space-y-2 p-2">
                  <TypeToggle value={p.type} onChange={(t) => setType(i, t)} label={`Type of image ${i + 1}`} />
                  <div className="flex items-center justify-between gap-1">
                    <span className="ui-helper truncate">{formatDate(p.uploaded_at)}</span>
                    <IconButton icon="delete" label={`Remove image ${i + 1}`} onClick={() => setRemoving(i)} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <p className="ui-helper">Images upload right away, but changes to this list are only kept when you save the order.</p>
      </div>

      {viewing !== null && value[viewing] && (
        <ProofViewer proofs={value} index={viewing} onIndex={setViewing} onClose={() => setViewing(null)} />
      )}

      <ConfirmDialog
        open={removing !== null}
        onCancel={() => setRemoving(null)}
        onConfirm={confirmRemove}
        title="Remove this image?"
        description="It will be removed from the order when you save."
        confirmLabel="Remove"
        destructive
      />
    </Card>
  );
}

function ProofViewer({
  proofs,
  index,
  onIndex,
  onClose,
}: {
  proofs: OrderProofImage[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const p = proofs[index];
  const prev = () => onIndex((index - 1 + proofs.length) % proofs.length);
  const next = () => onIndex((index + 1) % proofs.length);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={`${typeLabel(p.type)} · ${index + 1} / ${proofs.length}`}
      description={formatDate(p.uploaded_at)}
      size="xl"
      footer={
        <>
          {proofs.length > 1 && (
            <div className="flex gap-2 sm:mr-auto">
              <Button variant="outline" icon="chevron_left" onClick={prev} className="flex-1">Previous</Button>
              <Button variant="outline" icon="chevron_right" onClick={next} className="flex-1">Next</Button>
            </div>
          )}
          <Button variant="secondary" icon="open_in_new" href={p.url} target="_blank" rel="noopener noreferrer">Open original</Button>
        </>
      }
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={p.url} alt={typeLabel(p.type)} className="mx-auto max-h-[60dvh] max-w-full object-contain" />
    </Modal>
  );
}
