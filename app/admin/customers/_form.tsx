"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ProvinceCityNameFields } from "@/components/AreaFields";
import type { Order } from "@/lib/supabase";
import {
  Alert, Button, Card, CardHeader, ErrorState, FormGrid, IconButton, Input, PageHeader, SkeletonRows,
  StatusBadge, StickyActionBar, Switch, inputClass, useToast,
} from "@/components/admin/ui";
import type { Tone } from "@/components/admin/ui";

const RichTextEditor = dynamic(() => import("@/components/RichTextEditor"), { ssr: false });

type FormState = {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  facebook_url: string;
  instagram_url: string;
  tiktok_url: string;
  twitter_url: string;
  billing_address_1: string;
  billing_address_2: string;
  billing_city: string;
  billing_state: string;
  billing_postcode: string;
  billing_region: string;
  billing_phone: string;
  shipping_address_1: string;
  shipping_address_2: string;
  shipping_city: string;
  shipping_state: string;
  shipping_postcode: string;
  shipping_region: string;
  shipping_phone: string;
  is_blocked: boolean;
  block_reason: string;
  is_flaker: boolean;
  flaker_reason: string;
};

const EMPTY: FormState = {
  first_name: "", last_name: "", email: "", password: "",
  facebook_url: "", instagram_url: "", tiktok_url: "", twitter_url: "",
  billing_address_1: "", billing_address_2: "", billing_city: "", billing_state: "",
  billing_postcode: "", billing_region: "Philippines", billing_phone: "",
  shipping_address_1: "", shipping_address_2: "", shipping_city: "", shipping_state: "",
  shipping_postcode: "", shipping_region: "Philippines", shipping_phone: "",
  is_blocked: false, block_reason: "",
  is_flaker: false, flaker_reason: "",
};

function AddressBlock({
  title,
  prefix,
  form,
  set$,
  extra,
}: {
  title: string;
  prefix: "billing" | "shipping";
  form: FormState;
  set$: (k: keyof FormState, v: string) => void;
  extra?: React.ReactNode;
}) {
  const f = (field: string) => `${prefix}_${field}` as keyof FormState;
  return (
    <Card>
      <CardHeader title={title} actions={extra} />
      <div className="space-y-4">
        <Input label="Address line 1" value={String(form[f("address_1")])} onChange={e => set$(f("address_1"), e.target.value)} placeholder="Street address" autoComplete={`${prefix} address-line1`} />
        <Input label="Address line 2" value={String(form[f("address_2")])} onChange={e => set$(f("address_2"), e.target.value)} placeholder="Apt, unit, floor (optional)" autoComplete={`${prefix} address-line2`} />
        <FormGrid>
          <ProvinceCityNameFields
            prefix={prefix}
            state={String(form[f("state")])}
            city={String(form[f("city")])}
            onChange={({ state, city }) => { set$(f("state"), state); set$(f("city"), city); }}
            inputClass={() => inputClass}
            labelClass="ui-label mb-1.5 block"
          />
        </FormGrid>
        <FormGrid>
          <Input label="Postcode" value={String(form[f("postcode")])} onChange={e => set$(f("postcode"), e.target.value)} placeholder="0000" inputMode="numeric" />
          <Input label="Region" value={String(form[f("region")])} onChange={e => set$(f("region"), e.target.value)} placeholder="Philippines" />
        </FormGrid>
        <Input label="Phone" type="tel" value={String(form[f("phone")])} onChange={e => set$(f("phone"), e.target.value)} placeholder="+63 9XX XXX XXXX" />
      </div>
    </Card>
  );
}

