"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import Image from "next/image";
import type { DbProduct, Taxonomy } from "@/lib/supabase";
import { sizedImageUrl } from "@/lib/image-sizes";
import MediaLibraryModal from "@/components/admin/MediaLibraryModal";
import { POUCH_LABEL, POUCH_SIZES, type PouchSize } from "@/lib/shipping";
import {
  Alert,
  Button,
  Card,
  CardHeader,
  FormField,
  FormGrid,
  Input,
  PageHeader,
  Select,
  StickyActionBar,
  Switch,
  cx,
  useToast,
} from "@/components/admin/ui";
import { SkeletonRows } from "@/components/Skeleton";

const RichTextEditor = dynamic(() => import("@/components/RichTextEditor"), { ssr: false });

// ─── Image uploader ───────────────────────────────────────────────────────────

export function ImageUploader({
  value,
  onChange,
  label,
  aspectClass = "aspect-square",
}: {
  value: string;
  onChange: (url: string) => void;
  label: string;
  aspectClass?: string;
}) {
  const [showPicker, setShowPicker] = useState(false);

  return (
    <div className="min-w-0">
      <p className="ui-label mb-1.5">{label}</p>
      <button
        type="button"
        onClick={() => setShowPicker(true)}
        aria-label={value ? `Replace ${label}` : `Upload ${label}`}
        className={cx(
          "ui-focus group relative flex w-full items-center justify-center overflow-hidden rounded-md border border-dashed border-line/60 bg-deep transition-colors hover:border-primary",
          aspectClass
        )}
      >
        {value ? (
          <>
            <Image
              src={sizedImageUrl(value, "medium") ?? value}
              alt=""
              fill
              sizes="200px"
              className="object-cover"
              onError={(e) => {
                if (e.currentTarget.src !== value) e.currentTarget.src = value;
              }}
            />
            <span className="absolute inset-0 flex items-center justify-center gap-1.5 bg-black/60 text-[13px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              <span className="material-symbols-outlined text-[20px]" aria-hidden>upload</span>
              Replace
            </span>
          </>
        ) : (
          <span className="flex flex-col items-center gap-1 text-[13px] text-accent/70">
            <span className="material-symbols-outlined text-[24px]" aria-hidden>upload</span>
            Upload
          </span>
        )}
      </button>
      {value && (
        <Button variant="ghost" size="sm" className="mt-1 -ml-3" onClick={() => onChange("")}>
          Remove
        </Button>
      )}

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

// ─── Gallery uploader ─────────────────────────────────────────────────────────

function GalleryUploader({
  values,
  onChange,
}: {
  values: string[];
  onChange: (urls: string[]) => void;
}) {
  const [showPicker, setShowPicker] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  const reorder = (from: number, to: number) => {
    if (from === to) return;
    const next = [...values];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange(next);
  };

  const remove = (i: number) => onChange(values.filter((_, idx) => idx !== i));

  return (
    <div>
      <p className="ui-label mb-1.5">Gallery images</p>
      <div className="flex flex-wrap gap-3">
        {values.map((url, i) => (
          <div
            key={url + i}
            draggable
            onDragStart={() => setDragIndex(i)}
            onDragOver={(e) => { e.preventDefault(); if (dragIndex !== null) setOverIndex(i); }}
            onDragLeave={() => setOverIndex((cur) => (cur === i ? null : cur))}
            onDrop={(e) => {
              e.preventDefault();
              if (dragIndex !== null) reorder(dragIndex, i);
              setDragIndex(null);
              setOverIndex(null);
            }}
            onDragEnd={() => { setDragIndex(null); setOverIndex(null); }}
            title="Drag to reorder"
            className={cx(
              "relative h-20 w-20 cursor-move overflow-hidden rounded-md border bg-deep transition-colors",
              overIndex === i && dragIndex !== null && dragIndex !== i ? "border-primary" : "border-line/40",
              dragIndex === i && "opacity-40"
            )}
          >
            <Image
              src={sizedImageUrl(url, "thumbnail") ?? url}
              alt={`Gallery image ${i + 1}`}
              fill
              sizes="80px"
              className="pointer-events-none object-cover"
              draggable={false}
              onError={(e) => {
                if (e.currentTarget.src !== url) e.currentTarget.src = url;
              }}
            />
            <button
              type="button"
              onClick={() => remove(i)}
              aria-label={`Remove gallery image ${i + 1}`}
              title="Remove"
              className="ui-focus absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white hover:bg-danger"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden>close</span>
            </button>
          </div>
        ))}

        <button
          type="button"
          onClick={() => setShowPicker(true)}
          aria-label="Add gallery images"
          title="Add gallery images"
          className="ui-focus flex h-20 w-20 items-center justify-center rounded-md border border-dashed border-line/60 bg-deep text-accent/70 transition-colors hover:border-primary hover:text-primary"
        >
          <span className="material-symbols-outlined text-[24px]" aria-hidden>add</span>
        </button>
      </div>
      {values.length > 1 && <p className="ui-helper mt-1.5">Drag images to change their order.</p>}

      {showPicker && (
        <MediaLibraryModal
          multiple
          onClose={() => setShowPicker(false)}
          onSelect={(urls) => {
            onChange([...values, ...urls]);
            setShowPicker(false);
          }}
        />
      )}
    </div>
  );
}

// ─── Toggle row ───────────────────────────────────────────────────────────────

/** A labelled on/off row (label + helper text + switch) shared by the product and bundle forms. */
export function ToggleRow({
  active,
  onClick,
  title,
  subtitle,
  disabled = false,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  subtitle: string;
  disabled?: boolean;
}) {
  return (
    <div className="rounded-md border border-line/40 bg-fg/[0.03] px-3 py-3">
      <Switch checked={active} onChange={() => onClick()} label={title} description={subtitle} disabled={disabled} />
    </div>
  );
}

// ─── Product form ─────────────────────────────────────────────────────────────

const toSlug = (s: string) =>
  s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const defaultNewArrivalUntil = () => {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return d.toISOString().slice(0, 10);
};

type FormState = {
  name: string;
  slug: string;
  description: string;
  sku: string;
  price: string;
  sale_price: string;
  sale_start: string;
  sale_end: string;
  cost: string;
  stock: string;
  brand_id: string;
  category_ids: string[];
  tag_ids: string[];
  status: "active" | "inactive";
  pre_order: boolean;
  pre_order_note: string;
  down_payment_required: boolean;
  down_payment_price: string;
  sneak_peek: boolean;
  sneak_peek_note: string;
  bundle_only: boolean;
  taxable: boolean;
  include_in_totals: boolean;
  max_purchase_enabled: boolean;
  max_purchase_limit: string;
  new_arrival: boolean;
  new_arrival_until: string;
  main_image: string;
  gallery_images: string[];
  social_image: string;
  pouch_size: PouchSize | "";
  pouch_upgrade_medium_qty: string;
  pouch_upgrade_large_qty: string;
  weight: string;
};

const EMPTY_FORM: FormState = {
  name: "",
  slug: "",
  description: "",
  sku: "",
  price: "",
  sale_price: "",
  sale_start: "",
  sale_end: "",
  cost: "",
  stock: "0",
  brand_id: "",
  category_ids: [],
  tag_ids: [],
  status: "active",
  pre_order: false,
  pre_order_note: "",
  down_payment_required: false,
  down_payment_price: "",
  sneak_peek: false,
  sneak_peek_note: "",
  bundle_only: false,
  taxable: false,
  include_in_totals: true,
  max_purchase_enabled: false,
  max_purchase_limit: "",
  new_arrival: false,
  new_arrival_until: "",
  main_image: "",
  gallery_images: [],
  social_image: "",
  pouch_size: "",
  pouch_upgrade_medium_qty: "",
  pouch_upgrade_large_qty: "",
  weight: "",
};

function productToForm(p: DbProduct): FormState {
  return {
    name: p.name,
    slug: p.slug ?? toSlug(p.name),
    description: p.description ?? "",
    sku: p.sku ?? "",
    price: String(p.price),
    sale_price: p.sale_price ? String(p.sale_price) : "",
    sale_start: p.sale_start ? p.sale_start.slice(0, 10) : "",
    sale_end: p.sale_end ? p.sale_end.slice(0, 10) : "",
    cost: String(p.cost),
    stock: String(p.stock),
    brand_id: p.brand_id ?? "",
    category_ids: p.category_ids ?? [],
    tag_ids: p.tag_ids ?? [],
    status: p.status,
    pre_order: p.pre_order ?? false,
    pre_order_note: p.pre_order_note ?? "",
    down_payment_required: p.down_payment_required ?? false,
    down_payment_price: p.down_payment_price != null ? String(p.down_payment_price) : "",
    sneak_peek: p.sneak_peek ?? false,
    sneak_peek_note: p.sneak_peek_note ?? "",
    bundle_only: p.bundle_only ?? false,
    taxable: p.taxable ?? false,
    include_in_totals: p.include_in_totals ?? true,
    max_purchase_enabled: p.max_purchase_enabled ?? false,
    max_purchase_limit: p.max_purchase_limit ? String(p.max_purchase_limit) : "",
    new_arrival: p.new_arrival ?? false,
    new_arrival_until: p.new_arrival_until ? p.new_arrival_until.slice(0, 10) : "",
    main_image: p.main_image ?? p.image ?? "",
    gallery_images: p.gallery_images ?? [],
    social_image: p.social_image ?? "",
    pouch_size: p.pouch_size ?? "",
    pouch_upgrade_medium_qty: p.pouch_upgrade_medium_qty != null ? String(p.pouch_upgrade_medium_qty) : "",
    pouch_upgrade_large_qty: p.pouch_upgrade_large_qty != null ? String(p.pouch_upgrade_large_qty) : "",
    weight: p.weight != null ? String(p.weight) : "",
  };
}

type FieldErrors = Partial<Record<"name" | "sale_end" | "pouch_upgrade_large_qty" | "down_payment_price", string>>;

/** A labelled rich-text editor (the editor itself has no single focusable input to label). */
function EditorField({ label, value, onChange }: { label: string; value: string; onChange: (html: string) => void }) {
  return (
    <div role="group" aria-label={label} className="min-w-0">
      <p className="ui-label mb-1.5">{label}</p>
      <RichTextEditor value={value} onChange={onChange} />
    </div>
  );
}

/** Pill-style multi-select option (categories / tags / pouch size). */
function Chip({ selected, onClick, children, tone = "primary" }: { selected: boolean; onClick: () => void; children: React.ReactNode; tone?: "primary" | "info" }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cx(
        "ui-focus inline-flex min-h-10 items-center gap-1 rounded-md border px-3 text-[13px] transition-colors sm:min-h-9",
        selected
          ? tone === "info"
            ? "border-info/60 bg-info/10 text-info"
            : "border-primary bg-primary/10 text-primary"
          : "border-line/50 text-accent hover:border-accent/40 hover:text-fg"
      )}
    >
      {selected && <span className="material-symbols-outlined text-[16px]" aria-hidden>check</span>}
      {children}
    </button>
  );
}

