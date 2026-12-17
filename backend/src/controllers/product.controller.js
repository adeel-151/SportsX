import mongoose from 'mongoose'
import { Category, Order, Product, UserInteraction, Wishlist } from '../models/index.js'
import {
  classifyImageWithAi,
  estimatePriceFromAi,
  getRecommendationsFromAi,
  getSimilarProductsFromAi,
  parseSearchWithAi,
  toAiCandidate,
} from '../services/ai.service.js'
import {
  deleteStoredImage,
  extractImageVisualSummary,
  sanitizeProductImages,
  saveProductImages,
} from '../services/storage.service.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import {
  buildProductBrowseQuery,
  PRODUCT_CONDITION_OPTIONS,
  VALID_CONDITIONS,
} from '../utils/productQuery.js'
import {
  MAX_PRODUCT_PRICE,
  MAX_PRODUCT_QUANTITY,
  optionalString,
  requireString,
  validateSafeMediaUrl,
} from '../utils/validators.js'

const SELLER_ALLOWED_CREATE_STATUSES = new Set(['draft', 'active'])
const SELLER_ALLOWED_TRANSITION_STATUSES = new Set(['draft', 'active', 'reserved', 'sold'])
const ADMIN_LOCKED_STATUSES = new Set(['flagged', 'removed'])
const ALL_PRODUCT_STATUSES = new Set(['draft', 'active', 'reserved', 'sold', 'flagged', 'removed'])

async function deleteUnreferencedImages(productId, images, retainedImages = []) {
  const retainedPublicIds = new Set(retainedImages.map((image) => image.publicId).filter(Boolean))
  const candidates = images.filter((image) => image.publicId && !retainedPublicIds.has(image.publicId))
  if (candidates.length === 0) {
    return
  }

  const candidateIds = candidates.map((image) => image.publicId)
  const candidateUrls = candidates.map((image) => image.url)
  const [products, orders] = await Promise.all([
    Product.find({
      _id: { $ne: productId },
      status: { $ne: 'removed' },
      'images.publicId': { $in: candidateIds },
    })
      .select('images.publicId')
      .lean(),
    Order.find({ 'productSnapshot.imageUrl': { $in: candidateUrls } })
      .select('productSnapshot.imageUrl')
      .lean(),
  ])
  const referencedPublicIds = new Set(
    products.flatMap((product) => (product.images || []).map((image) => image.publicId)),
  )
  const referencedUrls = new Set(orders.map((order) => order.productSnapshot.imageUrl))

  await Promise.all(
    candidates
      .filter(
        (image) => !referencedPublicIds.has(image.publicId) && !referencedUrls.has(image.url),
      )
      .map((image) => deleteStoredImage(image.publicId)),
  )
}

const PUBLIC_ID_REGEX = /^products\/prod_\d+_([a-f0-9]+)(?:\.(?:jpg|png|webp))?$/i

function normalizeImages(images, user) {
  if (images === undefined) {
    return undefined
  }
  if (!Array.isArray(images)) {
    throw new ApiError(400, 'images must be an array.')
  }
  if (images.length > 6) {
    throw new ApiError(400, 'A product listing can have at most 6 images.')
  }

  const normalized = images.map((img, index) => {
    if (!img || typeof img !== 'object' || !img.url || typeof img.url !== 'string') {
      throw new ApiError(400, `Image at index ${index} must include a valid url.`)
    }
    const safeUrl = validateSafeMediaUrl(img.url, `images[${index}].url`)
    const safeThumbnailUrl = img.thumbnailUrl
      ? validateSafeMediaUrl(img.thumbnailUrl, `images[${index}].thumbnailUrl`)
      : ''
    let safePublicId = ''
    if (img.publicId !== undefined && img.publicId !== null && img.publicId !== '') {
      if (typeof img.publicId !== 'string') {
        throw new ApiError(400, `images[${index}].publicId must be a string.`)
      }
      const trimmedPubId = img.publicId.trim()
      const match = trimmedPubId.match(PUBLIC_ID_REGEX)
      if (!match) {
        throw new ApiError(400, `images[${index}].publicId is invalid.`)
      }
      const hexToken = match[1]
      if (hexToken.length === 36 && user && user.role !== 'admin') {
        const uploadedOwnerHex = hexToken.slice(0, 24)
        if (uploadedOwnerHex !== user._id.toString().toLowerCase()) {
          throw new ApiError(403, 'You cannot attach an uploaded image belonging to another seller.')
        }
      }
      safePublicId = trimmedPubId
    }

    return {
      url: safeUrl,
      thumbnailUrl: safeThumbnailUrl,
      publicId: safePublicId,
      isPrimary: Boolean(img.isPrimary),
    }
  })

  if (normalized.length > 0 && !normalized.some((img) => img.isPrimary)) {
    normalized[0].isPrimary = true
  }

  return normalized
}