export default function CustomerForm({ customerId }: { customerId?: string }) {
  const router = useRouter();
  const toast = useToast();
  const isNew = !customerId;
  const [form, setForm] = useState<FormState>(EMPTY);
  const [initialJson, setInitialJson] = useState(() => JSON.stringify(EMPTY));
  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [showPassword, setShowPassword] = useState(false);

  const dirty = !saved && JSON.stringify(form) !== initialJson;

  const loadCustomer = () => {
    if (!customerId) return;
    setLoading(true);
    setLoadError(false);
    fetch(`/api/admin/customers/${customerId}`)
      .then(r => r.json())
      .then(data => {
        const next: FormState = {
          first_name: data.first_name ?? "",
          last_name: data.last_name ?? "",
          email: data.email ?? "",
          password: "",
          facebook_url: data.facebook_url ?? "",
          instagram_url: data.instagram_url ?? "",
          tiktok_url: data.tiktok_url ?? "",
          twitter_url: data.twitter_url ?? "",
          billing_address_1: data.billing_address_1 ?? "",
          billing_address_2: data.billing_address_2 ?? "",
          billing_city: data.billing_city ?? "",
          billing_state: data.billing_state ?? "",
          billing_postcode: data.billing_postcode ?? "",
          billing_region: data.billing_region || "Philippines",
          billing_phone: data.billing_phone ?? "",
          shipping_address_1: data.shipping_address_1 ?? "",
          shipping_address_2: data.shipping_address_2 ?? "",
          shipping_city: data.shipping_city ?? "",
          shipping_state: data.shipping_state ?? "",
          shipping_postcode: data.shipping_postcode ?? "",
          shipping_region: data.shipping_region || "Philippines",
          shipping_phone: data.shipping_phone ?? "",
          is_blocked: data.is_blocked ?? false,
          block_reason: data.block_reason ?? "",
          is_flaker: data.is_flaker ?? false,
          flaker_reason: data.flaker_reason ?? "",
        };
        setForm(next);
        setInitialJson(JSON.stringify(next));
        setLoading(false);
      })
      .catch(() => { setLoadError(true); setLoading(false); });
  };

  useEffect(() => { loadCustomer(); }, [customerId]); // eslint-disable-line react-hooks/exhaustive-deps

  const set$ = (key: keyof FormState, value: string) =>
    setForm(f => ({ ...f, [key]: value }));

  const copyBillingToShipping = () =>
    setForm(f => ({
      ...f,
      shipping_address_1: f.billing_address_1,
      shipping_address_2: f.billing_address_2,
      shipping_city: f.billing_city,
      shipping_state: f.billing_state,
      shipping_postcode: f.billing_postcode,
      shipping_region: f.billing_region,
      shipping_phone: f.billing_phone,
    }));

  const save = async () => {
    const errs: { email?: string; password?: string } = {};
    if (!form.email.trim()) errs.email = "Email is required.";
    if (isNew && !form.password.trim()) errs.password = "Password is required.";
    setFieldErrors(errs);
    if (errs.email || errs.password) { setError(""); return; }
    setSaving(true);
    setError("");
    try {
      const payload: Record<string, unknown> = { ...form };
      if (!isNew) delete payload.password;

      const res = await fetch(
        isNew ? "/api/admin/customers" : `/api/admin/customers/${customerId}`,
        { method: isNew ? "POST" : "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to save.");
      setSaved(true);
      toast.success("Customer saved.");
      router.push("/admin/customers");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <SkeletonRows />;
  }

  if (loadError) {
    return <ErrorState title="Could not load this customer" onRetry={loadCustomer} />;
  }

  const socials: { key: keyof FormState; label: string; placeholder: string }[] = [
    { key: "facebook_url", label: "Facebook", placeholder: "https://facebook.com/username" },
    { key: "instagram_url", label: "Instagram", placeholder: "https://instagram.com/username" },
    { key: "tiktok_url", label: "TikTok", placeholder: "https://tiktok.com/@username" },
    { key: "twitter_url", label: "X / Twitter", placeholder: "https://x.com/username" },
  ];

  return (
    <form
      noValidate
      onSubmit={(e) => { e.preventDefault(); save(); }}
      className="mx-auto max-w-5xl space-y-5"
    >
      <PageHeader
        back={{ href: "/admin/customers", label: "Back to customers" }}
        title={isNew ? "New customer" : `${form.first_name} ${form.last_name}`.trim() || "Edit customer"}
        className="!mb-0"
      />

      {error && <Alert tone="danger">{error}</Alert>}

      {/* Personal info */}
      <Card>
        <CardHeader title="Personal information" />
        <FormGrid>
          <Input label="First name" value={form.first_name} onChange={e => set$("first_name", e.target.value)} placeholder="Juan" autoComplete="given-name" />
          <Input label="Last name" value={form.last_name} onChange={e => set$("last_name", e.target.value)} placeholder="dela Cruz" autoComplete="family-name" />
          <Input
            label="Email"
            required
            type="email"
            value={form.email}
            error={fieldErrors.email}
            onChange={e => set$("email", e.target.value)}
            placeholder="juan@example.com"
          />
          {isNew && (
            <div className="relative">
              <Input
                label="Password"
                required
                type={showPassword ? "text" : "password"}
                value={form.password}
                error={fieldErrors.password}
                onChange={e => set$("password", e.target.value)}
                placeholder="Min. 6 characters"
                autoComplete="new-password"
                className="pr-12"
              />
              {/* Sits in the 36/44px input row, below the label (label ≈ 26px tall). */}
              <IconButton
                icon={showPassword ? "visibility_off" : "visibility"}
                label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword(p => !p)}
                className="absolute right-0 top-[26px]"
              />
            </div>
          )}
        </FormGrid>
      </Card>

      {/* Account Status */}
      <Card>
        <CardHeader title="Account status" />
        <div className="space-y-5">
          <Switch
            label="Block account"
            description="Blocked customers cannot sign in or place orders."
            checked={form.is_blocked}
            onChange={(v) => setForm(f => ({ ...f, is_blocked: v }))}
          />
          {form.is_blocked && (
            <div>
              <span className="ui-label mb-1.5 block">Reason for block</span>
              <RichTextEditor value={form.block_reason} onChange={(html) => set$("block_reason", html)} />
            </div>
          )}

          <hr className="border-line/20" />

          <Switch
            label="Flaker account"
            description="Flakers can still order on checkout but cannot place pre-orders."
            checked={form.is_flaker}
            onChange={(v) => setForm(f => ({ ...f, is_flaker: v }))}
          />
          {form.is_flaker && (
            <div>
              <span className="ui-label mb-1.5 block">Reason for flaker status</span>
              <RichTextEditor value={form.flaker_reason} onChange={(html) => set$("flaker_reason", html)} />
            </div>
          )}
        </div>
      </Card>

      {/* Billing & Shipping */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AddressBlock title="Billing address" prefix="billing" form={form} set$={set$} />
        <AddressBlock
          title="Shipping address"
          prefix="shipping"
          form={form}
          set$={set$}
          extra={
            <Button variant="ghost" size="sm" icon="content_copy" onClick={copyBillingToShipping}>
              Same as billing
            </Button>
          }
        />
      </div>

      {/* Social Media */}
      <Card>
        <CardHeader title="Social media" />
        <FormGrid>
          {socials.map(({ key, label, placeholder }) => (
            <Input
              key={key}
              label={label}
              type="url"
              value={String(form[key])}
              onChange={e => set$(key, e.target.value)}
              placeholder={placeholder}
            />
          ))}
        </FormGrid>
      </Card>

      {customerId && <CustomerOrders customerId={customerId} />}

      <StickyActionBar dirty={dirty}>
        <Button variant="outline" href="/admin/customers">Cancel</Button>
        <Button type="submit" icon="save" loading={saving}>
          {saving ? "Saving…" : "Save customer"}
        </Button>
      </StickyActionBar>
    </form>
  );
}

const STATUS_TONE: Record<string, Tone> = {
  pending: "warning",
  "pre-order": "primary",
  "hold pre-order": "primary",
  processing: "warning",
  confirmed: "info",
  shipped: "info",
  completed: "success",
  cancelled: "neutral",
  refunded: "neutral",
};

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Manila" });

// The customer's orders, newest payment date first (sorted by the API).
function CustomerOrders({ customerId }: { customerId: string }) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/admin/customers/${customerId}/orders`)
      .then(async r => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error ?? "Failed to load orders.");
        setOrders(data);
      })
      .catch(err => setError(err instanceof Error ? err.message : "Failed to load orders."));
  }, [customerId]);

  const total = (orders ?? [])
    .filter(o => o.status !== "cancelled" && o.status !== "refunded")
    .reduce((sum, o) => sum + (o.estimated_total ?? 0), 0);

  return (
    <Card>
      <CardHeader
        title={orders ? `Orders (${orders.length})` : "Orders"}
        actions={
          orders && orders.length > 0 ? (
            <p className="ui-helper">
              Total spent <span className="font-bold text-primary">₱{total.toLocaleString()}</span>
            </p>
          ) : undefined
        }
      />

      {error ? (
        <Alert tone="danger">{error}</Alert>
      ) : !orders ? (
        <SkeletonRows />
      ) : orders.length === 0 ? (
        <p className="py-4 text-center text-[14px] text-accent/70">No orders yet.</p>
      ) : (
        <div className="divide-y divide-line/15 rounded-md border border-line/20">
          {orders.map(o => (
            <Link
              key={o.id}
              href={`/admin/orders/${o.id}`}
              className="ui-focus flex items-start justify-between gap-4 px-3 py-3 transition-colors hover:bg-fg/[0.04] sm:px-4"
            >
              <div className="min-w-0 space-y-1">
                <p className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-fg">
                  {o.order_number != null ? `#${o.order_number}` : "Order"}
                  <StatusBadge tone={STATUS_TONE[o.status] ?? "neutral"}>{o.status}</StatusBadge>
                </p>
                <p className="truncate text-[13px] text-accent/80">
                  {(o.items ?? []).map(it => `${it.product} ×${it.qty}`).join(", ") || "—"}
                </p>
                <p className="ui-helper">
                  Paid {fmtDate(o.payment_date ?? o.created_at)}
                  {o.payment_method && ` · ${o.payment_method}`}
                </p>
              </div>
              <span className="shrink-0 text-[14px] font-bold tabular-nums text-primary">
                ₱{(o.estimated_total ?? 0).toLocaleString()}
              </span>
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}
