import { formatPrice, getSportIconName } from '../utils/formatters'
import { getCategoryImage } from '../utils/categoryMedia'
import Icon from './Icon'
import SportIcon from './SportIcon'

const CONDITION_BADGE_CLASSES = {
  new: 'text-sx-primary',
  'like-new': 'text-sx-primary',
  good: 'text-sx-ink',
  fair: 'text-sx-muted',
}

export default function ProductCard({
  product,
  saved,
  compared = false,
  onToggleSave,
  onToggleCompare,
  onSelect,
}) {
  const availabilityLabel =
    product.quantity === 1 ? '1 available' : `${product.quantity} available`
  const fallbackImage = getCategoryImage(product.categorySlug || product.category)
  const conditionTone = CONDITION_BADGE_CLASSES[product.conditionRaw] || 'text-sx-ink'

  return (
    <article className="group min-w-0 overflow-hidden rounded-2xl border border-sx-border bg-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-sx-primary/40 hover:shadow-lg">
      <div className="relative aspect-[4/3] overflow-hidden bg-sx-soft">
        <button
          type="button"
          className="block h-full w-full"
          onClick={() => onSelect(product)}
          aria-label={`View ${product.name}`}
        >
          <img
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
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
          className={`absolute left-2.5 top-2.5 inline-flex items-center rounded-full border border-white/80 bg-white/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide shadow-sm backdrop-blur-sm sm:left-3 sm:top-3 ${conditionTone}`}
        >
          {product.condition}
        </span>

        <button
          type="button"
          className={`absolute right-2.5 top-2.5 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/80 bg-white/95 shadow-sm backdrop-blur-sm transition-all hover:scale-105 hover:text-sx-danger sm:right-3 sm:top-3 ${
            saved ? 'text-sx-danger' : 'text-sx-ink'
          }`}
          onClick={() => onToggleSave(product.id)}
          aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          aria-pressed={saved}
          title={saved ? 'Saved to wishlist' : 'Save to wishlist'}
        >
          <Icon name="heart" size={17} className={saved ? 'fill-sx-danger' : ''} />
        </button>

        {product.isFeatured && (
          <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full border border-sx-ink/20 bg-sx-accent px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-sx-ink shadow-sm sm:bottom-3 sm:left-3">
            <Icon name="star" size={11} className="fill-sx-ink" />
            <span>Featured</span>
          </span>
        )}

        <span className="absolute bottom-2.5 right-2.5 inline-flex items-center rounded-full border border-white/20 bg-sx-ink/85 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-white backdrop-blur-sm sm:bottom-3 sm:right-3">
          {availabilityLabel}
        </span>
      </div>

      <div className="p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-sx-primary/20 bg-sx-primary-soft px-2.5 py-0.5 text-[11px] font-bold text-sx-primary">
            <SportIcon name={getSportIconName(product.categorySlug || product.category)} size={12} />
            <span>{product.category}</span>
          </span>
          {product.brand && product.brand !== 'Unbranded' && (
            <span className="truncate rounded-full border border-sx-border bg-sx-canvas px-2 py-0.5 text-[10px] font-semibold text-sx-muted">
              {product.brand}
            </span>
          )}
        </div>

        <h3 className="mt-2.5 min-h-10 sm:min-h-12">
          <button
            type="button"
            className="line-clamp-2 text-left font-display text-sm font-bold leading-5 text-sx-ink transition-colors hover:text-sx-primary sm:text-base sm:leading-6"
            onClick={() => onSelect(product)}
            title={product.name}
          >
            {product.name}
          </button>
        </h3>

        <div className="mt-2 flex min-w-0 items-center justify-between gap-2">
          {product.sellerId ? (
            <a
              className="truncate text-xs text-sx-muted transition-colors hover:text-sx-primary"
              href={`#/sellers/${product.sellerId}`}
            >
              {product.seller}
            </a>
          ) : (
            <span className="truncate text-xs text-sx-muted">{product.seller}</span>
          )}

          {product.sellerRatingCount > 0 ? (
            <span
              className="inline-flex shrink-0 items-center gap-1 text-xs text-amber-600"
              aria-label={`Seller rating ${Number(product.sellerRatingAvg || 0).toFixed(1)} out of 5`}
            >
              <Icon name="star" size={12} className="fill-amber-500 text-amber-500" />
              <strong>{Number(product.sellerRatingAvg || 0).toFixed(1)}</strong>
              <span className="text-[10px] text-sx-subtle">({product.sellerRatingCount})</span>
            </span>
          ) : (
            <span className="shrink-0 text-[10px] text-sx-subtle">Seller</span>
          )}
        </div>

        {product.location && (
          <div className="mt-2 flex items-center gap-1.5 truncate text-xs text-sx-muted">
            <Icon name="pin" size={13} />
            <span className="truncate">{product.location}</span>
          </div>
        )}

        <div className="mt-4 flex flex-col items-start justify-between gap-2 border-t border-sx-border pt-3 sm:flex-row sm:items-center">
          <strong className="text-lg font-extrabold text-sx-ink">
            {formatPrice(product.price)}
          </strong>
          <div className="flex flex-wrap items-center gap-2">
            {onToggleCompare && (
              <button
                type="button"
                aria-pressed={compared}
                aria-label={compared ? `Remove ${product.name} from compare` : `Compare ${product.name}`}
                onClick={() => onToggleCompare(product)}
                className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  compared
                    ? 'border-sx-primary bg-sx-primary text-white'
                    : 'border-sx-border bg-sx-canvas text-sx-muted hover:border-sx-primary hover:text-sx-primary'
                }`}
              >
                {compared ? '✓ Comparing' : '+ Compare'}
              </button>
            )}
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-xl bg-sx-primary-soft px-2.5 py-1.5 text-xs font-bold text-sx-primary transition-colors hover:bg-sx-primary hover:text-white"
              onClick={() => onSelect(product)}
            >
              <span>View Details</span>
              <Icon name="arrowUpRight" size={14} />
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
