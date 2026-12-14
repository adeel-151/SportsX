/*
  SportX loading primitives — built entirely with Tailwind utilities and the
  SportX theme tokens declared in src/index.css. Every skeleton announces
  itself as a loading state for assistive technology and renders no text that
  could be mistaken for real content.
*/

export function SkeletonBlock({ className = 'h-3 w-3/4' }) {
  return (
    <span
      aria-hidden="true"
      className={`block animate-sx-skeleton rounded-md bg-slate-300/70 ${className}`}
    />
  )
}

export function PageLoader({ label = 'Loading SportX' }) {
  return (
    <section
      className="mx-auto flex w-full max-w-[1240px] flex-col items-center gap-6 px-6 py-24"
      role="status"
      aria-label={label}
    >
      <span className="h-12 w-12 animate-sx-spin rounded-full border-4 border-slate-300/70 border-t-sx-primary" />
      <img src="/sportx-logo-primary.svg" alt="" className="h-9 w-auto opacity-80" />
      <div className="flex w-full max-w-[520px] flex-col gap-3">
        <SkeletonBlock className="h-7 w-2/3" />
        <SkeletonBlock className="h-4 w-full" />
        <SkeletonBlock className="h-4 w-5/6" />
      </div>
    </section>
  )
}

export function ProductCardSkeleton() {
  return (
    <article
      className="flex animate-sx-skeleton flex-col overflow-hidden rounded-2xl border border-sx-border bg-sx-surface"
      role="status"
      aria-label="Loading product listing"
    >
      <span className="aspect-[4/3] w-full bg-sx-surface-soft" />
      <span className="flex flex-col gap-3 p-4">
        <span className="h-3 w-1/3 rounded bg-slate-300/60" />
        <span className="h-5 w-4/5 rounded bg-slate-300/70" />
        <span className="h-3 w-1/2 rounded bg-slate-300/60" />
        <span className="mt-2 flex items-center justify-between border-t border-sx-border pt-3">
          <span className="h-5 w-1/3 rounded bg-slate-300/70" />
          <span className="h-4 w-1/4 rounded bg-slate-300/60" />
        </span>
      </span>
    </article>
  )
}

export function ProductGridSkeleton({ count = 8, label = 'Loading listings' }) {
  return (
    <section
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      role="status"
      aria-label={label}
    >
      {Array.from({ length: count }, (_, index) => (
        <ProductCardSkeleton key={index} />
      ))}
    </section>
  )
}

export function StatCardSkeleton() {
  return (
    <div className="flex animate-sx-skeleton flex-col gap-4 rounded-xl border border-sx-border bg-sx-surface p-5">
      <span className="h-3 w-1/3 rounded bg-slate-300/70" />
      <span className="h-8 w-1/4 rounded bg-slate-300/70" />
      <span className="h-3 w-2/3 rounded bg-slate-300/70" />
    </div>
  )
}

export function StatGridSkeleton({ count = 4 }) {
  return (
    <section
      className="mb-6 grid grid-cols-2 gap-[14px] lg:grid-cols-4"
      role="status"
      aria-label="Loading metrics"
    >
      {Array.from({ length: count }, (_, index) => (
        <StatCardSkeleton key={index} />
      ))}
    </section>
  )
}

export function TableSkeleton({ rows = 5, cols = 5, label = 'Loading records' }) {
  return (
    <div className="flex animate-sx-skeleton flex-col gap-1" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, rowIndex) => (
        <div
          key={rowIndex}
          className="grid items-center gap-4 border-t border-sx-border py-4 first:border-t-0"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: cols }, (_, colIndex) => (
            <span
              key={colIndex}
              className={`h-3 rounded bg-slate-300/70 ${
                colIndex === 0 ? 'w-4/5' : colIndex === cols - 1 ? 'w-1/2' : 'w-2/3'
              }`}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

export function ConversationSkeleton({ count = 5 }) {
  return (
    <div className="flex animate-sx-skeleton flex-col" role="status" aria-label="Loading conversations">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex items-center gap-3 border-t border-sx-border p-4 first:border-t-0">
          <span className="h-10 w-10 shrink-0 rounded-full bg-slate-300/70" />
          <span className="flex w-full flex-col gap-2">
            <span className="h-3 w-1/2 rounded bg-slate-300/70" />
            <span className="h-3 w-3/4 rounded bg-slate-300/70" />
            <span className="h-2.5 w-2/3 rounded bg-slate-300/60" />
          </span>
        </div>
      ))}
    </div>
  )
}

export function ChatSkeleton({ count = 4 }) {
  return (
    <div
      className="flex animate-sx-skeleton flex-col gap-4 p-5"
      role="status"
      aria-label="Loading messages"
    >
      <span className="mx-auto h-2.5 w-2/3 rounded bg-slate-300/60" />
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          className={`h-12 rounded-xl bg-slate-300/60 ${
            index % 2 === 0 ? 'w-2/3 self-start' : 'w-1/2 self-end'
          }`}
        />
      ))}
    </div>
  )
}

