import mongoose from 'mongoose'
import { Order, Review, User } from '../models/index.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'

async function refreshUserRatingAggregate(userId) {
  const stats = await Review.aggregate([
    { $match: { reviewedUserId: new mongoose.Types.ObjectId(userId) } },
    {
      $group: {
        _id: '$reviewedUserId',
        ratingAvg: { $avg: '$rating' },
        ratingCount: { $sum: 1 },
      },
    },
  ])

  const summary = stats[0]
    ? {
        ratingAvg: Math.round(stats[0].ratingAvg * 100) / 100,
        ratingCount: stats[0].ratingCount,
      }
    : { ratingAvg: 0, ratingCount: 0 }

  await User.findByIdAndUpdate(userId, summary)
  return summary
}

export const createReview = asyncHandler(async (req, res) => {
  const { orderId, rating, comment = '' } = req.body || {}

  if (!orderId || !mongoose.isValidObjectId(orderId)) {
    throw new ApiError(400, 'A valid orderId is required.')
  }

  const numericRating = Number(rating)
  if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
    throw new ApiError(400, 'rating must be a whole number between 1 and 5.')
  }

  const order = await Order.findById(orderId)
  if (!order) {
    throw new ApiError(404, 'Order not found.')
  }

  if (order.orderStatus !== 'completed') {
    throw new ApiError(400, 'Reviews can only be submitted after an order is completed.')
  }

  const reviewerStr = req.user._id.toString()
  const isBuyer = order.buyerId.toString() === reviewerStr
  const isSeller = order.sellerId.toString() === reviewerStr

  if (!isBuyer && !isSeller) {
    throw new ApiError(403, 'Only participants of a completed order can submit a review.')
  }

  const reviewedUserId = isBuyer ? order.sellerId : order.buyerId

  const existing = await Review.findOne({ orderId: order._id, reviewerId: req.user._id })
  if (existing) {
    throw new ApiError(409, 'You have already submitted a review for this order.')
  }

  const review = await Review.create({
    orderId: order._id,
    reviewerId: req.user._id,
    reviewedUserId,
    productId: order.productId,
    rating: numericRating,
    comment: String(comment || '').trim(),
  })

  const updatedSummary = await refreshUserRatingAggregate(reviewedUserId)

  res.status(201).json({
    success: true,
    message: 'Review submitted successfully.',
    data: {
      review,
      reviewedUserRating: updatedSummary,
    },
  })
})

export const getProductReviews = asyncHandler(async (req, res) => {
  const { productId } = req.params
  if (!mongoose.isValidObjectId(productId)) {
    throw new ApiError(400, 'Invalid productId.')
  }

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10))
  const skip = (page - 1) * limit

  const [reviews, total] = await Promise.all([
    Review.find({ productId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('reviewerId', 'fullName avatarUrl'),
    Review.countDocuments({ productId }),
  ])

  const totalPages = Math.ceil(total / limit) || 1

  res.status(200).json({
    success: true,
    data: {
      reviews,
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

export const getUserReviews = asyncHandler(async (req, res) => {
  const { userId } = req.params
  if (!mongoose.isValidObjectId(userId)) {
    throw new ApiError(400, 'Invalid userId.')
  }

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10))
  const skip = (page - 1) * limit

  const [user, reviews, total] = await Promise.all([
    User.findById(userId).select('fullName avatarUrl ratingAvg ratingCount'),
    Review.find({ reviewedUserId: userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('reviewerId', 'fullName avatarUrl')
      .populate('productId', 'title images'),
    Review.countDocuments({ reviewedUserId: userId }),
  ])

  if (!user) {
    throw new ApiError(404, 'User not found.')
  }

  const totalPages = Math.ceil(total / limit) || 1

  res.status(200).json({
    success: true,
    data: {
      summary: {
        userId: user._id,
        fullName: user.fullName,
        ratingAvg: user.ratingAvg,
        ratingCount: user.ratingCount,
      },
      reviews,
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
