"use client";

import type { MaintenanceContent } from "@/lib/site-content";
import { useSectionEditor } from "@/components/admin/useSectionEditor";
import { Alert, Card, CardHeader, Checkbox, Input, StatusBadge, Switch, Textarea } from "@/components/admin/ui";
import ImageUploader from "@/components/admin/ImageUploader";
import SaveBar from "@/components/admin/SaveBar";

export default function MaintenanceTab({
  initial,
  forced,
  onSaved,
}: {
  initial: MaintenanceContent;
  /** MAINTENANCE_MODE=true in the environment: storefront is hidden regardless of the toggle. */
  forced: boolean;
  onSaved: (v: MaintenanceContent) => void;
}) {
  const { value, set, saving, message, error, save } = useSectionEditor("maintenance", initial, onSaved);

  return (
    <div className="space-y-6">
      {forced && (
        <Alert tone="warning" title="Forced on by environment variable">
          MAINTENANCE_MODE=true is set on the server, so the storefront shows the maintenance screen regardless of the
          switch below. Remove it (or set it to false) and redeploy to hand control back to this toggle. You can still
          edit the page content.
        </Alert>
      )}

      <Card className={initial.enabled ? "!border-warning/60" : ""}>
        <CardHeader
          title="Maintenance mode"
          description="When on, every storefront page shows the maintenance screen below. The admin panel stays accessible. Changes take effect after saving."
          actions={
            <StatusBadge tone={initial.enabled ? "warning" : "success"}>
              {initial.enabled ? "On: storefront hidden" : "Off: storefront live"}
            </StatusBadge>
          }
        />
        <Switch
          checked={value.enabled}
          onChange={(v) => set("enabled", v)}
          label="Show the maintenance screen"
          description={value.enabled !== initial.enabled ? "Unsaved change. Save to apply it to the storefront." : undefined}
        />
      </Card>

      <Card className={initial.taxableOnly ? "!border-warning/60" : ""}>
        <CardHeader
          title="Taxable products only"
          description="When on, every non-taxable product is hidden from the admin and the storefront. Nothing is deleted or changed; turn it off to show them again. Changes take effect after saving."
          actions={
            <StatusBadge tone={initial.taxableOnly ? "warning" : "success"}>
              {initial.taxableOnly ? "On: non-taxable hidden" : "Off: all products shown"}
            </StatusBadge>
          }
        />
        <Switch
          checked={value.taxableOnly}
          onChange={(v) => set("taxableOnly", v)}
          label="Show only taxable products"
          description={value.taxableOnly !== initial.taxableOnly ? "Unsaved change. Save to apply it." : undefined}
        />
      </Card>

      <Card>
        <CardHeader title="Page content" description="The text shown on the maintenance screen." />
        <div className="space-y-4">
          <Input label="Tag" helper="Small line above the title." value={value.tag} onChange={(e) => set("tag", e.target.value)} />
          <Input label="Title" value={value.title} onChange={(e) => set("title", e.target.value)} />
          <Textarea label="Message" value={value.message} onChange={(e) => set("message", e.target.value)} rows={4} />
          <Checkbox
            label="Show social links (from the Footer tab)"
            checked={value.showSocialLinks}
            onChange={(e) => set("showSocialLinks", e.target.checked)}
          />
        </div>
      </Card>

      <Card>
        <CardHeader title="Image" description="Optional image shown above the title. Leave empty to show a construction icon instead." />
        <ImageUploader label="Maintenance image" value={value.image} onChange={(url) => set("image", url)} />
      </Card>

      <SaveBar saving={saving} message={message} error={error} onSave={save} label="Save maintenance" />
    </div>
  );
}