export default function ProductForm({ productId }: { productId?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [brands, setBrands] = useState<Taxonomy[]>([]);
  const [categories, setCategories] = useState<Taxonomy[]>([]);
  const [tags, setTags] = useState<Taxonomy[]>([]);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [loading, setLoading] = useState(!!productId);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const alertRef = useRef<HTMLDivElement>(null);
  // Snapshot of the form as loaded, used to tell whether there are unsaved edits.
  const initialRef = useRef<string>(JSON.stringify(EMPTY_FORM));

  useEffect(() => {
    fetch("/api/admin/taxonomy")
      .then((r) => r.json())
      .then((data: Taxonomy[]) => {
        setBrands(data.filter((t) => t.type === "brand"));
        setCategories(data.filter((t) => t.type === "category"));
        setTags(data.filter((t) => t.type === "tag"));
      })
      .catch(() => {});

    if (productId) {
      fetch(`/api/admin/products/${productId}`)
        .then((r) => r.json())
        .then((p: DbProduct) => {
          const f = productToForm(p);
          initialRef.current = JSON.stringify(f);
          setForm(f);
          setLoading(false);
        })
        .catch(() => {
          setLoadError("Couldn't load this product.");
          setLoading(false);
        });
    }
  }, [productId]);

  const dirty = !saved && JSON.stringify(form) !== initialRef.current;

  const set$ = (key: keyof FormState, value: string | string[] | boolean) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const toggleInArray = (key: "category_ids" | "tag_ids", id: string) =>
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].includes(id)
        ? prev[key].filter((x) => x !== id)
        : [...prev[key], id],
    }));

  const formProfit =
    (form.sale_price ? Number(form.sale_price) : Number(form.price || 0)) -
    Number(form.cost || 0);

  const fail = (message: string, fields: FieldErrors = {}) => {
    setError(message);
    setFieldErrors(fields);
    requestAnimationFrame(() => alertRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }));
  };

  const save = async () => {
    if (!form.name.trim()) { fail("Product name is required.", { name: "Enter a product name." }); return; }
    if (form.sale_start && form.sale_end && form.sale_end < form.sale_start) {
      fail("Sale end date must be on or after the sale start date.", { sale_end: "Must be on or after the start date." });
      return;
    }
    const mediumAt = Number(form.pouch_upgrade_medium_qty) || 0;
    const largeAt = Number(form.pouch_upgrade_large_qty) || 0;
    if (form.pouch_size === "small" && mediumAt && largeAt && largeAt <= mediumAt) {
      const m = "The quantity for a large pouch must be more than the quantity for a medium pouch.";
      fail(m, { pouch_upgrade_large_qty: "Must be more than the medium pouch quantity." });
      return;
    }
    if (form.pre_order && form.down_payment_required && !(Number(form.down_payment_price) > 0)) {
      fail("Enter a down payment price greater than 0, or turn off Required Down Payment.", { down_payment_price: "Enter an amount greater than 0." });
      return;
    }
    setSaving(true);
    setError("");
    setFieldErrors({});
    try {
      const url = productId ? `/api/admin/products/${productId}` : "/api/admin/products";
      const res = await fetch(url, {
        method: productId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          price: Number(form.price || 0),
          sale_price: form.sale_price ? Number(form.sale_price) : null,
          sale_start: form.sale_price && form.sale_start ? form.sale_start : null,
          sale_end: form.sale_price && form.sale_end ? form.sale_end : null,
          cost: Number(form.cost || 0),
          stock: Number(form.stock || 0),
          max_purchase_limit: form.max_purchase_enabled ? (Number(form.max_purchase_limit) || null) : null,
          down_payment_required: form.pre_order && form.down_payment_required,
          down_payment_price: form.pre_order && form.down_payment_required ? Number(form.down_payment_price) : null,
          new_arrival_until: form.new_arrival && form.new_arrival_until
            ? new Date(form.new_arrival_until).toISOString()
            : null,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Failed to save.");
      }
      setSaved(true);
      toast.success(productId ? "Product saved" : "Product created");
      router.push("/admin/products");
    } catch (err) {
      fail(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <SkeletonRows />;
  }

  if (loadError) {
    return (
      <>
        <PageHeader title="Edit product" back={{ href: "/admin/products", label: "Back to products" }} />
        <Alert tone="danger">{loadError}</Alert>
      </>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title={productId ? "Edit product" : "Add product"}
        back={{ href: "/admin/products", label: "Back to products" }}
      />

      <div className="space-y-5">
        {error && (
          <div ref={alertRef}>
            <Alert tone="danger" title="Couldn't save the product">{error}</Alert>
          </div>
        )}

        {/* ── Images ── */}
        <Card>
          <CardHeader title="Images" />
          <div className="grid grid-cols-2 gap-4">
            <ImageUploader value={form.main_image} onChange={(url) => set$("main_image", url)} label="Main image" aspectClass="aspect-square" />
            <ImageUploader value={form.social_image} onChange={(url) => set$("social_image", url)} label="Social media image" aspectClass="aspect-square" />
            <div className="col-span-2">
              <GalleryUploader values={form.gallery_images} onChange={(urls) => set$("gallery_images", urls)} />
            </div>
          </div>
        </Card>

        {/* ── Details ── */}
        <Card>
          <CardHeader title="Details" />
          <FormGrid>
            <Input
              wrapperClassName="sm:col-span-2"
              label="Product name"
              required
              value={form.name}
              error={fieldErrors.name}
              onChange={(e) => {
                const newName = e.target.value;
                setForm((prev) => ({
                  ...prev,
                  name: newName,
                  slug: prev.slug === "" || prev.slug === toSlug(prev.name) ? toSlug(newName) : prev.slug,
                }));
              }}
              placeholder="e.g. CX-13 Bahamut Blitz"
            />
            <Input
              wrapperClassName="sm:col-span-2"
              label="Slug"
              helper="Used in the product's web address."
              value={form.slug}
              onChange={(e) => set$("slug", e.target.value)}
              placeholder="cx-13-bahamut-blitz"
            />
            <Input label="SKU" value={form.sku} onChange={(e) => set$("sku", e.target.value)} placeholder="e.g. CX13-BK1" />
            {brands.length === 0 ? (
              <div>
                <p className="ui-label mb-1.5">Brand</p>
                <p className="ui-helper">No brands yet. Add some in Taxonomy.</p>
              </div>
            ) : (
              <Select label="Brand" value={form.brand_id} onChange={(e) => set$("brand_id", e.target.value)}>
                <option value="">No brand</option>
                {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
            )}
          </FormGrid>
        </Card>

        {/* ── Description ── */}
        <Card>
          <CardHeader title="Description" />
          <RichTextEditor value={form.description} onChange={(html) => set$("description", html)} />
        </Card>

        {/* ── Taxonomy ── */}
        <Card>
          <CardHeader title="Taxonomy" />
          <FormGrid>
            <div role="group" aria-labelledby="pf-cats">
              <p id="pf-cats" className="ui-label mb-1.5">Categories</p>
              {categories.length === 0 ? (
                <p className="ui-helper">No categories yet. Add them in Taxonomy.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {categories.map((c) => (
                    <Chip key={c.id} selected={form.category_ids.includes(c.id)} onClick={() => toggleInArray("category_ids", c.id)}>
                      {c.name}
                    </Chip>
                  ))}
                </div>
              )}
            </div>
            <div role="group" aria-labelledby="pf-tags">
              <p id="pf-tags" className="ui-label mb-1.5">Tags</p>
              {tags.length === 0 ? (
                <p className="ui-helper">No tags yet. Add them in Taxonomy.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {tags.map((t) => (
                    <Chip key={t.id} tone="info" selected={form.tag_ids.includes(t.id)} onClick={() => toggleInArray("tag_ids", t.id)}>
                      {t.name}
                    </Chip>
                  ))}
                </div>
              )}
            </div>
          </FormGrid>
        </Card>

        {/* ── Pricing ── */}
        <Card>
          <CardHeader title="Pricing" />
          <FormGrid>
            <Input label="Regular price (₱)" type="number" min="0" value={form.price} onChange={(e) => set$("price", e.target.value)} placeholder="0" />
            <Input label="Sale price (₱)" type="number" min="0" value={form.sale_price} onChange={(e) => set$("sale_price", e.target.value)} placeholder="Leave blank if no sale" />
            <Input label="Cost (₱)" type="number" min="0" value={form.cost} onChange={(e) => set$("cost", e.target.value)} placeholder="0" />
            <FormField label="Profit">
              {({ id }) => (
                <output
                  id={id}
                  className={cx(
                    "flex h-11 items-center gap-1.5 rounded-md border px-3 text-[14px] font-semibold tabular-nums sm:h-9",
                    formProfit >= 0 ? "border-success/30 bg-success/10 text-success" : "border-danger/30 bg-danger/10 text-danger"
                  )}
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden>{formProfit >= 0 ? "trending_up" : "trending_down"}</span>
                  ₱{formProfit.toLocaleString()}
                  {form.sale_price && <span className="ml-1 text-[12px] font-normal opacity-80">(on sale price)</span>}
                </output>
              )}
            </FormField>
            {form.sale_price && (
              <>
                <Input
                  label="Sale start date"
                  type="date"
                  value={form.sale_start}
                  onChange={(e) => set$("sale_start", e.target.value)}
                />
                <Input
                  label="Sale end date"
                  type="date"
                  value={form.sale_end}
                  min={form.sale_start || undefined}
                  error={fieldErrors.sale_end}
                  onChange={(e) => set$("sale_end", e.target.value)}
                />
                <p className="ui-helper sm:col-span-2 -mt-2">
                  The sale price is shown on the store only between these dates (inclusive). Leave both blank for an always-on sale.
                </p>
              </>
            )}
          </FormGrid>

          <div className="mt-5 space-y-3">
            <ToggleRow
              active={form.new_arrival}
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  new_arrival: !prev.new_arrival,
                  new_arrival_until: !prev.new_arrival && !prev.new_arrival_until
                    ? defaultNewArrivalUntil()
                    : prev.new_arrival_until,
                }))
              }
              title="New arrival"
              subtitle="Feature this product as a new arrival until the schedule below"
            />
            {form.new_arrival && (
              <Input label="Auto-disable on" type="date" value={form.new_arrival_until} onChange={(e) => set$("new_arrival_until", e.target.value)} />
            )}
            <ToggleRow
              active={form.bundle_only}
              onClick={() => set$("bundle_only", !form.bundle_only)}
              title="Bundle product only"
              subtitle="Can't be added to the cart on its own. Only available through a bundle."
            />
            <ToggleRow
              active={form.taxable}
              onClick={() => set$("taxable", !form.taxable)}
              title="Taxable"
              subtitle="Apply tax to this product's price"
            />
            <ToggleRow
              active={form.include_in_totals}
              onClick={() => set$("include_in_totals", !form.include_in_totals)}
              title="Include in totals"
              subtitle="Count this product's stock value and profit in the Est. Total / Total Profit on the products list"
            />
          </div>
        </Card>

        {/* ── Shipping ── */}
        <Card>
          <CardHeader
            title="Shipping"
            description="Used for the J&T Express rate at checkout. An order ships in the largest pouch any of its products needs. Without a pouch size the rate is by weight."
          />
          <FormGrid>
            <div className="sm:col-span-2" role="group" aria-labelledby="pf-pouch">
              <p id="pf-pouch" className="ui-label mb-1.5">Pouch size</p>
              <div className="flex flex-wrap gap-2">
                {(["", ...POUCH_SIZES] as const).map((size) => (
                  <Chip key={size || "none"} selected={form.pouch_size === size} onClick={() => set$("pouch_size", size)}>
                    {size ? POUCH_LABEL[size] : "None"}
                  </Chip>
                ))}
              </div>
            </div>
            {form.pouch_size === "small" && (
              <Input
                label="Quantity to upgrade to medium pouch"
                type="number"
                min="2"
                value={form.pouch_upgrade_medium_qty}
                onChange={(e) => set$("pouch_upgrade_medium_qty", e.target.value)}
                placeholder="e.g. 3"
                helper="Leave blank to never upgrade."
              />
            )}
            {(form.pouch_size === "small" || form.pouch_size === "medium") && (
              <Input
                label="Quantity to upgrade to large pouch"
                type="number"
                min="2"
                value={form.pouch_upgrade_large_qty}
                onChange={(e) => set$("pouch_upgrade_large_qty", e.target.value)}
                placeholder="e.g. 6"
                helper="Leave blank to never upgrade."
                error={fieldErrors.pouch_upgrade_large_qty}
              />
            )}
            <Input
              label="Weight (kg per unit)"
              type="number"
              min="0"
              step="0.01"
              value={form.weight}
              onChange={(e) => set$("weight", e.target.value)}
              placeholder="e.g. 0.25"
            />
          </FormGrid>
        </Card>

        {/* ── Inventory ── */}
        <Card>
          <CardHeader title="Inventory" />
          <FormGrid>
            <Input label="Stock" type="number" min="0" value={form.stock} onChange={(e) => set$("stock", e.target.value)} placeholder="0" />
            <Select label="Status" value={form.status} onChange={(e) => set$("status", e.target.value)}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </FormGrid>

          <div className="mt-5 space-y-3">
            <ToggleRow
              active={form.pre_order}
              onClick={() => set$("pre_order", !form.pre_order)}
              title="Pre-order"
              subtitle={
                form.sneak_peek && !form.pre_order
                  ? "Turn off Sneak Peek first to enable Pre-Order"
                  : "Allow customers to place pre-orders for this product"
              }
              disabled={form.sneak_peek && !form.pre_order}
            />

            {form.pre_order && (
              <EditorField label="Pre-order note" value={form.pre_order_note} onChange={(html) => set$("pre_order_note", html)} />
            )}

            {form.pre_order && (
              <ToggleRow
                active={form.down_payment_required}
                onClick={() => set$("down_payment_required", !form.down_payment_required)}
                title="Required down payment"
                subtitle="Customers pay a down payment upfront. The pre-order is saved as Hold Pre-Order until you confirm it."
              />
            )}

            {form.pre_order && form.down_payment_required && (
              <Input
                label="Down payment price (₱ per unit)"
                required
                type="number"
                min="1"
                value={form.down_payment_price}
                onChange={(e) => set$("down_payment_price", e.target.value)}
                placeholder="e.g. 500"
                error={fieldErrors.down_payment_price}
              />
            )}

            <ToggleRow
              active={form.sneak_peek}
              onClick={() => set$("sneak_peek", !form.sneak_peek)}
              title="Sneak peek"
              subtitle={
                form.pre_order && !form.sneak_peek
                  ? "Turn off Pre-Order first to enable Sneak Peek"
                  : "Show this product as a preview only. It can't be bought or added to the cart."
              }
              disabled={form.pre_order && !form.sneak_peek}
            />

            {form.sneak_peek && (
              <EditorField label="Sneak peek note" value={form.sneak_peek_note} onChange={(html) => set$("sneak_peek_note", html)} />
            )}

            <ToggleRow
              active={form.max_purchase_enabled}
              onClick={() => set$("max_purchase_enabled", !form.max_purchase_enabled)}
              title="Maximum purchase limit"
              subtitle="Cap how many units of this product a single customer can buy"
            />

            {form.max_purchase_enabled && (
              <Input
                label="Maximum purchase limit (per customer)"
                type="number"
                min="1"
                value={form.max_purchase_limit}
                onChange={(e) => set$("max_purchase_limit", e.target.value)}
                placeholder="e.g. 2"
              />
            )}
          </div>
        </Card>
      </div>

      <StickyActionBar dirty={dirty}>
        <Button variant="outline" href="/admin/products">Cancel</Button>
        <Button icon="save" loading={saving} onClick={save}>
          {saving ? "Saving…" : "Save product"}
        </Button>
      </StickyActionBar>
    </div>
  );
}
