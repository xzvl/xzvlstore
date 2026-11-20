// Shimmering placeholders shown while content loads (replaces spinners).

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-ctl bg-fg/[0.08] ${className}`} />;
}

/** A stack of list/table-row placeholders. */
export function SkeletonRows({ rows = 5, className = "" }: { rows?: number; className?: string }) {
  return (
    <div role="status" aria-label="Loading" className={`space-y-2.5 py-2 ${className}`}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-ctl bg-fg/[0.03] p-3">
          <Skeleton className="h-9 w-9 shrink-0 !rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-2/5" />
            <Skeleton className="h-3 w-3/5 opacity-70" />
          </div>
          <Skeleton className="h-5 w-16 !rounded-full" />
        </div>
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  );
}

/** Grid of square tiles (media library, galleries). */
export function SkeletonGrid({ count = 8, className = "" }: { count?: number; className?: string }) {
  return (
    <div role="status" aria-label="Loading" className={`grid grid-cols-3 sm:grid-cols-4 gap-2 ${className}`}>
      {Array.from({ length: count }, (_, i) => <Skeleton key={i} className="aspect-square" />)}
    </div>
  );
}

/** Account dashboard placeholder: header, stat cards and a list card. */
export function AccountSkeleton() {
  return (
    <div role="status" aria-label="Loading your account" className="min-h-screen bg-canvas">
      <div className="h-16 border-b border-line/15" />
      <div className="max-w-[1240px] mx-auto px-4 md:px-8 py-6 md:py-10 grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-5 lg:gap-8 items-start">
        <div className="hidden lg:block rounded-card ring-1 ring-line/20 bg-panel p-4 space-y-3">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 !rounded-full" />
            <div className="flex-1 space-y-2"><Skeleton className="h-3 w-3/4" /><Skeleton className="h-3 w-full opacity-70" /></div>
          </div>
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-10 !rounded-full" />)}
        </div>
        <div className="space-y-5">
          <div className="space-y-2"><Skeleton className="h-8 w-48" /><Skeleton className="h-4 w-64 opacity-70" /></div>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 md:gap-4">
            {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[112px] !rounded-card" />)}
          </div>
          <div className="rounded-card ring-1 ring-line/20 bg-panel p-5"><SkeletonRows rows={4} /></div>
        </div>
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