function normalizeLocation(location) {
  if (location === undefined || location === null) {
    return undefined
  }
  if (typeof location !== 'object' || Array.isArray(location)) {
    throw new ApiError(400, 'location must be an object.')
  }
  return {
    city: location.city !== undefined ? optionalString(location.city, 'city', { max: 80 }) : '',
    area: location.area !== undefined ? optionalString(location.area, 'area', { max: 120 }) : '',
  }
}

function normalizeAiMetadata(aiMetadata) {
  if (!aiMetadata || typeof aiMetadata !== 'object') {
    return undefined
  }
  const result = {}
  if (aiMetadata.suggestedCategory !== undefined) {
    result.suggestedCategory = String(aiMetadata.suggestedCategory).trim()
  }
  if (aiMetadata.classificationConfidence !== undefined && aiMetadata.classificationConfidence !== null) {
    const conf = Number(aiMetadata.classificationConfidence)
    if (Number.isFinite(conf) && conf >= 0 && conf <= 1) {
      result.classificationConfidence = conf
    }
  }
  if (aiMetadata.estimatedPriceMin !== undefined && aiMetadata.estimatedPriceMin !== null) {
    const min = Number(aiMetadata.estimatedPriceMin)
    if (Number.isFinite(min) && min >= 0) {
      result.estimatedPriceMin = min
    }
  }
  if (aiMetadata.estimatedPriceMax !== undefined && aiMetadata.estimatedPriceMax !== null) {
    const max = Number(aiMetadata.estimatedPriceMax)
    if (Number.isFinite(max) && max >= 0) {
      result.estimatedPriceMax = max
    }
  }
  return result
}

function assertOwnershipOrAdmin(product, user) {
  const isOwner = product.sellerId.toString() === user._id.toString()
  const isAdmin = user.role === 'admin'
  if (!isOwner && !isAdmin) {
    throw new ApiError(403, 'You do not have permission to modify this product listing.')
  }
}

export const getProductConditions = asyncHandler(async (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      conditions: PRODUCT_CONDITION_OPTIONS,
    },
  })
})

export const uploadProductImages = asyncHandler(async (req, res) => {
  if (!req.files || req.files.length === 0) {
    throw new ApiError(400, 'Please upload at least one image under the "images" field.')
  }

  const host = req.get('host')
  const baseUrl = host ? `${req.protocol}://${host}` : ''
  const sanitizedFiles = await sanitizeProductImages(req.files)
  const images = await saveProductImages(sanitizedFiles, baseUrl, req.user._id.toString())

  res.status(201).json({
    success: true,
    message: `${images.length} image(s) uploaded successfully.`,
    data: { images },
  })
})

export const listProducts = asyncHandler(async (req, res) => {
  const { filter, projection, sort, page, limit, skip, searchText } = buildProductBrowseQuery(req.query)

  const [products, total] = await Promise.all([
    Product.find(filter, projection)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('categoryId', 'name slug icon')
      .populate('sellerId', 'fullName avatarUrl location ratingAvg ratingCount'),
    Product.countDocuments(filter),
  ])

  // Non-blocking AI search interaction logging
  if (searchText) {
    UserInteraction.create({
      userId: req.user?._id || null,
      categorySlug: filter.categorySlug || '',
      eventType: 'search',
      searchQuery: searchText.slice(0, 200),
      weight: 2,
    }).catch(() => {})
  }

  const totalPages = Math.ceil(total / limit) || 1

  res.status(200).json({
    success: true,
    data: {
      products,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    },
  })
})

