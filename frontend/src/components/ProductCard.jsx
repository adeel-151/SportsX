import { formatPrice } from '../utils/formatters'
import Icon from './Icon'
import SportIcon from './SportIcon'

export default function ProductCard({ product, saved, onToggleSave, onSelect }) {
  const availabilityLabel =
    product.quantity === 1 ? '1 available' : `${product.quantity} available`

  return (
    <article className="sx-product-card">
      <div className="sx-product-media">
        <button
          type="button"
          className="sx-product-media-btn"
          onClick={() => onSelect(product)}
          aria-label={`View ${product.name}`}
        >
          {product.image ? (
            <img
              className="sx-product-photo"
              src={product.image}
              alt={product.name}
              loading="lazy"
            />
          ) : (
            <div className="sx-product-placeholder" aria-hidden="true">
              <div className="sx-product-placeholder-ring">
                <SportIcon name={product.sportIcon} size={32} />
              </div>
              <span className="sx-product-placeholder-label">{product.category}</span>
            </div>
          )}
        </button>

        <span
          className={`sx-condition-badge sx-condition-${product.conditionRaw || 'good'}`}
        >
          {product.condition}
        </span>

        <button
          type="button"
          className={`sx-wishlist-btn ${saved ? 'is-saved' : ''}`}
          onClick={() => onToggleSave(product.id)}
          aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          aria-pressed={saved}
        >
          <Icon name="heart" size={17} />
        </button>

        <span className="sx-availability-badge">{availabilityLabel}</span>
      </div>

      <div className="sx-product-body">
        <div className="sx-product-kicker">
          <span className="sx-product-category">{product.category}</span>
          {product.brand && product.brand !== 'Unbranded' && (
            <>
              <span className="sx-kicker-dot" aria-hidden="true" />
              <span className="sx-product-brand">{product.brand}</span>
            </>
          )}
        </div>

        <h3 className="sx-product-title-wrap">
          <button
            type="button"
            className="sx-product-title"
            onClick={() => onSelect(product)}
            title={product.name}
          >
            {product.name}
          </button>
        </h3>

        <div className="sx-product-seller-row">
          {product.sellerId ? (
            <a className="sx-product-seller" href={`#/sellers/${product.sellerId}`}>
              By {product.seller}
            </a>
          ) : (
            <span className="sx-product-seller-text">By {product.seller}</span>
          )}

          {product.sellerRatingCount > 0 ? (
            <span
              className="sx-product-rating"
              aria-label={`${Number(product.sellerRatingAvg).toFixed(1)} out of 5 seller rating`}
            >
              <Icon name="star" size={12} />
              <strong>{Number(product.sellerRatingAvg).toFixed(1)}</strong>
              <span>({product.sellerRatingCount})</span>
            </span>
          ) : (
            <span className="sx-product-new-seller">New seller</span>
          )}
        </div>

        {product.location && (
          <div className="sx-product-location">
            <Icon name="pin" size={13} />
            <span>{product.location}</span>
          </div>
        )}

        <div className="sx-product-footer">
          <strong className="sx-product-price">{formatPrice(product.price)}</strong>
          <button
            type="button"
            className="sx-product-details-btn"
            onClick={() => onSelect(product)}
          >
            <span>View Details</span>
            <Icon name="arrowUpRight" size={14} />
          </button>
        </div>
      </div>
    </article>
  )
}
