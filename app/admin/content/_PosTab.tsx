"use client";

import { useEffect, useState } from "react";
import type { PosContent, PosBrandFilter, PosCategoryNavItem } from "@/lib/site-content";
import { DEFAULT_CATEGORY_ICON } from "@/lib/site-content";
import type { Taxonomy } from "@/lib/supabase";
import { useSectionEditor } from "@/components/admin/useSectionEditor";
import { Card, CardHeader, FormGrid, Input, Select, SkeletonRows } from "@/components/admin/ui";
import ListEditor from "@/components/admin/ListEditor";
import SaveBar from "@/components/admin/SaveBar";

const TYPE_LABEL: Record<Taxonomy["type"], string> = { brand: "Brand", category: "Category", tag: "Tag" };

export default function PosTab({
  initial,
  onSaved,
}: {
  initial: PosContent;
  onSaved: (v: PosContent) => void;
}) {
  const { value, setValue, saving, message, error, save } = useSectionEditor("pos", initial, onSaved);
  const [taxonomy, setTaxonomy] = useState<Taxonomy[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/taxonomy")
      .then((r) => r.json())
      .then((data: Taxonomy[]) => setTaxonomy(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const entryName = (id: string) => {
    const t = taxonomy.find((x) => x.id === id);
    return t ? `${t.name} (${TYPE_LABEL[t.type]})` : "";
  };

  const unusedFor = (usedIds: string[]) => taxonomy.filter((t) => !usedIds.includes(t.id));

  if (loading) {
    return <SkeletonRows />;
  }

  const taxonomySelect = (id: string, onChange: (id: string) => void) => (
    <Select label="Brand, category or tag" value={id} onChange={(e) => onChange(e.target.value)}>
      {!entryName(id) && <option value={id}>Unknown entry</option>}
      {(["brand", "category", "tag"] as const).map((type) => {
        const entries = taxonomy.filter((t) => t.type === type);
        if (entries.length === 0) return null;
        return (
          <optgroup key={type} label={TYPE_LABEL[type] + "s"}>
            {entries.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </optgroup>
        );
      })}
    </Select>
  );

  const noTaxonomy = (
    <p className="ui-helper italic">Nothing in Taxonomy yet. Add some brands, categories or tags first.</p>
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Brand quick filters"
          description={'Filter chips shown at the top of the Point of Sale product grid, in this order, alongside "All". Pick any brand, category or tag, e.g. "Takara Tomy", "Hasbro", "Pop!". Leave empty to show every brand automatically.'}
        />
        {taxonomy.length === 0 ? (
          noTaxonomy
        ) : (
          <ListEditor<PosBrandFilter>
            items={value.brandFilters}
            onChange={(brandFilters) => setValue((v) => ({ ...v, brandFilters }))}
            itemLabel="Filter"
            newItem={() => ({ taxonomyId: unusedFor(value.brandFilters.map((f) => f.taxonomyId))[0]?.id ?? taxonomy[0].id })}
            renderItem={(item, update) => taxonomySelect(item.taxonomyId, (taxonomyId) => update({ taxonomyId }))}
          />
        )}
      </Card>

      <Card>
        <CardHeader
          title="Category side navigation"
          description={'Entries shown as icons in the Point of Sale side navigation, in this order, alongside "All". Pick any brand, category or tag, e.g. "BX", "UX", "Attack", "Balance". Leave empty to show every category automatically.'}
        />
        {taxonomy.length === 0 ? (
          noTaxonomy
        ) : (
          <ListEditor<PosCategoryNavItem>
            items={value.categoryNav}
            onChange={(categoryNav) => setValue((v) => ({ ...v, categoryNav }))}
            itemLabel="Entry"
            newItem={() => ({
              taxonomyId: unusedFor(value.categoryNav.map((n) => n.taxonomyId))[0]?.id ?? taxonomy[0].id,
              icon: DEFAULT_CATEGORY_ICON,
            })}
            renderItem={(item, update) => (
              <FormGrid>
                {taxonomySelect(item.taxonomyId, (taxonomyId) => update({ taxonomyId }))}
                <div className="flex items-start gap-3">
                  <Input
                    label="Icon name"
                    wrapperClassName="flex-1"
                    value={item.icon}
                    onChange={(e) => update({ icon: e.target.value.trim().toLowerCase() })}
                    placeholder={DEFAULT_CATEGORY_ICON}
                    helper="A Material Symbols name, e.g. bolt, shield, timer."
                  />
                  <div
                    className="mt-[26px] flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-md border border-line/40 bg-deep sm:h-9 sm:w-9"
                    title="Icon preview"
                  >
                    <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden>{item.icon || DEFAULT_CATEGORY_ICON}</span>
                  </div>
                </div>
              </FormGrid>
            )}
          />
        )}
        <p className="ui-helper mt-4">
          Browse icon names on{" "}
          <a href="https://fonts.google.com/icons" target="_blank" rel="noopener noreferrer" className="ui-focus text-primary underline">
            Google Material Symbols
          </a>
          .
        </p>
      </Card>

      <SaveBar saving={saving} message={message} error={error} onSave={save} label="Save point of sale" />
    </div>
  );
}
