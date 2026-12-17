const RECENT_STORAGE_KEY = 'sportx_recent_products'
const MAX_RECENT_ITEMS = 4

export function readRecentProducts() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return []
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENT_ITEMS) : []
  } catch {
    return []
  }
}

export function recordRecentProduct(product) {
  if (!product?.id) return readRecentProducts()
  const compact = {
    id: product.id,
    _id: product.id,
    name: product.name || product.title || 'Sports Equipment',
    title: product.title || product.name || 'Sports Equipment',
    price: Number(product.price) || 0,
    category: product.category || 'Sports',
    categorySlug: product.categorySlug || '',
    conditionRaw: product.conditionRaw || 'good',
    condition: product.condition || 'Good',
    quantity: product.quantity ?? 1,
    location: product.location || '',
    seller: product.seller || 'SportX Seller',
    sellerId: product.sellerId || '',
    sellerRatingAvg: product.sellerRatingAvg || 0,
    sellerRatingCount: product.sellerRatingCount || 0,
    image: product.image || '',
    thumbnail: product.thumbnail || '',
    brand: product.brand || '',
  }

  const next = [compact, ...readRecentProducts().filter((item) => item.id !== compact.id)].slice(
    0,
    MAX_RECENT_ITEMS,
  )
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next))
    }
  } catch {
    // Ignore storage quota / private mode restrictions
  }
  return next
}
