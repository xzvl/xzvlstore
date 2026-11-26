"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  BarChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Card, EmptyState, ErrorState, PageHeader, PageToolbar, Skeleton, StatCard } from "@/components/admin/ui";

// ── Types ──────────────────────────────────────────────────────────────────────

type RawOrder = {
  /** Payment date, or the order date when no payment date is set. */
  date: string;
  estimated_total: number;
  discount: number;
  items: Array<{ product?: string; qty?: number; subtotal?: number }>;
};

type Performance = { totalSales: number; netSales: number; orders: number; productsSold: number };

type AnalyticsData = {
  performance: Performance;
  comparePerformance: Performance | null;
  currentOrders: RawOrder[];
  compareOrders: RawOrder[] | null;
  topBrands: Array<{ brand: string; itemsSold: number; netSales: number }>;
  topProducts: Array<{ product: string; itemsSold: number; netSales: number }>;
};

type GroupBy = "day" | "week";
type ChartKind = "line" | "bar";
type CompareMode = "none" | "previous_period" | "previous_year";
type DateRange = { from: Date; to: Date };

// ── Date Utilities ─────────────────────────────────────────────────────────────

const sod = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const eod = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
const sowk = (d: Date) => { const n = d.getDay(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - n); };
const eowk = (d: Date) => { const n = d.getDay(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + (6 - n), 23, 59, 59, 999); };
const som = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
const eom = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
const soq = (d: Date) => { const q = Math.floor(d.getMonth() / 3); return new Date(d.getFullYear(), q * 3, 1); };
const eoq = (d: Date) => { const q = Math.floor(d.getMonth() / 3); return new Date(d.getFullYear(), q * 3 + 3, 0, 23, 59, 59, 999); };
const soy = (d: Date) => new Date(d.getFullYear(), 0, 1);
const eoy = (d: Date) => new Date(d.getFullYear(), 11, 31, 23, 59, 59, 999);
const subDays = (d: Date, n: number) => new Date(d.getTime() - n * 86400000);
const subYears = (d: Date, n: number) =>
  new Date(d.getFullYear() - n, d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds());

const PRESETS = [
  { key: "today", label: "Today" },
  { key: "wtd", label: "Week to date" },
  { key: "mtd", label: "Month to date" },
  { key: "qtd", label: "Quarter to date" },
  { key: "ytd", label: "Year to date" },
  { key: "yesterday", label: "Yesterday" },
  { key: "last_week", label: "Last week" },
  { key: "last_month", label: "Last month" },
  { key: "last_quarter", label: "Last quarter" },
  { key: "last_year", label: "Last year" },
] as const;

function getPresetRange(key: string): DateRange {
  const now = new Date();
  switch (key) {
    case "today":      return { from: sod(now), to: now };
    case "wtd":        return { from: sowk(sod(now)), to: now };
    case "mtd":        return { from: som(now), to: now };
    case "qtd":        return { from: soq(now), to: now };
    case "ytd":        return { from: soy(now), to: now };
    case "yesterday":  { const y = subDays(sod(now), 1); return { from: y, to: eod(y) }; }
    case "last_week":  { const w = subDays(sowk(sod(now)), 7); return { from: w, to: eowk(w) }; }
    case "last_month": { const m = new Date(now.getFullYear(), now.getMonth() - 1, 1); return { from: som(m), to: eom(m) }; }
    case "last_quarter": {
      const q = soq(now);
      const pq = new Date(q.getFullYear(), q.getMonth() - 3, 1);
      return { from: soq(pq), to: eoq(pq) };
    }
    case "last_year":  { const y = new Date(now.getFullYear() - 1, 0, 1); return { from: soy(y), to: eoy(y) }; }
    default:           return { from: sod(now), to: now };
  }
}

function getCompareRange(main: DateRange, mode: CompareMode): DateRange | null {
  if (mode === "none") return null;
  if (mode === "previous_year") return { from: subYears(main.from, 1), to: subYears(main.to, 1) };
  const durationMs = main.to.getTime() - main.from.getTime();
  return { from: new Date(main.from.getTime() - durationMs), to: new Date(main.from.getTime() - 1) };
}

// ── Chart Utilities ────────────────────────────────────────────────────────────

