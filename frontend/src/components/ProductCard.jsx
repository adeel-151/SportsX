import { formatPrice } from '../utils/formatters'
import { getCategoryImage } from '../utils/categoryMedia'
import Icon from './Icon'

const CONDITION_BADGE_CLASSES = {
  new: 'bg-sx-accent text-sx-ink',
  like_new: 'bg-[#0F766E] text-white',
  good: 'bg-sx-ink/90 text-white',
  fair: 'bg-amber-500 text-sx-ink',
}

export default function ProductCard({
  product,
  saved,
  onToggleSave,
  onSelect,
}) {
  const fallbackImage = getCategoryImage(product.categorySlug || product.category)
  const conditionBadgeClass =
    CONDITION_BADGE_CLASSES[String(product.conditionRaw || '').toLowerCase()] ||
    'bg-sx-ink/90 text-white'

  return (
    <article className="group min-w-0 overflow-hidden rounded-xl border border-sx-border bg-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-sx-primary/40 hover:shadow-lg">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-t-xl bg-sx-soft">
        <button
          type="button"
          className="m-0 block h-full w-full overflow-hidden rounded-none border-0 bg-transparent p-0"
          onClick={() => onSelect(product)}
          aria-label={`View ${product.name}`}
        >
          <img
            className="block h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
            src={product.thumbnail || product.image || fallbackImage}
            alt={product.image ? product.name : `${product.category} sports equipment`}
            loading="lazy"
            onError={(event) => {
              if (event.currentTarget.src !== fallbackImage) {
                event.currentTarget.src = fallbackImage
              }
            }}
          />
        </button>

        <span
          className={`pointer-events-none absolute left-3 top-3 inline-flex items-center rounded-md px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] shadow-sm ${conditionBadgeClass}`}
        >
          {product.condition}
        </span>

        <button
          type="button"
          className={`absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-sx-border/70 bg-white/95 shadow-sm backdrop-blur-sm transition-all hover:scale-105 hover:text-sx-danger ${
            saved ? 'text-sx-danger' : 'text-sx-ink'
          }`}
          onClick={() => onToggleSave(product.id)}
          aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          aria-pressed={saved}
          title={saved ? 'Saved to wishlist' : 'Save to wishlist'}
        >
          <Icon name="heart" size={17} className={saved ? 'fill-sx-danger' : ''} />
        </button>
      </div>

      <div className="p-4">
        <p className="m-0 truncate text-[11px] font-bold uppercase tracking-[0.12em] text-[#0F766E]">
          {product.category}
        </p>

        <h3 className="mt-1.5 min-h-[2.75rem]">
          <button
            type="button"
            className="m-0 line-clamp-2 w-full rounded-none border-0 bg-transparent p-0 text-left font-display text-[15px] font-bold leading-snug text-sx-ink transition-colors hover:text-sx-primary-text"
            onClick={() => onSelect(product)}
            title={product.name}
          >
            {product.name}
          </button>
        </h3>

        <p className="mt-4 font-display text-lg font-extrabold tracking-tight text-sx-ink">
          {formatPrice(product.price)}
        </p>

        <div className="mt-3.5 flex min-w-0 items-center justify-between gap-2 border-t border-sx-border pt-3 text-xs text-sx-muted">
          <span className="truncate">{product.location || 'Pakistan'}</span>
          {product.sellerId ? (
            <a
              className="shrink-0 truncate font-medium text-sx-muted transition-colors hover:text-sx-primary-text"
              href={`#/sellers/${product.sellerId}`}
            >
              {product.seller}
            </a>
          ) : (
            <span className="shrink-0 truncate font-medium">{product.seller}</span>
          )}
        </div>
      </div>
    </article>
  )
}
