"use client";

import { useState } from "react";
import {
  DEFAULT_EMAIL,
  isHexColor,
  type EmailColors,
  type EmailContent,
} from "@/lib/site-content";
import { useSectionEditor } from "@/components/admin/useSectionEditor";
import { Alert, Button, Card, CardHeader, FormGrid, Input, Switch, Textarea } from "@/components/admin/ui";
import SaveBar from "@/components/admin/SaveBar";
import { ColorField } from "./_ColorsTab";

const COLOR_FIELDS: Record<keyof EmailColors, { label: string; hint: string }> = {
  background: { label: "Background", hint: "Thin margin around the card" },
  panel: { label: "Panel", hint: "The card itself" },
  panelAccent: { label: "Panel accent", hint: "Boxed sections inside the card" },
  border: { label: "Border", hint: "Around the card and between sections" },
  primary: { label: "Primary", hint: "Headings, totals, the button" },
  text: { label: "Text", hint: "Body text" },
  muted: { label: "Muted", hint: "Labels like \"Name\", \"Qty\"" },
};

const COLOR_KEYS = Object.keys(COLOR_FIELDS) as (keyof EmailColors)[];

// Mini mock-up of the customer "Thank You" email, so a palette can be judged
// before saving. Uses the raw values with fallbacks, since half-typed hex
// values are invalid CSS.
function Preview({ colors, greeting, buttonLabel }: { colors: EmailColors; greeting: string; buttonLabel: string }) {
  const c = (k: keyof EmailColors) => (isHexColor(colors[k]) ? colors[k] : DEFAULT_EMAIL.colors[k]);
  return (
    <div aria-hidden className="p-4" style={{ backgroundColor: c("background") }}>
      <div
        className="p-4 font-mono"
        style={{ backgroundColor: c("panel"), border: `1px solid ${c("border")}`, color: c("text") }}
      >
        <p className="text-[10px] uppercase tracking-widest mb-1.5" style={{ color: c("primary") }}>
          XZVL_STORE
        </p>
        <p className="text-[15px] font-black uppercase mb-2" style={{ color: c("text") }}>
          Thank You, Juan!
        </p>
        <p className="text-[10px] leading-relaxed mb-3" style={{ color: c("muted") }}>
          {greeting}
        </p>
        <div className="p-2.5 mb-3" style={{ backgroundColor: c("panelAccent"), border: `1px solid ${c("border")}` }}>
          <p className="text-[10px] uppercase mb-1" style={{ color: c("primary") }}>Order Summary</p>
          <div className="flex justify-between text-[10px]">
            <span style={{ color: c("muted") }}>Product</span>
            <span style={{ color: c("muted") }}>Subtotal</span>
          </div>
        </div>
        <p className="text-center text-[10px] uppercase tracking-widest py-2" style={{ backgroundColor: c("primary"), color: "#ffffff" }}>
          {buttonLabel || "View My Orders"}
        </p>
      </div>
    </div>
  );
}

