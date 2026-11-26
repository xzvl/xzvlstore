"use client";

import dynamic from "next/dynamic";
import { newPaymentMethodId, type PaymentContent, type PaymentMethod } from "@/lib/site-content";
import { useSectionEditor } from "@/components/admin/useSectionEditor";
import { Alert, Card, CardHeader, FormGrid, Input, Switch } from "@/components/admin/ui";
import ImageUploader from "@/components/admin/ImageUploader";
import ListEditor from "@/components/admin/ListEditor";
import SaveBar from "@/components/admin/SaveBar";

const RichTextEditor = dynamic(() => import("@/components/RichTextEditor"), { ssr: false });

export default function PaymentTab({
  initial,
  onSaved,
}: {
  initial: PaymentContent;
  onSaved: (v: PaymentContent) => void;
}) {
  const { value, setValue, saving, message, error, save } = useSectionEditor("payment", initial, onSaved);

  const setMethods = (methods: PaymentMethod[]) => setValue((v) => ({ ...v, methods }));
  const setPreOrder = (patch: Partial<PaymentContent["preOrder"]>) =>
    setValue((v) => ({ ...v, preOrder: { ...v.preOrder, ...patch } }));
  const makeDefault = (id: string) =>
    setMethods(value.methods.map((m) => ({ ...m, isDefault: m.id === id ? !m.isDefault : false })));

  const missingCompany = value.methods.some((m) => !m.company.trim());
  const defaultMethod = value.methods.find((m) => m.isDefault);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Payment methods"
          description="Shown on the checkout page and on the pre-order form, in this order. Only enabled methods are shown to customers. The default method is pre-selected on the pre-order form when a product requires a down payment. QR code uploads are converted to WebP and resized automatically."
        />
        <div className="space-y-4">
          {defaultMethod && !defaultMethod.enabled && (
            <Alert tone="warning">
              The default method ({defaultMethod.company || "unnamed"}) is disabled, so the first enabled method is used instead.
            </Alert>
          )}
          <ListEditor<PaymentMethod>
            items={value.methods}
            onChange={setMethods}
            itemLabel="Method"
            newItem={() => ({
              id: newPaymentMethodId(),
              enabled: true,
              isDefault: value.methods.length === 0,
              company: "",
              accountNumber: "",
              accountName: "",
              qrCode: "",
            })}
            renderItem={(item, update) => (
              <div className="space-y-4">
                <FormGrid>
                  <Switch
                    checked={item.enabled}
                    onChange={(enabled) => update({ enabled })}
                    label="Enabled"
                    description="Disabled methods are hidden from customers."
                  />
                  <Switch
                    checked={item.isDefault}
                    onChange={() => makeDefault(item.id)}
                    label="Default"
                    description="Pre-selected on the pre-order form."
                  />
                </FormGrid>
                <FormGrid>
                  <Input
                    label="Company"
                    required
                    wrapperClassName="sm:col-span-2"
                    value={item.company}
                    onChange={(e) => update({ company: e.target.value })}
                    placeholder="e.g. GCash, BDO, Maya"
                    error={item.company.trim() ? undefined : "Company name is required."}
                  />
                  <Input
                    label="Account number"
                    value={item.accountNumber}
                    onChange={(e) => update({ accountNumber: e.target.value })}
                    placeholder="Optional"
                  />
                  <Input
                    label="Account name"
                    value={item.accountName}
                    onChange={(e) => update({ accountName: e.target.value })}
                    placeholder="Optional"
                  />
                </FormGrid>
                <ImageUploader
                  label="QR code"
                  hint="Optional. Upload a new image or pick one already in Supabase storage."
                  value={item.qrCode}
                  onChange={(qrCode) => update({ qrCode })}
                />
              </div>
            )}
          />
          {value.methods.length === 0 && (
            <p className="ui-helper italic">
              No payment methods yet. Until you add one, checkout shows the built-in list (GCash, Cash, Bank Transfer, Maya).
            </p>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader title="Pre-order" description="Text shown on the /pre-order form, above the submit button." />
        <div className="space-y-4">
          <Input
            label="Policy title"
            value={value.preOrder.policyTitle}
            onChange={(e) => setPreOrder({ policyTitle: e.target.value })}
            placeholder="Pre-Order Policy"
          />
          <div>
            <p className="ui-label mb-1.5">Policy</p>
            <RichTextEditor value={value.preOrder.policy} onChange={(policy) => setPreOrder({ policy })} />
            <p className="ui-helper mt-1.5">Leave empty to hide the policy box.</p>
          </div>
        </div>
      </Card>

      {missingCompany && <Alert tone="danger">Every payment method needs a company name.</Alert>}
      <SaveBar saving={saving} message={message} error={error} onSave={save} label="Save payment" />
    </div>
  );
}
