"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { notFound, useParams } from "next/navigation";
import { contentPageBySlug } from "@/lib/content-pages";
import type { PageContent, SiteContent } from "@/lib/site-content";
import { useSectionEditor } from "@/components/admin/useSectionEditor";
import { Alert, Button, Card, Input, PageHeader, SkeletonRows } from "@/components/admin/ui";
import SaveBar from "@/components/admin/SaveBar";

const RichTextEditor = dynamic(() => import("@/components/RichTextEditor"), { ssr: false });

function PageEditor({ sectionKey, initial }: { sectionKey: string; initial: PageContent }) {
  const [saved, setSaved] = useState(initial);
  const { value, set, saving, message, error, save } = useSectionEditor<PageContent>(sectionKey, initial, setSaved);
  const dirty = value.title !== saved.title || value.body !== saved.body;

  // Warn before leaving with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  return (
    <div className="space-y-6">
      <Card>
        <div className="space-y-4">
          <Input label="Title" required value={value.title} onChange={(e) => set("title", e.target.value)} />
          <div>
            <p className="ui-label mb-1.5">Body</p>
            <RichTextEditor value={value.body} onChange={(body) => set("body", body)} minHeightClass="min-h-[480px]" />
            <p className="ui-helper mt-1.5">
              Use Heading 2 for sections and Heading 3 for sub-headings. Saving refreshes the live page automatically.
            </p>
          </div>
        </div>
      </Card>
      {!value.title.trim() && <Alert tone="danger">A title is required.</Alert>}
      <SaveBar saving={saving} message={message} error={error} onSave={save} label="Save page" />
    </div>
  );
}

export default function AdminContentPageEditor() {
  const { page } = useParams<{ page: string }>();
  const def = contentPageBySlug(page);
  const [content, setContent] = useState<SiteContent | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    fetch("/api/admin/site-content", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then(setContent)
      .catch(() => setLoadError(true));
  }, []);

  if (!def) notFound();

  return (
    <div className="mx-auto min-w-0 max-w-5xl">
      <PageHeader
        title={def.label}
        description="Edit this page's text. It is shown on the storefront at the link on the right."
        actions={
          <Button variant="outline" icon="open_in_new" href={def.href} target="_blank" rel="noopener">
            View page
          </Button>
        }
      />
      {loadError ? (
        <Alert tone="danger" title="Failed to load this page.">Reload to try again.</Alert>
      ) : !content ? (
        <SkeletonRows />
      ) : (
        <PageEditor key={def.key} sectionKey={def.key} initial={content[def.key]} />
      )}
    </div>
  );
}
