"use client";

import { SOCIAL_PLATFORMS, type FooterContent, type NavLink, type SocialLink, type SocialPlatform } from "@/lib/site-content";
import { useSectionEditor } from "@/components/admin/useSectionEditor";
import { Card, CardHeader, FormGrid, Input, Select, Textarea } from "@/components/admin/ui";
import ListEditor from "@/components/admin/ListEditor";
import SaveBar from "@/components/admin/SaveBar";

const PLATFORM_NAMES: Record<SocialPlatform, string> = {
  facebook: "Facebook",
  youtube: "YouTube",
  instagram: "Instagram",
  tiktok: "TikTok",
  other: "Other (generic link icon)",
};

export default function FooterTab({
  initial,
  onSaved,
}: {
  initial: FooterContent;
  onSaved: (v: FooterContent) => void;
}) {
  const { value, set, setValue, saving, message, error, save } = useSectionEditor("footer", initial, onSaved);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Description" description="The short blurb shown under the logo in the footer." />
        <Textarea label="Text under the logo" value={value.description} onChange={(e) => set("description", e.target.value)} rows={3} />
      </Card>

      <Card>
        <CardHeader title="Navigation links" description='The "Shop" column of links in the footer.' />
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

      <Card>
        <CardHeader title="Social links" description="Icons shown in the footer. The platform decides which icon is used." />
        <div className="space-y-4">
          <ListEditor<SocialLink>
            items={value.socialLinks}
            onChange={(socialLinks) => setValue((v) => ({ ...v, socialLinks }))}
            itemLabel="Social"
            newItem={() => ({ platform: "facebook", url: "https://" })}
            renderItem={(item, update) => (
              <FormGrid>
                <Select
                  label="Platform (icon)"
                  value={item.platform}
                  onChange={(e) => update({ platform: e.target.value as SocialPlatform })}
                >
                  {SOCIAL_PLATFORMS.map((p) => (
                    <option key={p} value={p}>{PLATFORM_NAMES[p]}</option>
                  ))}
                </Select>
                <Input
                  label="URL"
                  value={item.url}
                  onChange={(e) => update({ url: e.target.value })}
                  placeholder="https://www.facebook.com/…"
                />
              </FormGrid>
            )}
          />
          <Input
            label="Note under the icons"
            value={value.socialNote}
            onChange={(e) => set("socialNote", e.target.value)}
            helper="Leave empty to hide."
          />
        </div>
      </Card>

      <Card>
        <CardHeader title="Bottom bar" description="The strip at the very bottom of every page." />
        <FormGrid>
          <Input label="Copyright text" value={value.bottomText} onChange={(e) => set("bottomText", e.target.value)} />
          <Input
            label="Tagline"
            helper="Shown on the right, next to the dot. Leave empty to hide."
            value={value.bottomTagline}
            onChange={(e) => set("bottomTagline", e.target.value)}
          />
        </FormGrid>
      </Card>

      <SaveBar saving={saving} message={message} error={error} onSave={save} label="Save footer" />
    </div>
  );
}
