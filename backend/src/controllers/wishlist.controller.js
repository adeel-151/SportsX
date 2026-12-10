import mongoose from 'mongoose'
import { Product, UserInteraction, Wishlist } from '../models/index.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const getWishlist = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12))
  const skip = (page - 1) * limit

  const [entries, total] = await Promise.all([
    Wishlist.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate({
        path: 'productId',
        populate: [
          { path: 'categoryId', select: 'name slug icon' },
          { path: 'sellerId', select: 'fullName avatarUrl location ratingAvg ratingCount' },
        ],
      }),
    Wishlist.countDocuments({ userId: req.user._id }),
  ])

  const items = entries
    .filter((entry) => entry.productId && entry.productId.status !== 'removed')
    .map((entry) => ({
      wishlistId: entry._id,
      savedAt: entry.createdAt,
      product: entry.productId,
    }))

  const totalPages = Math.ceil(total / limit) || 1

  res.status(200).json({
    success: true,
    data: {
      items,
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

export const checkWishlistItem = asyncHandler(async (req, res) => {
  const { productId } = req.params
  if (!mongoose.isValidObjectId(productId)) {
    throw new ApiError(400, 'Invalid productId.')
  }

  const exists = await Wishlist.exists({ userId: req.user._id, productId })

  res.status(200).json({
    success: true,
    data: {
      productId,
      isWishlisted: Boolean(exists),
    },
  })
})

export const addToWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.params
  if (!mongoose.isValidObjectId(productId)) {
    throw new ApiError(400, 'Invalid productId.')
  }

  const product = await Product.findOne({ _id: productId, status: { $in: ['active', 'reserved'] } })
  if (!product) {
    throw new ApiError(404, 'Product not found or is no longer available.')
  }

  const existing = await Wishlist.findOne({ userId: req.user._id, productId })
  if (existing) {
    return res.status(200).json({
      success: true,
      message: 'Product is already in your wishlist.',
      data: { wishlist: existing, alreadySaved: true },
    })
  }

  const wishlist = await Wishlist.create({
    userId: req.user._id,
    productId: product._id,
  })

  await Product.updateOne({ _id: product._id }, { $inc: { wishlistCount: 1 } })

  // Non-blocking AI recommendation feedback signal
  UserInteraction.create({
    userId: req.user._id,
    productId: product._id,
    categorySlug: product.categorySlug,
    eventType: 'wishlist',
    weight: 3,
  }).catch(() => {})

  return res.status(201).json({
    success: true,
    message: 'Product added to wishlist.',
    data: { wishlist, alreadySaved: false },
  })
})

export const removeFromWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.params
  if (!mongoose.isValidObjectId(productId)) {
    throw new ApiError(400, 'Invalid productId.')
  }

  const deleted = await Wishlist.findOneAndDelete({
    userId: req.user._id,
    productId,
  })

  if (!deleted) {
    return res.status(200).json({
      success: true,
      message: 'Product was not in your wishlist.',
      data: { removed: false },
    })
  }

  await Product.updateOne(
    { _id: productId, wishlistCount: { $gt: 0 } },
    { $inc: { wishlistCount: -1 } },
  )

  return res.status(200).json({
    success: true,
    message: 'Product removed from wishlist.',
    data: { removed: true },
  })
})
