import { formatPrice } from '../utils/formatters'
import Icon from './Icon'
import SportIcon from './SportIcon'

export default function ProductCard({ product, saved, onToggleSave, onSelect }) {
  return (
    <article className="product-card">
      <button
        className="product-image"
        style={{ backgroundColor: product.color }}
        onClick={() => onSelect(product)}
        aria-label={`View ${product.name}`}
      >
        <span className="condition">{product.condition}</span>
        {!product.image && (
          <span className="product-placeholder">
            <SportIcon name={product.sportIcon} size={52} />
          </span>
        )}
        {product.image && <img className="product-photo" src={product.image} alt={product.name} loading="lazy" />}
      </button>
      <button
        className={`wishlist-button ${saved ? 'saved' : ''}`}
        onClick={() => onToggleSave(product.id)}
        aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
      >
        <Icon name="heart" size={18} />
      </button>
      <div className="product-info">
        <p>{product.brand}</p>
        <button onClick={() => onSelect(product)} className="product-name">
          {product.name}
        </button>
        <div className="product-meta">
          <div>
            <strong>{formatPrice(product.price)}</strong>
          </div>
          <span>
            <Icon name="pin" size={13} /> {product.location}
          </span>
        </div>
      </div>
    </article>
  )
}