export function PanelSkeleton({ label = 'Loading panel', rows = 3 }) {
  return (
    <section
      className="mb-4 overflow-hidden rounded-xl border border-sx-border bg-sx-surface shadow-sm"
      role="status"
      aria-label={label}
    >
      <div className="flex animate-sx-skeleton flex-col gap-3 border-b border-sx-border p-5">
        <span className="h-5 w-1/3 rounded bg-slate-300/70" />
        <span className="h-3 w-1/2 rounded bg-slate-300/70" />
      </div>
      <div className="p-5">
        <TableSkeleton rows={rows} cols={2} label={label} />
      </div>
    </section>
  )
}

export function OrderDetailSkeleton() {
  return (
    <section className="flex flex-col gap-4" role="status" aria-label="Loading order details">
      <div className="flex animate-sx-skeleton flex-col gap-4 rounded-xl border border-sx-border bg-sx-surface p-5">
        <span className="flex items-center justify-between">
          <span className="h-6 w-24 rounded-full bg-slate-300/70" />
          <span className="h-6 w-28 rounded bg-slate-300/70" />
        </span>
        <span className="flex items-center gap-4">
          <span className="h-20 w-20 shrink-0 rounded-xl bg-slate-300/60" />
          <span className="flex w-full flex-col gap-3">
            <span className="h-4 w-3/4 rounded bg-slate-300/70" />
            <span className="h-3 w-1/2 rounded bg-slate-300/70" />
            <span className="h-5 w-1/3 rounded bg-slate-300/70" />
          </span>
        </span>
      </div>
      <div className="flex animate-sx-skeleton flex-col gap-4 rounded-xl border border-sx-border bg-sx-surface p-5">
        <span className="h-5 w-1/4 rounded bg-slate-300/70" />
        {Array.from({ length: 3 }, (_, index) => (
          <span key={index} className="flex items-center gap-4">
            <span className="h-8 w-8 shrink-0 rounded-full bg-slate-300/60" />
            <span className="h-3 w-2/3 rounded bg-slate-300/70" />
          </span>
        ))}
      </div>
    </section>
  )
}

export function StorefrontSkeleton() {
  return (
    <section className="flex flex-col gap-6" role="status" aria-label="Loading seller storefront">
      <div className="flex animate-sx-skeleton items-center gap-5 rounded-xl border border-sx-border bg-sx-surface p-6">
        <span className="h-[72px] w-[72px] shrink-0 rounded-full bg-slate-300/60" />
        <span className="flex w-full flex-col gap-3">
          <span className="h-3 w-1/5 rounded bg-slate-300/70" />
          <span className="h-6 w-1/3 rounded bg-slate-300/70" />
          <span className="h-3 w-1/4 rounded bg-slate-300/70" />
        </span>
      </div>
      <ProductGridSkeleton count={6} label="Loading seller listings" />
    </section>
  )
}

export function ReviewsSkeleton() {
  return (
    <section className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]" role="status" aria-label="Loading reviews">
      <div className="flex animate-sx-skeleton flex-col gap-4 rounded-xl border border-sx-border bg-sx-surface p-5">
        <span className="h-5 w-2/3 rounded bg-slate-300/70" />
        <span className="h-3 w-1/2 rounded bg-slate-300/70" />
        <span className="h-10 w-full rounded-lg bg-slate-300/60" />
        <span className="h-10 w-full rounded-lg bg-slate-300/60" />
        <span className="h-10 w-full rounded-lg bg-slate-300/60" />
      </div>
      <div className="flex animate-sx-skeleton flex-col gap-4 rounded-xl border border-sx-border bg-sx-surface p-5">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="flex flex-col gap-2 border-b border-sx-border pb-4 last:border-b-0">
            <span className="h-3 w-1/3 rounded bg-slate-300/70" />
            <span className="h-3 w-1/4 rounded bg-slate-300/60" />
            <span className="h-3 w-full rounded bg-slate-300/70" />
          </div>
        ))}
      </div>
    </section>
  )
}

export function AnalyticsSkeleton() {
  return (
    <section
      className="mb-5 grid animate-sx-skeleton grid-cols-1 gap-4 rounded-xl border border-sx-border bg-sx-surface p-5 md:grid-cols-2"
      role="status"
      aria-label="Loading analytics"
    >
      <div className="col-span-full flex flex-col gap-3">
        <span className="h-5 w-1/4 rounded bg-slate-300/70" />
        <span className="h-3 w-1/3 rounded bg-slate-300/60" />
      </div>
      <span className="h-[260px] w-full rounded-lg bg-slate-300/40" />
      <span className="h-[260px] w-full rounded-lg bg-slate-300/40" />
      <span className="h-[260px] w-full rounded-lg bg-slate-300/40" />
      <span className="h-[120px] w-full rounded-lg bg-slate-300/40" />
    </section>
  )
}