type Bucket = { date: string; netSales: number; orders: number };
type ChartPoint = { label: string; netSales: number; orders: number; compareNetSales?: number; compareOrders?: number };

function groupOrders(orders: RawOrder[], groupBy: GroupBy): Bucket[] {
  const buckets = new Map<string, { netSales: number; orders: number }>();
  for (const order of orders) {
    const d = new Date(order.date);
    let key: string;
    if (groupBy === "day") {
      key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    } else {
      const dow = d.getDay();
      const ws = new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow);
      key = `${ws.getFullYear()}-${String(ws.getMonth() + 1).padStart(2, "0")}-${String(ws.getDate()).padStart(2, "0")}`;
    }
    const ex = buckets.get(key) ?? { netSales: 0, orders: 0 };
    buckets.set(key, { netSales: ex.netSales + (order.estimated_total ?? 0), orders: ex.orders + 1 });
  }
  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({ date, ...v }));
}

function fmtLabel(dateStr: string, groupBy: GroupBy) {
  const d = new Date(dateStr + "T00:00:00");
  if (groupBy === "day") return d.toLocaleDateString("en-PH", { month: "short", day: "numeric" });
  return `Wk ${d.toLocaleDateString("en-PH", { month: "short", day: "numeric" })}`;
}

function buildChart(current: RawOrder[], compare: RawOrder[] | null, groupBy: GroupBy) {
  const cb = groupOrders(current, groupBy);
  const kb = compare ? groupOrders(compare, groupBy) : [];
  const len = Math.max(cb.length, kb.length);
  const chart: ChartPoint[] = Array.from({ length: len }, (_, i) => ({
    label: cb[i] ? fmtLabel(cb[i].date, groupBy) : "—",
    netSales: cb[i]?.netSales ?? 0,
    orders: cb[i]?.orders ?? 0,
    compareNetSales: kb[i]?.netSales,
    compareOrders: kb[i]?.orders,
  }));
  return { chart, cb, kb };
}

// ── Formatting ─────────────────────────────────────────────────────────────────