export const getMyListings = asyncHandler(async (req, res) => {
  const filter = { sellerId: req.user._id }

  if (req.query.status) {
    const requestedStatus = String(req.query.status).trim().toLowerCase()
    if (!ALL_PRODUCT_STATUSES.has(requestedStatus)) {
      throw new ApiError(400, `Invalid status filter: ${requestedStatus}`)
    }
    filter.status = requestedStatus
  }

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12))
  const skip = (page - 1) * limit

  const [products, total] = await Promise.all([
    Product.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('categoryId', 'name slug icon'),
    Product.countDocuments(filter),
  ])

  const totalPages = Math.ceil(total / limit) || 1

  res.status(200).json({
    success: true,
    data: {
      products,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    },
  })
})

export const getProductById = asyncHandler(async (req, res) => {
  const { id } = req.params
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid product ID.')
  }

  const product = await Product.findById(id)
    .populate('categoryId', 'name slug icon')
    .populate('sellerId', 'fullName avatarUrl location ratingAvg ratingCount createdAt')

  if (!product) {
    throw new ApiError(404, 'Product not found.')
  }

  const sellerObjectId = product.sellerId?._id?.toString() || product.sellerId?.toString()
  const isOwner = req.user && sellerObjectId === req.user._id.toString()
  const isAdmin = req.user?.role === 'admin'

  if (!['active', 'reserved', 'sold'].includes(product.status) && !isOwner && !isAdmin) {
    throw new ApiError(404, 'Product not found.')
  }

  // Increment view count and log AI view interaction for non-owner viewers
  if (product.status === 'active' && !isOwner) {
    Product.updateOne({ _id: product._id }, { $inc: { viewsCount: 1 } }).catch(() => {})
    UserInteraction.create({
      userId: req.user?._id || null,
      productId: product._id,
      categorySlug: product.categorySlug,
      eventType: 'view',
      weight: 1,
    }).catch(() => {})
  }

  res.status(200).json({
    success: true,
    data: { product },
  })
})

export const createProduct = asyncHandler(async (req, res) => {
  const {
    categoryId,
    title,
    description,
    brand = '',
    price,
    condition,
    quantity = 1,
    location,
    images = [],
    status = 'active',
    aiMetadata,
  } = req.body || {}

  if (!categoryId || !title || !description || price === undefined || !condition) {
    throw new ApiError(400, 'categoryId, title, description, price, and condition are required.')
  }

  if (!mongoose.isValidObjectId(categoryId)) {
    throw new ApiError(400, 'Invalid categoryId.')
  }

  if (!VALID_CONDITIONS.includes(condition)) {
    throw new ApiError(400, `Condition must be one of: ${VALID_CONDITIONS.join(', ')}.`)
  }

  const validTitle = requireString(title, 'title', { min: 3, max: 140 })
  const validDescription = requireString(description, 'description', {
    min: 3,
    max: 3000,
    allowHtml: true,
  })
  const validBrand = optionalString(brand, 'brand', { max: 80 }) ?? ''

  const numericPrice = Number(price)
  if (typeof price === 'boolean' || !Number.isFinite(numericPrice) || numericPrice < 0 || numericPrice > MAX_PRODUCT_PRICE) {
    throw new ApiError(400, `Price must be between 0 and ${MAX_PRODUCT_PRICE} PKR.`)
  }

  const numericQuantity = Number(quantity)
  if (typeof quantity === 'boolean' || !Number.isInteger(numericQuantity) || numericQuantity < 0 || numericQuantity > MAX_PRODUCT_QUANTITY) {
    throw new ApiError(400, `Quantity must be a whole number between 0 and ${MAX_PRODUCT_QUANTITY}.`)
  }

  if (!SELLER_ALLOWED_CREATE_STATUSES.has(status)) {
    throw new ApiError(400, 'Initial listing status must be either "active" or "draft".')
  }

  if (status === 'active' && numericQuantity < 1) {
    throw new ApiError(400, 'Active product listings must have a quantity of at least 1.')
  }

  const category = await Category.findOne({ _id: categoryId, isActive: true })
  if (!category) {
    throw new ApiError(404, 'Selected sport category was not found or is inactive.')
  }

  const normalizedImages = normalizeImages(images, req.user) || []
  const resolvedLocation = normalizeLocation(location) || {
    city: req.user.location?.city || '',
    area: req.user.location?.area || '',
  }

  const product = await Product.create({
    sellerId: req.user._id,
    categoryId: category._id,
    categorySlug: category.slug,
    title: validTitle,
    description: validDescription,
    brand: validBrand,
    price: numericPrice,
    condition,
    quantity: numericQuantity,
    location: resolvedLocation,
    images: normalizedImages,
    status,
    aiMetadata: normalizeAiMetadata(aiMetadata),
  })

  await product.populate('categoryId', 'name slug icon')

  res.status(201).json({
    success: true,
    message: 'Product listing created successfully.',
    data: { product },
  })
})

