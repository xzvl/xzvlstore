"use client";

import { useEffect, useState } from "react";
import type { Taxonomy, TaxonomyType } from "@/lib/supabase";
import {
  ActionMenu, Alert, Button, ConfirmDialog, EmptyState, ErrorState, Input, Modal, PageHeader,
  SkeletonRows, Textarea, useToast, cx,
} from "@/components/admin/ui";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const toSlug = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const TABS: { type: TaxonomyType; label: string; icon: string }[] = [
  { type: "brand", label: "Brands", icon: "storefront" },
  { type: "category", label: "Categories", icon: "category" },
  { type: "tag", label: "Tags", icon: "label" },
];

const EMPTY_FORM = { name: "", slug: "", description: "" };

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminTaxonomyPage() {
  const toast = useToast();
  const [activeType, setActiveType] = useState<TaxonomyType>("brand");
  const [items, setItems] = useState<Taxonomy[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [modal, setModal] = useState<"new" | Taxonomy | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [initial, setInitial] = useState(EMPTY_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Taxonomy | null>(null);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; slug?: string }>({});

  const fetch$ = async (type: TaxonomyType) => {
    setLoading(true);
    setLoadError(false);
    try {
      const res = await fetch(`/api/admin/taxonomy?type=${type}`);
      if (res.ok) setItems(await res.json());
      else setLoadError(true);
    } catch {
      setLoadError(true);
    }
    setLoading(false);
  };

  useEffect(() => { fetch$(activeType); }, [activeType]);

  const openWith = (f: typeof EMPTY_FORM, touched: boolean, m: "new" | Taxonomy) => {
    setForm(f);
    setInitial(f);
    setSlugTouched(touched);
    setFormError("");
    setFieldErrors({});
    setModal(m);
  };

  const openNew = () => openWith(EMPTY_FORM, false, "new");

  const openEdit = (item: Taxonomy) =>
    openWith({ name: item.name, slug: item.slug, description: item.description ?? "" }, true, item);

  const closeModal = () => setModal(null);

  const setName = (name: string) => {
    setForm((prev) => ({
      ...prev,
      name,
      slug: slugTouched ? prev.slug : toSlug(name),
    }));
  };

  const dirty =
    modal !== null &&
    (form.name !== initial.name || form.slug !== initial.slug || form.description !== initial.description);

  const handleSave = async () => {
    const errs: { name?: string; slug?: string } = {};
    if (!form.name.trim()) errs.name = "Name is required.";
    if (!form.slug.trim()) errs.slug = "Slug is required.";
    setFieldErrors(errs);
    if (errs.name || errs.slug) return;
    setSaving(true);
    setFormError("");
    try {
      const isEdit = modal !== "new" && modal !== null;
      const url = isEdit ? `/api/admin/taxonomy/${(modal as Taxonomy).id}` : "/api/admin/taxonomy";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isEdit
            ? form
            : { ...form, type: activeType }
        ),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Failed to save.");
      }
      await fetch$(activeType);
      closeModal();
      toast.success(isEdit ? "Entry updated." : "Entry added.");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeleting(id);
    try {
      const res = await fetch(`/api/admin/taxonomy/${id}`, { method: "DELETE" });
      if (res.ok) {
        setItems((prev) => prev.filter((x) => x.id !== id));
        toast.success("Entry deleted.");
      } else {
        toast.error("Could not delete this entry.");
      }
    } catch {
      toast.error("Could not delete this entry.");
    }
    setDeleting(null);
    setToDelete(null);
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString("en-PH", {
      year: "numeric", month: "short", day: "numeric", timeZone: "Asia/Manila",
    });

  const activeTab = TABS.find((t) => t.type === activeType)!;
  const singular = activeTab.label.replace(/s$/, "");
  const rowActions = (item: Taxonomy) => [
    { label: "Delete", icon: "delete", destructive: true, onClick: () => setToDelete(item), disabled: deleting === item.id },
  ];

  return (
    <div>
      <PageHeader
        title="Taxonomy"
        description="Brands, categories and tags used to organise products."
        actions={<Button icon="add" onClick={openNew}>Add {singular}</Button>}
      />

      {/* Tabs */}
      <div role="tablist" aria-label="Taxonomy type" className="mb-4 flex items-center gap-1 overflow-x-auto border-b border-line/30">
        {TABS.map((tab) => {
          const active = activeType === tab.type;
          return (
            <button
              key={tab.type}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveType(tab.type)}
              className={cx(
                "ui-focus -mb-px flex min-h-11 items-center gap-1.5 whitespace-nowrap border-b-2 px-4 text-[14px] font-medium transition-colors",
                active ? "border-primary text-primary" : "border-transparent text-accent/70 hover:text-fg"
              )}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden>{tab.icon}</span>
              {tab.label}
              {active && !loading && <span className="tabular-nums text-[12px] text-accent/60">({items.length})</span>}
            </button>
          );
        })}
      </div>

      {loading ? (
        <SkeletonRows />
      ) : loadError ? (
        <ErrorState title={`Could not load ${activeTab.label.toLowerCase()}`} onRetry={() => fetch$(activeType)} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={activeTab.icon}
          title={`No ${activeTab.label.toLowerCase()} yet`}
          description={`Add your first ${singular.toLowerCase()} to get started.`}
          action={<Button icon="add" onClick={openNew}>Add {singular}</Button>}
        />
      ) : (
        <>
          {/* Phones: cards */}
          <ul className="space-y-2 md:hidden">
            {items.map((item) => (
              <li key={item.id} className="rounded-lg border border-line/30 bg-panel p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold text-fg">{item.name}</p>
                    <p className="ui-helper mt-0.5 flex items-center gap-1.5">
                      <span className="truncate">{item.slug}</span>
                      <span aria-hidden>·</span>
                      <span className="shrink-0">{formatDate(item.created_at)}</span>
                    </p>
                  </div>
                  <div className="-mr-1 -mt-1 flex shrink-0 items-center">
                    <Button variant="outline" size="sm" icon="edit" onClick={() => openEdit(item)} aria-label={`Edit ${item.name}`}>Edit</Button>
                    <ActionMenu label={`More actions for ${item.name}`} items={rowActions(item)} />
                  </div>
                </div>
                {item.description && <p className="mt-2 text-[13px] text-accent/80">{item.description}</p>}
              </li>
            ))}
          </ul>

          {/* Tablet+: table */}
          <div className="hidden overflow-x-auto rounded-lg border border-line/30 bg-panel md:block">
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">{activeTab.label}</caption>
              <thead>
                <tr className="border-b border-line/30">
                  {["Name", "Slug", "Description", "Created"].map((h) => (
                    <th key={h} scope="col" className="px-3 py-2.5 text-[13px] font-medium text-accent/70">{h}</th>
                  ))}
                  <th scope="col" className="px-3 py-2.5 text-right text-[13px] font-medium text-accent/70">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-b border-line/15 last:border-0 hover:bg-fg/[0.03]">
                    <td className="px-3 py-2 text-[14px] font-semibold text-fg">{item.name}</td>
                    <td className="px-3 py-2 text-[13px] text-accent/80">{item.slug}</td>
                    <td className="max-w-[260px] truncate px-3 py-2 text-[13px] text-accent/70">{item.description || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-[13px] text-accent/70">{formatDate(item.created_at)}</td>
                    <td className="px-3 py-2">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="outline" size="sm" icon="edit" onClick={() => openEdit(item)} aria-label={`Edit ${item.name}`}>Edit</Button>
                        <ActionMenu label={`More actions for ${item.name}`} items={rowActions(item)} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Modal
        open={modal !== null}
        onClose={closeModal}
        title={modal === "new" ? `Add ${singular}` : `Edit ${singular.toLowerCase()}`}
        dirty={dirty}
        footer={
          <>
            <Button variant="outline" onClick={closeModal} className="max-sm:w-full">Cancel</Button>
            <Button onClick={handleSave} loading={saving} className="max-sm:w-full">
              {saving ? "Saving…" : modal === "new" ? "Add" : "Save"}
            </Button>
          </>
        }
      >
        <form
          className="space-y-4"
          onSubmit={(e) => { e.preventDefault(); handleSave(); }}
          noValidate
        >
          <Input
            label="Name"
            required
            autoFocus
            value={form.name}
            error={fieldErrors.name}
            onChange={(e) => setName(e.target.value)}
            placeholder={`e.g. ${activeType === "brand" ? "Takara Tomy" : activeType === "category" ? "Burst Series" : "limited"}`}
          />
          <Input
            label="Slug"
            required
            value={form.slug}
            error={fieldErrors.slug}
            helper="Used in the URL. Generated from the name until you edit it."
            onChange={(e) => {
              setSlugTouched(true);
              setForm((prev) => ({ ...prev, slug: toSlug(e.target.value) }));
            }}
            placeholder="auto-generated from name"
          />
          <Textarea
            label="Description"
            value={form.description}
            onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
            rows={3}
            placeholder="Optional description…"
          />
          {formError && <Alert tone="danger">{formError}</Alert>}
          <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
        </form>
      </Modal>

      <ConfirmDialog
        open={toDelete !== null}
        onCancel={() => setToDelete(null)}
        onConfirm={() => toDelete && handleDelete(toDelete.id)}
        title={`Delete ${toDelete?.name ?? "entry"}?`}
        description="This cannot be undone."
        confirmLabel="Delete"
        destructive
        loading={deleting !== null}
      />
    </div>
  );
}
