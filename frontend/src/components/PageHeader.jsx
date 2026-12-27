export default function PageHeader({ eyebrow, title, description, action }) {
  return (
    <header className="relative mb-7 overflow-hidden rounded-2xl border border-sx-ink bg-sx-ink px-6 py-7 text-white md:px-8 md:py-9">
      <div className="absolute inset-y-0 left-0 w-1 bg-sx-accent" aria-hidden="true" />
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          {eyebrow && (
            <p className="mb-2.5 text-xs font-bold uppercase tracking-[0.16em] text-sx-accent">
              {eyebrow}
            </p>
          )}
          <h1 className="m-0 font-display text-3xl font-extrabold leading-tight tracking-[-0.04em] text-white md:text-4xl">
            {title}
          </h1>
          {description && (
            <p className="mt-2.5 max-w-2xl text-sm leading-6 text-white/75 md:text-base">
              {description}
            </p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </header>
  )
}
