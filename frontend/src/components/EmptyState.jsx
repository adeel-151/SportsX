import Icon from './Icon'

export default function EmptyState({ icon = 'search', title, description, action }) {
  return (
    <div className="flex min-h-[260px] flex-col items-center justify-center rounded-lg border border-dashed border-sx-border bg-white px-6 py-10 text-center">
      <span className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-md border border-sx-primary/20 bg-sx-primary-soft text-sx-primary-text">
        <Icon name={icon} size={22} />
      </span>
      <h3 className="m-0 font-display text-lg font-bold tracking-tight text-sx-ink">{title}</h3>
      {description && (
        <p className="mt-2 max-w-md text-sm leading-6 text-sx-muted">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