export default function EmailTab({
  initial,
  websiteEmail,
  onSaved,
}: {
  initial: EmailContent;
  /** Branding → Website Email, used to prefill the test address below. */
  websiteEmail: string;
  onSaved: (v: EmailContent) => void;
}) {
  const { value, set, saving, message, error, save } = useSectionEditor("email", initial, onSaved);

  const setColor = (key: keyof EmailColors, v: string) => set("colors", { ...value.colors, [key]: v });
  const setText = (key: keyof EmailContent["text"], v: string) => set("text", { ...value.text, [key]: v });

  const [testEmail, setTestEmail] = useState(websiteEmail);
  const [testSending, setTestSending] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function sendTestEmail() {
    setTestSending(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/admin/test-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: testEmail, content: value }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Failed to send test email.");
      setTestResult({ ok: true, text: `Sent to ${testEmail}.` });
    } catch (err) {
      setTestResult({ ok: false, text: err instanceof Error ? err.message : "Failed to send test email." });
    } finally {
      setTestSending(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Colors"
          description={'Used in every email this store sends (order/pre-order notifications and the customer "Thank You" email). Email clients ignore the storefront theme, so these are fixed colors rather than a light/dark pair.'}
          actions={
            <Button variant="ghost" size="sm" icon="restart_alt" onClick={() => set("colors", DEFAULT_EMAIL.colors)}>
              Reset to defaults
            </Button>
          }
        />
        <div className="grid items-start gap-6 xl:grid-cols-[1fr_260px]">
          <FormGrid>
            {COLOR_KEYS.map((key) => (
              <ColorField
                key={key}
                label={COLOR_FIELDS[key].label}
                hint={COLOR_FIELDS[key].hint}
                value={value.colors[key]}
                fallback={DEFAULT_EMAIL.colors[key]}
                pickerLabel={`${COLOR_FIELDS[key].label} picker`}
                onChange={(v) => setColor(key, v)}
              />
            ))}
          </FormGrid>
          <div className="xl:sticky xl:top-4">
            <p className="ui-label mb-1.5">Preview</p>
            <Preview colors={value.colors} greeting={value.text.greetingCheckout} buttonLabel={value.text.buttonLabel} />
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Text" description={'Shown in the customer-facing "Thank You" email after checkout or a pre-order.'} />
        <FormGrid>
          <Input
            label="Tag"
            helper="Small line above the heading."
            value={value.text.tag}
            onChange={(e) => setText("tag", e.target.value)}
            placeholder={DEFAULT_EMAIL.text.tag}
          />
          <Input
            label="Button label"
            helper="Links to /account/orders."
            value={value.text.buttonLabel}
            onChange={(e) => setText("buttonLabel", e.target.value)}
            placeholder={DEFAULT_EMAIL.text.buttonLabel}
          />
          <Textarea
            label="Checkout greeting"
            helper="Shown after a checkout order."
            value={value.text.greetingCheckout}
            onChange={(e) => setText("greetingCheckout", e.target.value)}
            rows={2}
          />
          <Textarea
            label="Pre-order greeting"
            helper="Shown after a pre-order."
            value={value.text.greetingPreOrder}
            onChange={(e) => setText("greetingPreOrder", e.target.value)}
            rows={2}
          />
        </FormGrid>
      </Card>

      <Card>
        <CardHeader title="Waitlist emails" />
        <Switch
          checked={value.waitlistEnabled}
          onChange={(v) => set("waitlistEnabled", v)}
          label="Email customers on the waitlist"
          description="When on, customers on a product's waitlist get an email (using the colors and tag above) when that product becomes available: back in stock, or a sneak peek released or opened for pre-order. Saving a product that was already available does not re-send."
        />
      </Card>

      <Card>
        <CardHeader
          title="Send a test email"
          description={'Sends a sample "Thank You" email using the colors and text above, including any unsaved edits, so you can check it before saving. Defaults to the website email set in Branding.'}
        />
        <div className="space-y-4">
          <Alert tone="info">
            Until a domain is verified at{" "}
            <a href="https://resend.com/domains" target="_blank" rel="noopener noreferrer" className="ui-focus text-primary underline">
              resend.com/domains
            </a>{" "}
            and set as the system email in Branding, Resend only delivers test emails to the address your Resend
            account was signed up with. Any other address will fail.
          </Alert>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Input
              label="Send to"
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="you@example.com"
              wrapperClassName="sm:max-w-xs sm:flex-1"
            />
            <Button variant="outline" icon="send" loading={testSending} disabled={!testEmail.trim()} onClick={sendTestEmail}>
              {testSending ? "Sending…" : "Send test email"}
            </Button>
          </div>
          {testResult && <Alert tone={testResult.ok ? "success" : "danger"}>{testResult.text}</Alert>}
        </div>
      </Card>

      <SaveBar saving={saving} message={message} error={error} onSave={save} label="Save email" />
    </div>
  );
}