export const updateProduct = asyncHandler(async (req, res) => {
  const { id } = req.params
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid product ID.')
  }

  const product = await Product.findById(id)
  if (!product) {
    throw new ApiError(404, 'Product not found.')
  }

  assertOwnershipOrAdmin(product, req.user)

  if (product.status === 'removed' && req.user.role !== 'admin') {
    throw new ApiError(400, 'Removed listings cannot be edited.')
  }

  const {
    categoryId,
    title,
    description,
    brand,
    price,
    condition,
    quantity,
    location,
    images,
    aiMetadata,
  } = req.body || {}
  const previousImages = images === undefined ? [] : product.images.map((image) => image.toObject())

  if (categoryId !== undefined) {
    if (!mongoose.isValidObjectId(categoryId)) {
      throw new ApiError(400, 'Invalid categoryId.')
    }
    const category = await Category.findOne({ _id: categoryId, isActive: true })
    if (!category) {
      throw new ApiError(404, 'Selected sport category was not found or is inactive.')
    }
    product.categoryId = category._id
    product.categorySlug = category.slug
  }

  if (title !== undefined) {
    product.title = requireString(title, 'title', { min: 3, max: 140 })
  }
  if (description !== undefined) {
    product.description = requireString(description, 'description', { min: 3, max: 3000, allowHtml: true })
  }
  if (brand !== undefined) {
    product.brand = optionalString(brand, 'brand', { max: 80 })
  }
  if (price !== undefined) {
    const numericPrice = Number(price)
    if (typeof price === 'boolean' || !Number.isFinite(numericPrice) || numericPrice < 0 || numericPrice > MAX_PRODUCT_PRICE) {
      throw new ApiError(400, `Price must be between 0 and ${MAX_PRODUCT_PRICE} PKR.`)
    }
    product.price = numericPrice
  }
  if (condition !== undefined) {
    if (!VALID_CONDITIONS.includes(condition)) {
      throw new ApiError(400, `Condition must be one of: ${VALID_CONDITIONS.join(', ')}.`)
    }
    product.condition = condition
  }
  if (quantity !== undefined) {
    const numericQuantity = Number(quantity)
    if (typeof quantity === 'boolean' || !Number.isInteger(numericQuantity) || numericQuantity < 0 || numericQuantity > MAX_PRODUCT_QUANTITY) {
      throw new ApiError(400, `Quantity must be a whole number between 0 and ${MAX_PRODUCT_QUANTITY}.`)
    }
    if (product.status === 'active' && numericQuantity < 1) {
      throw new ApiError(400, 'Active listings must keep a quantity of at least 1.')
    }
    product.quantity = numericQuantity
  }
  if (location !== undefined) {
    const resolvedLocation = normalizeLocation(location)
    if (resolvedLocation) {
      product.location = resolvedLocation
    }
  }
  if (images !== undefined) {
    product.images = normalizeImages(images, req.user)
  }
  if (aiMetadata !== undefined) {
    const resolvedAi = normalizeAiMetadata(aiMetadata)
    if (resolvedAi) {
      product.aiMetadata = { ...product.aiMetadata?.toObject?.(), ...resolvedAi }
    }
  }

  await product.save()
  if (images !== undefined) {
    await deleteUnreferencedImages(product._id, previousImages, product.images)
  }
  await product.populate('categoryId', 'name slug icon')

  res.status(200).json({
    success: true,
    message: 'Product listing updated successfully.',
    data: { product },
  })
})

