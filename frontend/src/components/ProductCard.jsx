import { formatPrice } from '../utils/formatters'
import Icon from './Icon'
import SportIcon from './SportIcon'

export default function ProductCard({ product, saved, onToggleSave, onSelect }) {
  return (
    <article className="product-card">
      <button
        type="button"
        className="product-image"
        style={{ backgroundColor: product.color }}
        onClick={() => onSelect(product)}
        aria-label={`View ${product.name}`}
      >
        <span className="condition">{product.condition}</span>
        <span className="product-availability">
          {product.quantity === 1 ? '1 available' : `${product.quantity} available`}
        </span>
        {!product.image && (
          <span className="product-placeholder">
            <SportIcon name={product.sportIcon} size={52} />
          </span>
        )}
        {product.image && (
          <img className="product-photo" src={product.image} alt={product.name} loading="lazy" />
        )}
      </button>
      <button
        type="button"
        className={`wishlist-button ${saved ? 'saved' : ''}`}
        onClick={() => onToggleSave(product.id)}
        aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
        aria-pressed={saved}
      >
        <Icon name="heart" size={18} />
      </button>
      <div className="product-info">
        <p className="product-brand">{product.brand}</p>
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="product-name"
          title={product.name}
        >
          {product.name}
        </button>
        {product.sellerId && (
          <a className="product-seller-link" href={`#/sellers/${product.sellerId}`}>
            By {product.seller}
          </a>
        )}
        <div className="product-trust-row">
          {product.sellerRatingCount > 0 ? (
            <span className="product-seller-rating" aria-label={`${product.sellerRatingAvg} out of 5 seller rating`}>
              <Icon name="star" size={13} />
              <strong>{Number(product.sellerRatingAvg).toFixed(1)}</strong>
              <span>({product.sellerRatingCount})</span>
            </span>
          ) : (
            <span className="product-new-seller">New seller</span>
          )}
          <span className="product-location">
            <Icon name="pin" size={13} /> {product.location}
          </span>
        </div>
        <div className="product-meta">
          <strong>{formatPrice(product.price)}</strong>
          <button type="button" className="product-details-link" onClick={() => onSelect(product)}>
            View details <Icon name="arrowUpRight" size={13} />
          </button>
        </div>
      </div>
    </article>
  )
}
