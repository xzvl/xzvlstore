"use client";

import { useEffect, useState } from "react";
import {
  ActionMenu, Button, ConfirmDialog, EmptyState, ErrorState, PageHeader, PageToolbar,
  SearchInput, SkeletonRows, StatusBadge, useToast,
} from "@/components/admin/ui";
import type { ActionMenuItem } from "@/components/admin/ui";

type Customer = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  auth_provider: string;
  facebook_url: string | null;
  instagram_url: string | null;
  tiktok_url: string | null;
  twitter_url: string | null;
  billing_phone: string;
  billing_city: string;
  billing_state: string;
  is_blocked: boolean;
  block_reason: string | null;
  is_flaker: boolean;
  created_at: string;
  order_count: number;
};

const SOCIALS: { key: keyof Customer; icon: string; title: string }[] = [
  { key: "facebook_url", icon: "group", title: "Facebook" },
  { key: "instagram_url", icon: "photo_camera", title: "Instagram" },
  { key: "tiktok_url", icon: "music_video", title: "TikTok" },
  { key: "twitter_url", icon: "alternate_email", title: "X / Twitter" },
];

function initials(c: Customer) {
  return `${c.first_name?.[0] ?? ""}${c.last_name?.[0] ?? ""}`.toUpperCase() || c.email[0].toUpperCase();
}

const fullName = (c: Customer) => [c.first_name, c.last_name].filter(Boolean).join(" ");
const location = (c: Customer) => [c.billing_city, c.billing_state].filter(Boolean).join(", ");