export const updateProductStatus = asyncHandler(async (req, res) => {
  const { id } = req.params
  const { status } = req.body || {}

  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid product ID.')
  }
  if (!status || !ALL_PRODUCT_STATUSES.has(status)) {
    throw new ApiError(400, 'A valid product status is required.')
  }

  const product = await Product.findById(id)
  if (!product) {
    throw new ApiError(404, 'Product not found.')
  }

  assertOwnershipOrAdmin(product, req.user)

  if (req.user.role !== 'admin') {
    if (ADMIN_LOCKED_STATUSES.has(product.status)) {
      throw new ApiError(
        403,
        `Listing is currently "${product.status}" by moderation and cannot be changed by the seller.`,
      )
    }
    if (!SELLER_ALLOWED_TRANSITION_STATUSES.has(status)) {
      throw new ApiError(400, 'Sellers can only set status to draft, active, reserved, or sold.')
    }
  }

  if (status === 'active' && product.quantity < 1) {
    throw new ApiError(400, 'Cannot activate a listing with 0 quantity. Update quantity first.')
  }

  product.status = status
  await product.save()

  res.status(200).json({
    success: true,
    message: `Product status updated to "${status}".`,
    data: { product },
  })
})

export const deleteProduct = asyncHandler(async (req, res) => {
  const { id } = req.params
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid product ID.')
  }

  const product = await Product.findById(id)
  if (!product) {
    throw new ApiError(404, 'Product not found.')
  }

  assertOwnershipOrAdmin(product, req.user)

  const previousImages = product.images.map((image) => image.toObject())
  product.status = 'removed'
  await product.save()
  await deleteUnreferencedImages(product._id, previousImages)

  res.status(200).json({
    success: true,
    message: 'Product listing removed successfully.',
    data: { productId: product._id, status: product.status },
  })
})

function parseBoundedLimit(rawLimit, fallback, max) {
  if (rawLimit === undefined || rawLimit === null || rawLimit === '') {
    return fallback
  }
  const parsed = Number(rawLimit)
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > max) {
    throw new ApiError(400, `limit must be an integer between 1 and ${max}.`)
  }
  return parsed
}

function hydrateRankedProducts(rankedItems = [], candidates = []) {
  const byId = new Map(candidates.map((item) => [String(item._id), item]))
  const results = []
  for (const rank of rankedItems) {
    const product = byId.get(String(rank.id))
    if (!product) continue
    results.push({
      ...product,
      recommendationReason: rank.reason || '',
      similarityScore: rank.score,
    })
  }
  return results
}

export const getRecommendedProducts = asyncHandler(async (req, res) => {
  const limit = parseBoundedLimit(req.query.limit, 6, 24)
  const candidateFilter = { status: 'active', quantity: { $gt: 0 } }
  if (req.user?._id) {
    candidateFilter.sellerId = { $ne: req.user._id }
  }

  const [candidates, interactions, wishlistEntries] = await Promise.all([
    Product.find(candidateFilter)
      .sort({ viewsCount: -1, wishlistCount: -1, createdAt: -1 })
      .limit(60)
      .populate('categoryId', 'name slug icon')
      .populate('sellerId', 'fullName avatarUrl location ratingAvg ratingCount')
      .lean(),
    req.user?._id
      ? UserInteraction.find({ userId: req.user._id })
          .sort({ createdAt: -1 })
          .limit(40)
          .lean()
      : Promise.resolve([]),
    req.user?._id
      ? Wishlist.find({ userId: req.user._id })
          .sort({ createdAt: -1 })
          .limit(30)
          .select('productId')
          .lean()
      : Promise.resolve([]),
  ])

  const aiResult = await getRecommendationsFromAi({
    candidates: candidates.map(toAiCandidate),
    interactions: interactions.map((ev) => ({
      productId: ev.productId ? String(ev.productId) : null,
      categorySlug: ev.categorySlug || '',
      eventType: ev.eventType || 'view',
      searchQuery: ev.searchQuery || '',
      weight: ev.weight || 1,
    })),
    wishlistProductIds: wishlistEntries.map((item) => String(item.productId)),
    preferredCity: req.user?.location?.city || '',
    limit,
  })

  res.status(200).json({
    success: true,
    data: {
      mode: aiResult.mode || 'trending',
      source: aiResult.source || 'catalog-fallback',
      products: hydrateRankedProducts(aiResult.items, candidates),
    },
  })
})

