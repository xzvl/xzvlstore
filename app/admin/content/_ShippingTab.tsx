"use client";

import { useState } from "react";
import type { ShippingContent } from "@/lib/site-content";
import { useSectionEditor } from "@/components/admin/useSectionEditor";
import { Alert, Button, Card, CardHeader, FormGrid, Input, Textarea } from "@/components/admin/ui";
import SaveBar from "@/components/admin/SaveBar";

export default function ShippingTab({
  initial,
  onSaved,
}: {
  initial: ShippingContent;
  onSaved: (v: ShippingContent) => void;
}) {
  const { value, set, saving, message, error, save } = useSectionEditor("shipping", initial, onSaved);
  const [test, setTest] = useState<{ ok: boolean; text: string } | null>(null);
  const [testing, setTesting] = useState(false);

  // Checks the saved endpoint through our own API (the same path checkout uses).
  async function testConnection() {
    setTesting(true);
    setTest(null);
    try {
      const res = await fetch("/api/shipping/areas", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !Array.isArray(data)) throw new Error(data?.error || "No response.");
      setTest({ ok: true, text: `Connected. ${data.length} provinces loaded.` });
    } catch (err) {
      setTest({ ok: false, text: err instanceof Error ? err.message : "Connection failed." });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="J&T Express"
          description="Checkout and the pre-order form load provinces and cities from this API and quote the shipping fee from it. Pouch size and weight are set per product."
        />
        <div className="space-y-4">
          <Input
            label="API endpoint"
            value={value.jntApiEndpoint}
            onChange={(e) => set("jntApiEndpoint", e.target.value)}
            placeholder="https://ylofficialjw.jtexpress.ph"
            helper="Base URL only. Calls /website/base/info/area and /website/fee/findRates."
          />
          <FormGrid>
            <Input
              label="Sender address"
              helper="The J&T area name."
              value={value.senderAddr}
              onChange={(e) => set("senderAddr", e.target.value.toUpperCase())}
              placeholder="PAMPANGA-SAN-FERNANDO-CITY"
            />
            <Input
              label="Service type"
              helper="Sent as productType."
              value={value.productType}
              onChange={(e) => set("productType", e.target.value)}
              placeholder="EZ"
            />
          </FormGrid>
          <div className="space-y-3">
            <Button variant="outline" icon="network_check" loading={testing} onClick={testConnection}>
              Test saved endpoint
            </Button>
            {test && <Alert tone={test.ok ? "success" : "danger"}>{test.text}</Alert>}
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Pickup" />
        <Textarea
          label="Pickup note"
          helper="Shown when a customer chooses pickup."
          value={value.pickupNote}
          onChange={(e) => set("pickupNote", e.target.value)}
          rows={3}
        />
      </Card>

      <SaveBar saving={saving} message={message} error={error} onSave={save} label="Save shipping" />
    </div>
  );
}
