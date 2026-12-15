import { formatPrice } from '../utils/formatters'
import Icon from './Icon'
import SportIcon from './SportIcon'
import badmintonImage from '../assets/sports/badminton.jpg'
import basketballImage from '../assets/sports/basketball.jpg'
import cricketImage from '../assets/sports/cricket.jpg'
import cyclingImage from '../assets/sports/cycling.jpg'
import fitnessImage from '../assets/sports/fitness.jpg'
import footballImage from '../assets/sports/football.jpg'
import otherSportsImage from '../assets/sports/other-sports.jpg'
import runningImage from '../assets/sports/running-footwear.jpg'
import swimmingImage from '../assets/sports/swimming.jpg'
import tennisImage from '../assets/sports/tennis.jpg'

const CATEGORY_IMAGES = {
  badminton: badmintonImage,
  basketball: basketballImage,
  cricket: cricketImage,
  cycling: cyclingImage,
  fitness: fitnessImage,
  'gym-fitness': fitnessImage,
  football: footballImage,
  'other-sports': otherSportsImage,
  'running-footwear': runningImage,
  running: runningImage,
  swimming: swimmingImage,
  tennis: tennisImage,
}

export default function ProductCard({ product, saved, onToggleSave, onSelect }) {
  const availabilityLabel =
    product.quantity === 1 ? '1 available' : `${product.quantity} available`
  const categoryKey = String(product.categorySlug || product.category || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const fallbackImage = CATEGORY_IMAGES[categoryKey] || otherSportsImage

  return (
    <article className="sx-product-card">
      <div className="sx-product-media">
        <button
          type="button"
          className="sx-product-media-btn"
          onClick={() => onSelect(product)}
          aria-label={`View ${product.name}`}
        >
          <img
            className={`sx-product-photo ${product.image ? '' : 'is-category-fallback'}`}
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