export const getSimilarProducts = asyncHandler(async (req, res) => {
  const { id } = req.params
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid product ID.')
  }
  const limit = parseBoundedLimit(req.query.limit, 4, 12)

  const target = await Product.findById(id).populate('categoryId', 'name slug icon').lean()
  if (!target) {
    throw new ApiError(404, 'Product not found.')
  }

  const sellerObjectId = target.sellerId?._id?.toString() || target.sellerId?.toString()
  const isOwner = req.user && sellerObjectId === req.user._id.toString()
  const isAdmin = req.user?.role === 'admin'
  if (!['active', 'reserved', 'sold'].includes(target.status) && !isOwner && !isAdmin) {
    throw new ApiError(404, 'Product not found.')
  }

  const candidates = await Product.find({
    _id: { $ne: target._id },
    status: 'active',
    quantity: { $gt: 0 },
  })
    .sort({ viewsCount: -1, createdAt: -1 })
    .limit(60)
    .populate('categoryId', 'name slug icon')
    .populate('sellerId', 'fullName avatarUrl location ratingAvg ratingCount')
    .lean()

  const aiResult = await getSimilarProductsFromAi({
    target: toAiCandidate(target),
    candidates: candidates.map(toAiCandidate),
    limit,
  })

  res.status(200).json({
    success: true,
    data: {
      source: aiResult.source || 'catalog-fallback',
      products: hydrateRankedProducts(aiResult.items, candidates),
    },
  })
})

export const estimateProductPrice = asyncHandler(async (req, res) => {
  const { categoryId, categorySlug, condition, brand = '', title = '' } = req.body || {}
  const normalizedCondition = String(condition || '').trim().toLowerCase()
  if (!normalizedCondition || !VALID_CONDITIONS.includes(normalizedCondition)) {
    throw new ApiError(
      400,
      `condition is required and must be one of: ${VALID_CONDITIONS.join(', ')}.`,
    )
  }

  let resolvedSlug = String(categorySlug || '').trim().toLowerCase()
  if (!resolvedSlug && categoryId) {
    if (!mongoose.isValidObjectId(categoryId)) {
      throw new ApiError(400, 'Invalid categoryId.')
    }
    const category = await Category.findById(categoryId).select('slug').lean()
    if (!category) {
      throw new ApiError(404, 'Category not found.')
    }
    resolvedSlug = String(category.slug || '').trim().toLowerCase()
  }

  if (!resolvedSlug) {
    throw new ApiError(400, 'categoryId or categorySlug is required to estimate price.')
  }

  const comparables = await Product.find({
    status: 'active',
    categorySlug: resolvedSlug,
    price: { $gt: 0 },
  })
    .sort({ createdAt: -1 })
    .limit(60)
    .select('title description brand categorySlug condition price location')
    .lean()

  const estimate = await estimatePriceFromAi({
    categorySlug: resolvedSlug,
    condition: normalizedCondition,
    brand: optionalString(brand, { max: 80 }),
    title: optionalString(title, { max: 140 }),
    comparables: comparables.map(toAiCandidate),
  })

  res.status(200).json({
    success: true,
    data: { estimate },
  })
})

export const parseSearchQuery = asyncHandler(async (req, res) => {
  const query = typeof req.body?.query === 'string' ? req.body.query.trim() : ''
  if (!query || query.length > 200) {
    throw new ApiError(400, 'query must be a non-empty string up to 200 characters.')
  }

  const categories = await Category.find({ isActive: true })
    .sort({ sortOrder: 1, name: 1 })
    .select('name slug')
    .lean()

  const parsed = await parseSearchWithAi({
    query,
    categories: categories.map((c) => ({
      id: String(c._id),
      slug: String(c.slug || ''),
      name: String(c.name || ''),
    })),
  })

  res.status(200).json({
    success: true,
    data: { parsed },
  })
})

export const classifyProductImage = asyncHandler(async (req, res) => {
  const files = req.files || []
  if (files.length === 0) {
    throw new ApiError(400, 'Please attach an equipment photo under field "images".')
  }

  const [visual, categories] = await Promise.all([
    extractImageVisualSummary(files[0]),
    Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).select('name slug').lean(),
  ])

  const hintText = optionalString(req.body?.hintText || '', { max: 160 })
  const classification = await classifyImageWithAi({
    ...visual,
    hintText,
    categories: categories.map((c) => ({
      id: String(c._id),
      slug: String(c.slug || ''),
      name: String(c.name || ''),
    })),
  })

  res.status(200).json({
    success: true,
    data: { classification },
  })
})
