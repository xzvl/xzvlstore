"use client";

import type { HeaderContent, NavLink } from "@/lib/site-content";
import { useSectionEditor } from "@/components/admin/useSectionEditor";
import { Card, CardHeader, FormGrid, Input } from "@/components/admin/ui";
import ListEditor from "@/components/admin/ListEditor";
import SaveBar from "@/components/admin/SaveBar";

export default function HeaderTab({
  initial,
  onSaved,
}: {
  initial: HeaderContent;
  onSaved: (v: HeaderContent) => void;
}) {
  const { value, setValue, saving, message, error, save } = useSectionEditor("header", initial, onSaved);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Navigation links"
          description="The menu in the site header (also the mobile menu). Use the arrow buttons to change the order."
        />
        <ListEditor<NavLink>
          items={value.navLinks}
          onChange={(navLinks) => setValue((v) => ({ ...v, navLinks }))}
          itemLabel="Link"
          newItem={() => ({ label: "New Link", href: "/" })}
          renderItem={(item, update) => (
            <FormGrid>
              <Input label="Label" value={item.label} onChange={(e) => update({ label: e.target.value })} />
              <Input
                label="Link"
                helper="A path or a full URL."
                value={item.href}
                onChange={(e) => update({ href: e.target.value })}
                placeholder="/collection/all"
              />
            </FormGrid>
          )}
        />
      </Card>

      <SaveBar saving={saving} message={message} error={error} onSave={save} label="Save header" />
    </div>
  );
}