const peso = (v: number) => `₱${v.toLocaleString("en-PH", { maximumFractionDigits: 0 })}`;
const pctChange = (c: number, p: number) => (p === 0 ? null : ((c - p) / p) * 100);
const fmtPct = (n: number | null) => {
  if (n === null) return null;
  return `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;
};

// ── Chart Panel ────────────────────────────────────────────────────────────────

const AXIS_STYLE = { fontSize: 12, fill: "rgb(var(--c-accent) / 0.7)" } as const;

type ChartPanelProps = {
  title: string;
  icon: string;
  dataKey: "netSales" | "orders";
  compareKey: "compareNetSales" | "compareOrders";
  chart: ChartPoint[];
  cb: Bucket[];
  kb: Bucket[];
  chartType: ChartKind;
  groupBy: GroupBy;
  hasCompare: boolean;
  fmt: (v: number) => string;
  color: string;
  dimColor: string;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function ChartTooltip({ active, payload, label, fmt }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-panel border border-line/50 rounded-md shadow-xl shadow-black/40 px-3 py-2">
      <p className="text-[12px] text-accent/70 mb-1">{label}</p>
      {payload.map((p: { name: string; value: number; color: string }) => (
        <p key={p.name} className="flex items-center gap-2 text-[13px] text-fg tabular-nums">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
          {p.name}: <span className="font-semibold">{fmt(p.value ?? 0)}</span>
        </p>
      ))}
    </div>
  );
}

function ChartPanel({ title, icon, dataKey, compareKey, chart, cb, kb, chartType, groupBy, hasCompare, fmt, color, dimColor }: ChartPanelProps) {
  const ChartComp = chartType === "line" ? LineChart : BarChart;

  return (
    <Card padded={false} className="min-w-0">
      <div className="px-4 sm:px-5 py-3 border-b border-line/20 flex items-center gap-2">
        <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden>{icon}</span>
        <h3 className="ui-card-title">{title}</h3>
      </div>

      <div className="px-2 sm:px-3 pt-4 pb-2 min-w-0">
        {chart.length === 0 ? (
          <div className="h-[220px] flex items-center justify-center">
            <p className="ui-helper text-[14px]">No data for this period.</p>
          </div>
        ) : (
          <div role="img" aria-label={`${chartType === "line" ? "Line" : "Bar"} chart of ${title.toLowerCase()} by ${groupBy}. Values are listed in the table below.`}>
            <ResponsiveContainer width="100%" height={220}>
              <ChartComp data={chart} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
                <CartesianGrid vertical={false} stroke="rgb(var(--c-line) / 0.25)" />
                <XAxis dataKey="label" tick={AXIS_STYLE} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={16} />
                <YAxis tick={AXIS_STYLE} axisLine={false} tickLine={false} tickFormatter={fmt} width={64} />
                <Tooltip content={(props) => <ChartTooltip {...props} fmt={fmt} />} />
                {chartType === "line" ? (
                  <>
                    <Line type="monotone" dataKey={dataKey} name={title} stroke={color} strokeWidth={2} dot={false} activeDot={{ r: 3 }} />
                    {hasCompare && (
                      <Line type="monotone" dataKey={compareKey} name={`${title} (compare)`} stroke={dimColor} strokeWidth={1.5} strokeDasharray="4 3" dot={false} />
                    )}
                  </>
                ) : (
                  <>
                    <Bar dataKey={dataKey} name={title} fill={color} fillOpacity={0.85} radius={[4, 4, 0, 0]} />
                    {hasCompare && <Bar dataKey={compareKey} name={`${title} (compare)`} fill={dimColor} radius={[4, 4, 0, 0]} />}
                  </>
                )}
              </ChartComp>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="px-4 sm:px-5 pb-4 space-y-3">
        <div>
          <p className="ui-helper mb-1">Date range</p>
          {cb.length === 0 ? (
            <p className="ui-helper">—</p>
          ) : (
            <div className="max-h-32 overflow-y-auto">
              <table className="w-full">
                <tbody className="divide-y divide-line/10">
                  {cb.map((b) => (
                    <tr key={b.date}>
                      <td className="py-1 tabular-nums text-[13px] text-accent/70">{fmtLabel(b.date, groupBy)}</td>
                      <td className="py-1 tabular-nums text-[13px] text-fg text-right">{fmt(dataKey === "netSales" ? b.netSales : b.orders)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {hasCompare && (
          <div>
            <p className="ui-helper mb-1">Compare to</p>
            {kb.length === 0 ? (
              <p className="ui-helper">—</p>
            ) : (
              <div className="max-h-32 overflow-y-auto">
                <table className="w-full">
                  <tbody className="divide-y divide-line/10">
                    {kb.map((b) => (
                      <tr key={b.date}>
                        <td className="py-1 tabular-nums text-[13px] text-accent/60">{fmtLabel(b.date, groupBy)}</td>
                        <td className="py-1 tabular-nums text-[13px] text-accent/70 text-right">{fmt(dataKey === "netSales" ? b.netSales : b.orders)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

// Segmented single-choice control (toggle buttons, 44px on touch).
function Segmented<T extends string>({
  label, value, options, onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; icon?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-lg border border-line/40 bg-panel p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`ui-focus inline-flex h-10 sm:h-8 items-center gap-1 whitespace-nowrap rounded-md px-3 text-[13px] font-medium transition-colors ${
            value === o.value ? "bg-primary text-white shadow-sm" : "text-accent/70 hover:text-fg"
          }`}
        >
          {o.icon && <span className="material-symbols-outlined text-[16px]" aria-hidden>{o.icon}</span>}
          {o.label}
        </button>
      ))}
    </div>
  );
}

function LeaderTable({
  title, icon, nameHeader, rows,
}: {
  title: string;
  icon: string;
  nameHeader: string;
  rows: { name: string; itemsSold: number; netSales: number }[] | null;
}) {
  return (
    <Card padded={false} className="min-w-0">
      <div className="px-4 sm:px-5 py-3 border-b border-line/20 flex items-center gap-2">
        <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden>{icon}</span>
        <h3 className="ui-card-title">{title}</h3>
      </div>
      {!rows || rows.length === 0 ? (
        <EmptyState icon={icon} title="No data for this period" className="m-4 border-0" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-line/20">
                <th scope="col" className="px-4 sm:px-5 py-2 tabular-nums text-[12px] font-medium text-accent/70 text-left w-8">#</th>
                <th scope="col" className="px-3 py-2 text-[12px] font-medium text-accent/70 text-left">{nameHeader}</th>
                <th scope="col" className="px-3 py-2 text-[12px] font-medium text-accent/70 text-right whitespace-nowrap">Items sold</th>
                <th scope="col" className="px-4 sm:px-5 py-2 text-[12px] font-medium text-accent/70 text-right whitespace-nowrap">Net sales</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/10">
              {rows.map((row, i) => (
                <tr key={row.name} className="hover:bg-fg/[0.05] transition-colors">
                  <td className="px-4 sm:px-5 py-3 tabular-nums text-[13px] text-accent/60">{i + 1}</td>
                  <td className="px-3 py-3 font-semibold text-[14px] text-fg max-w-[200px]">
                    <span className="block truncate" title={row.name}>{row.name}</span>
                  </td>
                  <td className="px-3 py-3 tabular-nums text-[13px] text-accent/70 text-right">{row.itemsSold.toLocaleString()}</td>
                  <td className="px-4 sm:px-5 py-3 tabular-nums text-[13px] text-fg text-right whitespace-nowrap">{peso(row.netSales)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

// ── Page ───────────────────────────────────────────────────────────────────────

export default function AnalyticsPage() {
  const [preset, setPreset] = useState<string>("mtd");
  const [compareMode, setCompareMode] = useState<CompareMode>("none");
  const [groupBy, setGroupBy] = useState<GroupBy>("day");
  const [chartType, setChartType] = useState<ChartKind>("line");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [data, setData] = useState<AnalyticsData | null>(null);

  const mainRange = useMemo(() => getPresetRange(preset), [preset]);
  const compareRange = useMemo(() => getCompareRange(mainRange, compareMode), [mainRange, compareMode]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    const params = new URLSearchParams({ from: mainRange.from.toISOString(), to: mainRange.to.toISOString() });
    if (compareRange) {
      params.set("compareFrom", compareRange.from.toISOString());
      params.set("compareTo", compareRange.to.toISOString());
    }
    try {
      const res = await fetch(`/api/admin/analytics?${params}`);
      const json = await res.json();
      setData(json);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [mainRange, compareRange]);

  useEffect(() => { load(); }, [load]);

  const { chart, cb, kb } = useMemo(
    () => data ? buildChart(data.currentOrders, data.compareOrders, groupBy) : { chart: [], cb: [], kb: [] },
    [data, groupBy]
  );

  const perf = data?.performance;
  const cPerf = data?.comparePerformance;
  const hasCompare = compareMode !== "none" && !!data?.compareOrders;

  const KPI = [
    {
      label: "Total sales",
      value: perf ? peso(perf.totalSales) : "—",
      compare: cPerf ? peso(cPerf.totalSales) : null,
      pct: perf && cPerf ? fmtPct(pctChange(perf.totalSales, cPerf.totalSales)) : null,
      icon: "payments",
    },
    {
      label: "Net sales",
      value: perf ? peso(perf.netSales) : "—",
      compare: cPerf ? peso(cPerf.netSales) : null,
      pct: perf && cPerf ? fmtPct(pctChange(perf.netSales, cPerf.netSales)) : null,
      icon: "trending_up",
    },
    {
      label: "Orders",
      value: perf ? perf.orders.toLocaleString() : "—",
      compare: cPerf ? cPerf.orders.toLocaleString() : null,
      pct: perf && cPerf ? fmtPct(pctChange(perf.orders, cPerf.orders)) : null,
      icon: "receipt_long",
    },
    {
      label: "Products sold",
      value: perf ? perf.productsSold.toLocaleString() : "—",
      compare: cPerf ? cPerf.productsSold.toLocaleString() : null,
      pct: perf && cPerf ? fmtPct(pctChange(perf.productsSold, cPerf.productsSold)) : null,
      icon: "inventory_2",
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Analytics"
        actions={loading ? <Skeleton className="h-4 w-20 !rounded-full" /> : undefined}
      />

      {loadError && <ErrorState title="Couldn't load analytics" description="Check your connection and try again." onRetry={load} />}

      {/* Date range filter */}
      <PageToolbar className="!mb-0" >
        <div className="w-full space-y-3">
          <div>
            <p className="ui-label mb-1.5" id="an-range">Date range</p>
            <div role="group" aria-labelledby="an-range" className="flex flex-wrap gap-2">
              {PRESETS.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={preset === key}
                  onClick={() => setPreset(key)}
                  className={`ui-focus h-10 sm:h-8 px-3 rounded-md text-[13px] border transition-colors ${
                    preset === key
                      ? "bg-primary/10 border-primary text-primary font-medium"
                      : "border-line/40 text-accent/70 hover:text-fg hover:border-line"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="ui-label mb-1.5" id="an-compare">Compare to</p>
            <div role="group" aria-labelledby="an-compare" className="flex flex-wrap gap-2">
              {(["none", "previous_period", "previous_year"] as CompareMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={compareMode === mode}
                  onClick={() => setCompareMode(mode)}
                  className={`ui-focus h-10 sm:h-8 px-3 rounded-md text-[13px] border transition-colors ${
                    compareMode === mode
                      ? "bg-primary/10 border-primary text-primary font-medium"
                      : "border-line/40 text-accent/70 hover:text-fg hover:border-line"
                  }`}
                >
                  {mode === "none" ? "None" : mode === "previous_period" ? "Previous period" : "Previous year"}
                </button>
              ))}
            </div>
          </div>
        </div>
      </PageToolbar>

      {/* Performance KPIs */}
      <section aria-labelledby="an-perf">
        <h2 id="an-perf" className="ui-section-title mb-3">Performance</h2>
        <div className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-4 gap-3">
          {KPI.map(({ label, value, compare, pct, icon }) => {
            const up = pct?.startsWith("+");
            return (
              <StatCard
                key={label}
                label={label}
                icon={icon}
                value={value}
                hint={
                  compare && pct ? (
                    <span className="flex items-center gap-1.5">
                      <span className="tabular-nums">{compare}</span>
                      <span className={`tabular-nums inline-flex items-center gap-0.5 font-medium ${up ? "text-success" : "text-danger"}`}>
                        <span className="material-symbols-outlined text-[14px]" aria-hidden>{up ? "arrow_upward" : "arrow_downward"}</span>
                        {pct}
                      </span>
                    </span>
                  ) : undefined
                }
              />
            );
          })}
        </div>
      </section>

      {/* Charts */}
      <section aria-labelledby="an-charts">
        <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
          <h2 id="an-charts" className="ui-section-title">Charts</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented<GroupBy>
              label="Group by"
              value={groupBy}
              onChange={setGroupBy}
              options={[{ value: "day", label: "By day" }, { value: "week", label: "By week" }]}
            />
            <Segmented<ChartKind>
              label="Chart type"
              value={chartType}
              onChange={setChartType}
              options={[{ value: "line", label: "Line", icon: "show_chart" }, { value: "bar", label: "Bar", icon: "bar_chart" }]}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ChartPanel
            title="Net sales"
            icon="trending_up"
            dataKey="netSales"
            compareKey="compareNetSales"
            chart={chart}
            cb={cb}
            kb={kb}
            chartType={chartType}
            groupBy={groupBy}
            hasCompare={hasCompare}
            fmt={peso}
            color="rgb(var(--c-primary))"
            dimColor="rgb(var(--c-primary) / 0.35)"
          />
          <ChartPanel
            title="Orders"
            icon="receipt_long"
            dataKey="orders"
            compareKey="compareOrders"
            chart={chart}
            cb={cb}
            kb={kb}
            chartType={chartType}
            groupBy={groupBy}
            hasCompare={hasCompare}
            fmt={(v) => v.toLocaleString()}
            color="rgb(var(--c-info))"
            dimColor="rgb(var(--c-info) / 0.35)"
          />
        </div>
      </section>

      {/* Leaderboards */}
      <section aria-labelledby="an-lead">
        <h2 id="an-lead" className="ui-section-title mb-3">Leaderboards</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <LeaderTable
            title="Top brands — items sold"
            icon="storefront"
            nameHeader="Brand"
            rows={data ? data.topBrands.map((r) => ({ name: r.brand, itemsSold: r.itemsSold, netSales: r.netSales })) : null}
          />
          <LeaderTable
            title="Top products — items sold"
            icon="inventory_2"
            nameHeader="Product"
            rows={data ? data.topProducts.map((r) => ({ name: r.product, itemsSold: r.itemsSold, netSales: r.netSales })) : null}
          />
        </div>
      </section>
    </div>
  );
}
