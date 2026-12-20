import { API_BASE_URL } from '../api/client.js'

export function resolveMediaUrl(url) {
  if (!url || typeof url !== 'string') return ''
  const trimmed = url.trim()
  if (!trimmed) return ''
  if (trimmed.startsWith('/uploads/')) {
    return API_BASE_URL ? `${API_BASE_URL}${trimmed}` : trimmed
  }
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed
    }
  } catch {
    return ''
  }
  return ''
}

export const CONDITION_LABELS = {
  new: 'Brand New',
  like_new: 'Like New',
  good: 'Good',
  fair: 'Fair',
}

export const STATUS_LABELS = {
  draft: 'Draft',
  active: 'Active',
  reserved: 'Reserved',
  sold: 'Sold',
  flagged: 'Flagged',
  removed: 'Removed',
  pending: 'Pending',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
  open: 'Open',
  reviewed: 'Reviewed',
  resolved: 'Resolved',
  dismissed: 'Dismissed',
}

const SPORT_ICON_MAP = {
  cricket: 'cricket',
  football: 'football',
  badminton: 'badminton',
  tennis: 'tennis',
  'gym-fitness': 'fitness',
  fitness: 'fitness',
  dumbbell: 'fitness',
  basketball: 'basketball',
  cycling: 'cycling',
  bike: 'cycling',
  'running-footwear': 'running',
  shoe: 'running',
  swimming: 'swimming',
  swim: 'swimming',
  'other-sports': 'trophy',
  trophy: 'trophy',
}

const CATEGORY_COLORS = {
  cricket: '#eee6d5',
  football: '#dce8f4',
  badminton: '#dfecdf',
  tennis: '#dde8c9',
  'gym-fitness': '#eee4da',
}

export function formatPrice(amount) {
  const num = Number(amount)
  if (!Number.isFinite(num)) return 'PKR 0'
  return `PKR ${new Intl.NumberFormat('en-PK').format(num)}`
}

export function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function getConditionLabel(condition) {
  return CONDITION_LABELS[condition] || condition || 'Used'
}

export function getStatusLabel(status) {
  return STATUS_LABELS[status] || status || 'Active'
}

export function getStatusBadgeClasses(status) {
  switch (String(status || '').toLowerCase()) {
    case 'active':
    case 'completed':
    case 'confirmed':
    case 'resolved':
    case 'success':
      return 'border-sx-primary/25 bg-sx-primary-soft text-sx-primary-hover'
    case 'pending':
    case 'open':
    case 'flagged':
    case 'blocked':
      return 'border-amber-300 bg-amber-50 text-amber-800'
    case 'reserved':
    case 'reviewed':
      return 'border-slate-300 bg-slate-100 text-sx-ink'
    case 'cancelled':
    case 'removed':
    case 'suspended':
    case 'dismissed':
    case 'failed':
      return 'border-red-200 bg-red-50 text-sx-danger'
    default:
      return 'border-sx-border bg-sx-soft text-sx-muted'
  }
}

export function getSportIconName(slugOrIcon) {
  const key = String(slugOrIcon || '').toLowerCase()
  return SPORT_ICON_MAP[key] || 'fitness'
}

export function getInitials(name = '') {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'SX'
  return parts
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('')
}

export function mapProductForUi(product) {
  if (!product) return null

  const categoryObj = typeof product.categoryId === 'object' && product.categoryId !== null ? product.categoryId : null
  const sellerObj = typeof product.sellerId === 'object' && product.sellerId !== null ? product.sellerId : null
  const slug = product.categorySlug || categoryObj?.slug || ''
  const primaryImageData = product.images?.find((img) => img.isPrimary) || product.images?.[0]
  const rawPrimaryImage =
    primaryImageData?.url ||
    ''
  const primaryImage = resolveMediaUrl(rawPrimaryImage)
  const primaryThumbnail = resolveMediaUrl(primaryImageData?.thumbnailUrl || rawPrimaryImage)
  const normalizedImages = (product.images || []).map((img) => ({
    ...img,
    url: resolveMediaUrl(img?.url || ''),
    thumbnailUrl: resolveMediaUrl(img?.thumbnailUrl || img?.url || ''),
  }))

  const city = product.location?.city || sellerObj?.location?.city || 'Pakistan'
  const area = product.location?.area || ''
  const locationLabel = area ? `${area}, ${city}` : city

  return {
    id: product._id || product.id,
    _id: product._id || product.id,
    name: product.title || product.name || 'Sports Equipment',
    title: product.title || product.name || 'Sports Equipment',
    description: product.description || '',
    category: categoryObj?.name || product.categorySlug || 'Sports',
    categoryId: categoryObj?._id || product.categoryId || '',
    categorySlug: slug,
    brand: product.brand || 'Unbranded',
    price: Number(product.price) || 0,
    conditionRaw: product.condition || 'good',
    condition: getConditionLabel(product.condition),
    quantity: product.quantity ?? 1,
    location: locationLabel,
    locationRaw: product.location || { city: '', area: '' },
    sellerId: sellerObj?._id || product.sellerId || '',
    seller: sellerObj?.fullName || 'SportX Seller',
    sellerRatingAvg: sellerObj?.ratingAvg || 0,
    sellerRatingCount: sellerObj?.ratingCount || 0,
    image: primaryImage,
    thumbnail: primaryThumbnail,
    images: normalizedImages,
    sportIcon: getSportIconName(categoryObj?.icon || slug),
    color: CATEGORY_COLORS[slug] || '#e5eadd',
    statusRaw: product.status || 'active',
    status: getStatusLabel(product.status || 'active'),
    viewsCount: product.viewsCount || 0,
    wishlistCount: product.wishlistCount || 0,
    isFeatured: Boolean(product.isFeatured),
    featuredAt: product.featuredAt || null,
    createdAt: product.createdAt,
  }
}
