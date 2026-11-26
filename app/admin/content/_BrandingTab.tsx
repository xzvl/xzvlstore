"use client";

import { isEmailOrEmpty, type BrandingContent } from "@/lib/site-content";
import { useSectionEditor } from "@/components/admin/useSectionEditor";
import { Card, CardHeader, FormGrid, Input } from "@/components/admin/ui";
import ImageUploader from "@/components/admin/ImageUploader";
import SaveBar from "@/components/admin/SaveBar";

const BAD_EMAIL = "Enter a valid email address.";

export default function BrandingTab({
  initial,
  onSaved,
}: {
  initial: BrandingContent;
  onSaved: (v: BrandingContent) => void;
}) {
  const { value, set, saving, message, error, save } = useSectionEditor("branding", initial, onSaved);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Logo"
          description="Shown in the header and footer. PNG/JPG uploads are converted to WebP automatically. Use a wide, transparent image for best results."
        />
        <FormGrid>
          <ImageUploader
            label="Logo image"
            hint='Leave empty to keep the default "xzvl.store" text logo.'
            value={value.logoImageUrl}
            onChange={(url) => set("logoImageUrl", url)}
          />
          <ImageUploader
            label="Alternative logo (dark mode)"
            hint="Shown instead of the logo when a visitor has the storefront in dark mode. Leave empty to always use the logo."
            value={value.logoImageUrlDark}
            onChange={(url) => set("logoImageUrlDark", url)}
          />
        </FormGrid>
      </Card>

      <Card>
        <CardHeader
          title="Favicon"
          description="The small icon in browser tabs and bookmarks. Use a square image (512×512 or larger). Browsers cache favicons aggressively, so a change can take a while to appear."
        />
        <FormGrid>
          <ImageUploader
            label="Favicon"
            hint="Leave empty for the default."
            value={value.faviconUrl}
            onChange={(url) => set("faviconUrl", url)}
          />
          <ImageUploader
            label="Alternative favicon (dark mode)"
            hint="Used for the brand mark in /admin and the login page when Colors → Default mode is dark. Leave empty to always use the favicon."
            value={value.faviconUrlDark}
            onChange={(url) => set("faviconUrlDark", url)}
          />
        </FormGrid>
      </Card>

      <Card>
        <CardHeader
          title="Email addresses"
          description="The addresses this store's emails are sent from and to. Leave any of these empty to use its built-in default."
        />
        <FormGrid>
          <Input
            label="System email"
            type="email"
            value={value.systemEmail}
            onChange={(e) => set("systemEmail", e.target.value.trim())}
            placeholder="onboarding@resend.dev"
            helper='The "from" address on every email this store sends. Must be verified with your email provider (Resend).'
            error={isEmailOrEmpty(value.systemEmail) ? undefined : BAD_EMAIL}
          />
          <Input
            label="Order email"
            type="email"
            value={value.orderEmail}
            onChange={(e) => set("orderEmail", e.target.value.trim())}
            placeholder="xzviel@gmail.com"
            helper='Receives the "New Order" / "New Pre-Order" notification emails.'
            error={isEmailOrEmpty(value.orderEmail) ? undefined : BAD_EMAIL}
          />
          <Input
            label="Website email"
            type="email"
            value={value.websiteEmail}
            onChange={(e) => set("websiteEmail", e.target.value.trim())}
            placeholder="hello@xzvl.store"
            helper="Shown as a contact email in the storefront footer. Leave empty to hide it."
            error={isEmailOrEmpty(value.websiteEmail) ? undefined : BAD_EMAIL}
          />
        </FormGrid>
      </Card>

      <SaveBar saving={saving} message={message} error={error} onSave={save} label="Save branding" />
    </div>
  );
}
