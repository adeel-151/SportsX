import mongoose from 'mongoose'
import { ApiError } from './ApiError.js'

export const VALID_CONDITIONS = ['new', 'like_new', 'good', 'fair']

export const PRODUCT_CONDITION_OPTIONS = [
  { value: 'new', label: 'Brand New', description: 'Unused item in original packaging or with tags.' },
  { value: 'like_new', label: 'Like New', description: 'Gently used with minimal to no visible wear.' },
  { value: 'good', label: 'Good', description: 'Fully functional with minor cosmetic signs of use.' },
  { value: 'fair', label: 'Fair', description: 'Noticeable wear from regular use, still playable/usable.' },
]

export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function buildProductBrowseQuery(queryParams = {}) {
  const filter = { status: 'active' }
  const projection = {}

  const searchText = typeof queryParams.q === 'string' ? queryParams.q.trim() : ''
  if (searchText) {
    filter.$text = { $search: searchText }
    projection.score = { $meta: 'textScore' }
  }

  // Filter by category (supports either ObjectId or categorySlug)
  if (queryParams.category) {
    const rawCat = String(queryParams.category).trim()
    if (mongoose.isValidObjectId(rawCat)) {
      filter.categoryId = new mongoose.Types.ObjectId(rawCat)
    } else if (rawCat) {
      filter.categorySlug = rawCat.toLowerCase()
    }
  }

  // Filter by brand (case-insensitive safe regex)
  if (queryParams.brand) {
    const brand = String(queryParams.brand).trim()
    if (brand) {
      filter.brand = { $regex: escapeRegex(brand), $options: 'i' }
    }
  }

  // Filter by condition (single or comma-separated list)
  if (queryParams.condition) {
    const requested = String(queryParams.condition)
      .split(',')
      .map((c) => c.trim().toLowerCase())
      .filter(Boolean)

    const invalid = requested.filter((c) => !VALID_CONDITIONS.includes(c))
    if (invalid.length > 0) {
      throw new ApiError(
        400,
        `Invalid condition value(s): ${invalid.join(', ')}. Allowed: ${VALID_CONDITIONS.join(', ')}.`,
      )
    }

    if (requested.length === 1) {
      filter.condition = requested[0]
    } else if (requested.length > 1) {
      filter.condition = { $in: requested }
    }
  }

  // Filter by price range
  const hasMinPrice = queryParams.minPrice !== undefined && queryParams.minPrice !== ''
  const hasMaxPrice = queryParams.maxPrice !== undefined && queryParams.maxPrice !== ''

  if (hasMinPrice || hasMaxPrice) {
    const priceFilter = {}
    if (hasMinPrice) {
      const minPrice = Number(queryParams.minPrice)
      if (!Number.isFinite(minPrice) || minPrice < 0) {
        throw new ApiError(400, 'minPrice must be a non-negative number.')
      }
      priceFilter.$gte = minPrice
    }
    if (hasMaxPrice) {
      const maxPrice = Number(queryParams.maxPrice)
      if (!Number.isFinite(maxPrice) || maxPrice < 0) {
        throw new ApiError(400, 'maxPrice must be a non-negative number.')
      }
      priceFilter.$lte = maxPrice
    }
    if (priceFilter.$gte !== undefined && priceFilter.$lte !== undefined && priceFilter.$gte > priceFilter.$lte) {
      throw new ApiError(400, 'minPrice cannot be greater than maxPrice.')
    }
    filter.price = priceFilter
  }

  // Filter by city
  if (queryParams.city) {
    const city = String(queryParams.city).trim()
    if (city) {
      filter['location.city'] = { $regex: escapeRegex(city), $options: 'i' }
    }
  }

  // Filter by featured status
  if (String(queryParams.featured || '').trim().toLowerCase() === 'true') {
    filter.isFeatured = true
  }

  // Filter by sellerId
  if (queryParams.sellerId) {
    const rawSeller = String(queryParams.sellerId).trim()
    if (!mongoose.isValidObjectId(rawSeller)) {
      throw new ApiError(400, 'Invalid sellerId.')
    }
    filter.sellerId = new mongoose.Types.ObjectId(rawSeller)
  }

  // Sorting
  const sortParam = String(queryParams.sort || (searchText ? 'relevance' : 'newest')).trim().toLowerCase()
  let sort = { createdAt: -1 }
  switch (sortParam) {
    case 'price_asc':
      sort = { price: 1, createdAt: -1 }
      break
    case 'price_desc':
      sort = { price: -1, createdAt: -1 }
      break
    case 'popular':
      sort = { viewsCount: -1, wishlistCount: -1, createdAt: -1 }
      break
    case 'featured':
      sort = { isFeatured: -1, featuredAt: -1, createdAt: -1 }
      break
    case 'relevance':
      sort = searchText ? { score: { $meta: 'textScore' }, createdAt: -1 } : { createdAt: -1 }
      break
    case 'newest':
    default:
      sort = { createdAt: -1 }
      break
  }

  // Pagination (default page 1, limit 12, max 50)
  const rawPage = queryParams.page !== undefined ? Number(queryParams.page) : 1
  const rawLimit = queryParams.limit !== undefined ? Number(queryParams.limit) : 12

  if (!Number.isInteger(rawPage) || rawPage < 1) {
    throw new ApiError(400, 'page must be a positive integer.')
  }
  if (!Number.isInteger(rawLimit) || rawLimit < 1) {
    throw new ApiError(400, 'limit must be a positive integer.')
  }

  const page = rawPage
  const limit = Math.min(rawLimit, 50)
  const skip = (page - 1) * limit

  return {
    filter,
    projection,
    sort,
    page,
    limit,
    skip,
    searchText,
  }
}