function SocialIcons({ c }: { c: Customer }) {
  const links = SOCIALS.filter((s) => c[s.key]);
  if (links.length === 0) return null;
  return (
    <span className="inline-flex items-center">
      {links.map((s) => (
        <a
          key={s.key}
          href={c[s.key] as string}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${s.title} profile of ${fullName(c) || c.email}`}
          title={s.title}
          className="ui-focus flex h-8 w-8 items-center justify-center rounded text-accent/70 transition-colors hover:text-primary"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden>{s.icon}</span>
        </a>
      ))}
    </span>
  );
}

function OrderCount({ n }: { n: number }) {
  return (
    <span className={`inline-flex items-center gap-1 ${n > 0 ? "font-medium text-fg" : "text-accent/60"}`}>
      <span className="material-symbols-outlined text-[16px]" aria-hidden>receipt_long</span>
      {n}
      <span className="sr-only">{n === 1 ? "order" : "orders"}</span>
    </span>
  );
}

function Flags({ c }: { c: Customer }) {
  return (
    <>
      {c.is_blocked && <StatusBadge tone="danger" icon="block">Blocked</StatusBadge>}
      {c.is_flaker && <StatusBadge tone="warning" icon="warning">Flaker</StatusBadge>}
    </>
  );
}

function Avatar({ c, size }: { c: Customer; size: "sm" | "md" }) {
  return (
    <div
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-full border border-primary/20 bg-primary/10 font-bold text-primary ${size === "md" ? "h-10 w-10 text-[13px]" : "h-8 w-8 text-[12px]"}`}
    >
      {initials(c)}
    </div>
  );
}

export default function CustomersPage() {
  const toast = useToast();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmCustomer, setConfirmCustomer] = useState<Customer | null>(null);
  const [blockingId, setBlockingId] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setLoadError(false);
    fetch("/api/admin/customers")
      .then(r => r.json())
      .then(data => { setCustomers(Array.isArray(data) ? data : []); setLoading(false); })
      .catch(() => { setLoadError(true); setLoading(false); });
  };

  useEffect(() => { load(); }, []);

  const filtered = customers.filter(c => {
    const q = search.toLowerCase();
    return (
      `${c.first_name} ${c.last_name}`.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      (c.billing_city ?? "").toLowerCase().includes(q)
    );
  });

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/admin/customers/${id}`, { method: "DELETE" });
      if (res.ok) toast.success("Customer deleted.");
      else toast.error("Could not delete this customer.");
    } catch {
      toast.error("Could not delete this customer.");
    }
    setDeletingId(null);
    setConfirmCustomer(null);
    load();
  };

  const handleToggle = async (c: Customer, field: "is_blocked" | "is_flaker") => {
    setBlockingId(c.id);
    try {
      const res = await fetch(`/api/admin/customers/${c.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: !c[field] }),
      });
      if (res.ok) {
        const updated = await res.json();
        setCustomers(prev => prev.map(x => (x.id === c.id ? { ...x, ...updated } : x)));
        toast.success("Customer updated.");
      } else {
        toast.error("Could not update this customer.");
      }
    } catch {
      toast.error("Could not update this customer.");
    }
    setBlockingId(null);
  };

  const menuItems = (c: Customer): ActionMenuItem[] => [
    {
      label: c.is_flaker ? "Remove flaker flag" : "Mark as flaker",
      icon: c.is_flaker ? "remove_moderator" : "warning",
      onClick: () => handleToggle(c, "is_flaker"),
      disabled: blockingId === c.id,
    },
    {
      label: c.is_blocked ? "Unblock" : "Block",
      icon: c.is_blocked ? "lock_open" : "block",
      onClick: () => handleToggle(c, "is_blocked"),
      disabled: blockingId === c.id,
    },
    { label: "Delete", icon: "delete", destructive: true, onClick: () => setConfirmCustomer(c) },
  ];

  const editBtn = (c: Customer) => (
    <Button
      href={`/admin/customers/${c.id}`}
      variant="outline"
      size="sm"
      icon="edit"
      aria-label={`Edit ${fullName(c) || c.email}`}
    >
      Edit
    </Button>
  );

  return (
    <div>
      <PageHeader
        title="Customers"
        actions={<Button href="/admin/customers/new" icon="person_add">New customer</Button>}
      />

      <PageToolbar
        trailing={
          !loading && !loadError ? (
            <span className="ui-helper" aria-live="polite">
              {filtered.length} {filtered.length === 1 ? "customer" : "customers"}
            </span>
          ) : undefined
        }
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          label="Search customers"
          placeholder="Search by name, email, or city…"
          className="w-full sm:max-w-sm"
        />
      </PageToolbar>

      {loading ? (
        <SkeletonRows />
      ) : loadError ? (
        <ErrorState title="Could not load customers" onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="group"
          title={search ? "No customers match your search" : "No customers yet"}
          description={search ? "Try a different name, email or city." : undefined}
          action={search ? <Button variant="outline" onClick={() => setSearch("")}>Clear search</Button> : undefined}
        />
      ) : (
        <>
          {/* Phones: cards */}
          <ul className="space-y-2 md:hidden">
            {filtered.map(c => (
              <li key={c.id} className="rounded-lg border border-line/30 bg-panel p-3">
                <div className="flex gap-3">
                  <Avatar c={c} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="truncate text-[14px] font-semibold text-fg">{fullName(c) || "—"}</p>
                      <Flags c={c} />
                    </div>
                    <p className="mt-0.5 truncate text-[13px] text-accent/80">{c.email}</p>
                    <p className="ui-helper mt-0.5 flex flex-wrap items-center gap-x-1.5">
                      {c.billing_phone && <span>{c.billing_phone}</span>}
                      {c.billing_phone && location(c) && <span aria-hidden>·</span>}
                      {location(c) && <span>{location(c)}</span>}
                    </p>
                    <p className="ui-helper mt-1 flex items-center gap-3">
                      <span className="capitalize">{c.auth_provider}</span>
                      <OrderCount n={c.order_count} />
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 border-t border-line/20 pt-2">
                  <SocialIcons c={c} />
                  <div className="ml-auto flex items-center gap-1">
                    {editBtn(c)}
                    <ActionMenu label={`More actions for ${fullName(c) || c.email}`} items={menuItems(c)} />
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {/* Tablet+: table */}
          <div className="hidden overflow-x-auto rounded-lg border border-line/30 bg-panel md:block">
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">Customers</caption>
              <thead>
                <tr className="border-b border-line/30">
                  <th scope="col" className="w-10 px-3 py-2.5"><span className="sr-only">Avatar</span></th>
                  {["Name", "Email", "Provider", "Location", "Phone", "Orders"].map(h => (
                    <th key={h} scope="col" className="whitespace-nowrap px-3 py-2.5 text-[13px] font-medium text-accent/70">{h}</th>
                  ))}
                  <th scope="col" className="px-3 py-2.5 text-right text-[13px] font-medium text-accent/70">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(c => (
                  <tr key={c.id} className="border-b border-line/15 last:border-0 hover:bg-fg/[0.03]">
                    <td className="px-3 py-2"><Avatar c={c} size="sm" /></td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <p className="whitespace-nowrap text-[14px] font-semibold text-fg">{fullName(c) || "—"}</p>
                        <Flags c={c} />
                        <SocialIcons c={c} />
                      </div>
                      <p className="ui-helper mt-0.5">
                        {new Date(c.created_at).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Manila" })}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-[13px] text-accent/80">{c.email}</td>
                    <td className="px-3 py-2 text-[13px] capitalize text-accent/80">{c.auth_provider}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-[13px] text-accent/80">{location(c) || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-[13px] text-accent/80">{c.billing_phone || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-[13px]"><OrderCount n={c.order_count} /></td>
                    <td className="px-3 py-2">
                      <div className="flex items-center justify-end gap-1">
                        {editBtn(c)}
                        <ActionMenu label={`More actions for ${fullName(c) || c.email}`} items={menuItems(c)} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirmCustomer !== null}
        onCancel={() => setConfirmCustomer(null)}
        onConfirm={() => confirmCustomer && handleDelete(confirmCustomer.id)}
        title={`Delete ${confirmCustomer ? fullName(confirmCustomer) || confirmCustomer.email : "customer"}?`}
        description="This also deletes their account and cannot be undone."
        confirmLabel="Delete"
        destructive
        loading={deletingId !== null}
      />
    </div>
  );
}
